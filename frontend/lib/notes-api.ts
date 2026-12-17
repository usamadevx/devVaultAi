export interface Note {
  id: string
  title: string
  content: string
  tags: string[]
  createdAt: string
  updatedAt: string
}

export interface NoteDraft {
  title: string
  content: string
  tags: string
}

interface NoteWriteResponse {
  message: string
  note: Note
  chunksCreated?: number
  chunksUpdated?: boolean
}

export interface AskResponse {
  answer: string
  sources: Array<{
    noteId: string
    title: string
    similarity: number
    snippet: string
  }>
}

export interface ChatResponse {
  answer: string
  toolsUsed: string[]
}

export interface QueueSnapshot {
  counts: {
    wait: number
    active: number
    completed: number
    failed: number
    delayed: number
  }
  recentJobs: Array<{
    id: string
    name: string
    state: string
    timestamp: number
    attemptsMade: number
    attempts: number
  }>
}

function getErrorMessage(payload: unknown, status: number, statusText: string) {
  if (payload && typeof payload === "object" && "message" in payload) {
    const message = payload.message

    if (typeof message === "string" && message.trim()) {
      return message
    }

    if (Array.isArray(message)) {
      const messages = message.filter(
        (item): item is string => typeof item === "string"
      )

      if (messages.length > 0) {
        return messages.join("; ")
      }
    }
  }

  const statusDescription = `Request failed (${status}${statusText ? ` ${statusText}` : ""}).`

  return status >= 500
    ? `${statusDescription} Check that the backend and its database/AI services are available.`
    : statusDescription
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  headers.set("accept", "application/json")

  if (init?.body) {
    headers.set("content-type", "application/json")
  }

  let response: Response

  try {
    response = await fetch(path, { ...init, headers, cache: "no-store" })
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        "Cannot reach the notes API. Start the backend and check DEVVAULT_API_URL."
      )
    }

    throw error
  }

  const text = await response.text()
  let payload: unknown

  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      if (response.ok) {
        throw new Error("The notes API returned an invalid JSON response.")
      }
    }
  }

  if (!response.ok) {
    throw new Error(
      getErrorMessage(payload, response.status, response.statusText)
    )
  }

  return payload as T
}

export function getNotes() {
  return requestJson<Note[]>("/api/notes")
}

export function getNote(id: string) {
  return requestJson<Note>(`/api/notes/${encodeURIComponent(id)}`)
}

export function createNote(note: {
  title: string
  content: string
  tags: string[]
}) {
  return requestJson<NoteWriteResponse>("/api/notes", {
    method: "POST",
    body: JSON.stringify(note),
  })
}

export function updateNote(
  id: string,
  note: { title: string; content: string; tags: string[] }
) {
  return requestJson<NoteWriteResponse>(
    `/api/notes/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(note),
    }
  )
}

export function deleteNote(id: string) {
  return requestJson<{ message: string; id: string }>(
    `/api/notes/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  )
}

export function generateTags(content: string) {
  return requestJson<{ tags: string[] }>("/api/notes/generate-tags", {
    method: "POST",
    body: JSON.stringify({ content }),
  })
}

export function askVault(question: string) {
  const query = new URLSearchParams({ q: question })
  return requestJson<AskResponse>(`/api/notes/ask?${query.toString()}`)
}

export function chatWithVault(message: string) {
  return requestJson<ChatResponse>("/api/notes/chat", {
    method: "POST",
    body: JSON.stringify({ message }),
  })
}

export async function chatWithVaultStream(
  message: string,
  onTextDelta: (delta: string) => void
) {
  let response: Response

  try {
    response = await fetch("/api/notes/chat/stream", {
      method: "POST",
      headers: {
        accept: "text/event-stream",
        "content-type": "application/json",
      },
      body: JSON.stringify({ message }),
      cache: "no-store",
    })
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        "Cannot reach the notes API. Start the backend and check DEVVAULT_API_URL."
      )
    }

    throw error
  }

  if (!response.ok) {
    const text = await response.text()
    let payload: unknown

    if (text) {
      try {
        payload = JSON.parse(text)
      } catch {
        payload = undefined
      }
    }

    throw new Error(
      getErrorMessage(payload, response.status, response.statusText)
    )
  }

  if (!response.body) {
    throw new Error("The chat API did not return a readable response stream.")
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  const toolsUsed = new Set<string>()
  let answer = ""
  let buffer = ""

  function consumeEvent(event: string) {
    const data = event
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n")

    if (!data || data === "[DONE]") {
      return
    }

    let chunk: unknown

    try {
      chunk = JSON.parse(data)
    } catch {
      throw new Error("The chat API returned an invalid stream event.")
    }

    if (!chunk || typeof chunk !== "object" || !("type" in chunk)) {
      return
    }

    if (
      chunk.type === "text-delta" &&
      "delta" in chunk &&
      typeof chunk.delta === "string"
    ) {
      answer += chunk.delta
      onTextDelta(chunk.delta)
    } else if (
      chunk.type === "tool-input-start" &&
      "toolName" in chunk &&
      typeof chunk.toolName === "string"
    ) {
      toolsUsed.add(chunk.toolName)
    } else if (chunk.type === "error") {
      const errorText =
        "errorText" in chunk && typeof chunk.errorText === "string"
          ? chunk.errorText
          : "The assistant could not complete this request."
      throw new Error(errorText)
    }
  }

  try {
    while (true) {
      const { done, value } = await reader.read()

      if (done) {
        break
      }

      buffer += decoder.decode(value, { stream: true })
      const events = buffer.split(/\r?\n\r?\n/)
      buffer = events.pop() ?? ""
      events.forEach(consumeEvent)
    }

    buffer += decoder.decode()

    if (buffer.trim()) {
      consumeEvent(buffer)
    }
  } finally {
    reader.releaseLock()
  }

  return { answer, toolsUsed: [...toolsUsed] }
}

export function getQueueStatus() {
  return requestJson<QueueSnapshot>("/api/notes/queue")
}

export function getErrorMessageFromUnknown(error: unknown) {
  return error instanceof Error ? error.message : "The request failed."
}
