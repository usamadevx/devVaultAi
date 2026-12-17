"use client"

import { useEffect, useState, type FormEvent, type SetStateAction } from "react"
import Link from "next/link"
import {
  Activity,
  ArrowRight,
  Bot,
  BrainCircuit,
  CircleCheck,
  CircleX,
  Clock3,
  FileText,
  LoaderCircle,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserRound,
  WandSparkles,
} from "lucide-react"

import {
  askVault,
  chatWithVaultStream,
  createNote,
  deleteNote,
  generateTags,
  getQueueStatus,
  getErrorMessageFromUnknown,
  getNote,
  getNotes,
  updateNote,
  type AskResponse,
  type Note,
  type NoteDraft,
  type QueueSnapshot,
} from "@/lib/notes-api"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageHeader,
} from "@/components/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Trace, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace"

type DashboardTab = "notes" | "ask" | "assistant" | "queue"

interface ChatMessage {
  id: string
  role: "user" | "assistant"
  content: string
  pending?: boolean
  toolsUsed?: string[]
}

const emptyDraft: NoteDraft = { title: "", content: "", tags: "" }

const tabCopy: Record<DashboardTab, { title: string; description: string }> = {
  notes: {
    title: "Your notes",
    description: "Save the decisions, snippets, and fixes worth remembering.",
  },
  ask: {
    title: "Ask your vault",
    description: "Get an answer grounded in your notes, with sources attached.",
  },
  assistant: {
    title: "Talk to DevVault",
    description:
      "Search your notes or ask the assistant to save a useful detail.",
  },
  queue: {
    title: "Background queue",
    description:
      "Track note embedding jobs as they wait, run, and finish.",
  },
}

function isDashboardTab(value: string | null): value is DashboardTab {
  return (
    value === "notes" ||
    value === "ask" ||
    value === "assistant" ||
    value === "queue"
  )
}

function draftFromNote(note: Note): NoteDraft {
  return {
    title: note.title,
    content: note.content,
    tags: note.tags.join(", "),
  }
}

function splitTags(value: string) {
  return [
    ...new Set(
      value
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
    ),
  ]
}

function formatNoteDate(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable"
  }

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
  }).format(date)
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<DashboardTab>("notes")
  const [notes, setNotes] = useState<Note[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState<NoteDraft>(emptyDraft)
  const [loadingNotes, setLoadingNotes] = useState(true)
  const [notesLoadFailed, setNotesLoadFailed] = useState(false)
  const [savingNote, setSavingNote] = useState(false)
  const [generatingTags, setGeneratingTags] = useState(false)
  const [deletingNote, setDeletingNote] = useState(false)
  const [openingSource, setOpeningSource] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    void getNotes()
      .then((items) => {
        if (!active) {
          return
        }

        setNotes(items)
        setNotesLoadFailed(false)
      })
      .catch((requestError: unknown) => {
        if (!active) {
          return
        }

        setNotesLoadFailed(true)
        setError(getErrorMessageFromUnknown(requestError))
      })
      .finally(() => {
        if (active) {
          setLoadingNotes(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  async function refreshNotes() {
    setError(null)
    setNotice(null)
    setLoadingNotes(true)

    try {
      const items = await getNotes()
      setNotes(items)
      setNotesLoadFailed(false)
    } catch (requestError) {
      setNotesLoadFailed(true)
      setError(getErrorMessageFromUnknown(requestError))
    } finally {
      setLoadingNotes(false)
    }
  }

  function startNewNote() {
    setSelectedId(null)
    setDraft(emptyDraft)
    setError(null)
    setNotice(null)
  }

  function selectNote(note: Note) {
    setSelectedId(note.id)
    setDraft(draftFromNote(note))
    setError(null)
    setNotice(null)
  }

  async function saveCurrentNote() {
    const title = draft.title.trim()
    const content = draft.content.trim()

    setError(null)
    setNotice(null)

    if (title.length < 3 || content.length < 3) {
      setError("Title and content must each contain at least 3 characters.")
      return
    }

    const payload = { title, content, tags: splitTags(draft.tags) }
    const editingId = selectedId

    setSavingNote(true)

    try {
      const result = editingId
        ? await updateNote(editingId, payload)
        : await createNote(payload)

      setNotes((current) =>
        editingId
          ? current.map((note) =>
              note.id === result.note.id ? result.note : note
            )
          : [result.note, ...current]
      )
      setSelectedId(result.note.id)
      setDraft(draftFromNote(result.note))
      setNotesLoadFailed(false)
      setNotice(editingId ? "Note updated." : "Note saved.")
    } catch (requestError) {
      setError(getErrorMessageFromUnknown(requestError))
    } finally {
      setSavingNote(false)
    }
  }

  async function addGeneratedTags(content: string) {
    const trimmedContent = content.trim()

    setError(null)
    setNotice(null)

    if (trimmedContent.length < 10) {
      setError("Add at least 10 characters of note content to generate tags.")
      return
    }

    setGeneratingTags(true)

    try {
      const result = await generateTags(trimmedContent)
      setDraft((current) => ({
        ...current,
        tags: [...new Set([...splitTags(current.tags), ...result.tags])].join(
          ", "
        ),
      }))
      setNotice("Suggested tags added. Review them before saving.")
    } catch (requestError) {
      setError(getErrorMessageFromUnknown(requestError))
    } finally {
      setGeneratingTags(false)
    }
  }

  async function removeSelectedNote() {
    if (!selectedId) {
      return
    }

    const id = selectedId
    setError(null)
    setNotice(null)
    setDeletingNote(true)

    try {
      await deleteNote(id)
      setNotes((current) => current.filter((note) => note.id !== id))
      setSelectedId(null)
      setDraft(emptyDraft)
      setNotice("Note deleted.")
    } catch (requestError) {
      setError(getErrorMessageFromUnknown(requestError))
    } finally {
      setDeletingNote(false)
    }
  }

  async function openSourceNote(id: string) {
    setError(null)
    setNotice(null)
    setOpeningSource(true)

    try {
      const note = await getNote(id)
      setNotes((current) => {
        const exists = current.some((item) => item.id === note.id)

        return exists
          ? current.map((item) => (item.id === note.id ? note : item))
          : [note, ...current]
      })
      setSelectedId(note.id)
      setDraft(draftFromNote(note))
      setActiveTab("notes")
    } catch (requestError) {
      setError(getErrorMessageFromUnknown(requestError))
    } finally {
      setOpeningSource(false)
    }
  }

  const heading = tabCopy[activeTab]

  return (
    <main className="dashboard-page">
      <header className="dashboard-topbar">
        <Link className="brand" href="/" aria-label="DevVault AI home">
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="brand-name">
            devvault<span>AI</span>
          </span>
        </Link>
        <Button
          variant="outline"
          size="sm"
          render={<Link href="/" />}
          nativeButton={false}
        >
          Product page
          <ArrowRight data-icon="inline-end" />
        </Button>
      </header>

      <Tabs
        className="dashboard-tabs"
        orientation="vertical"
        value={activeTab}
        onValueChange={(value) => {
          if (isDashboardTab(value)) {
            setActiveTab(value)
            setError(null)
            setNotice(null)
          }
        }}
      >
        <div className="dashboard-layout">
          <aside className="dashboard-sidebar">
            <p className="dashboard-sidebar-heading">Your workspace</p>
            <TabsList variant="line" className="dashboard-tabs-list">
              <TabsTrigger value="notes" className="dashboard-tab-trigger">
                <FileText data-icon="inline-start" />
                <span>Notes</span>
                <span className="dashboard-tab-count" aria-hidden="true">
                  {notes.length}
                </span>
              </TabsTrigger>
              <TabsTrigger value="ask" className="dashboard-tab-trigger">
                <Search data-icon="inline-start" />
                <span>Ask the vault</span>
              </TabsTrigger>
              <TabsTrigger value="assistant" className="dashboard-tab-trigger">
                <MessageCircle data-icon="inline-start" />
                <span>Assistant</span>
              </TabsTrigger>
              <TabsTrigger value="queue" className="dashboard-tab-trigger">
                <Activity data-icon="inline-start" />
                <span>Queue</span>
              </TabsTrigger>
            </TabsList>
            <Separator className="dashboard-sidebar-rule" />
            <div className="dashboard-sidebar-note">
              <span className="dashboard-sidebar-note-icon">
                <BrainCircuit aria-hidden="true" />
              </span>
              <div>
                <p className="dashboard-sidebar-note-title">
                  Recall by meaning
                </p>
                <p>Find the idea, not just its title.</p>
              </div>
            </div>
          </aside>

          <section className="dashboard-main">
            <div className="dashboard-heading">
              <div>
                <h1>{heading.title}</h1>
                <p>{heading.description}</p>
              </div>
              {notice && (
                <p className="dashboard-notice" role="status">
                  {notice}
                </p>
              )}
            </div>

            {error && (
              <Alert variant="destructive" className="dashboard-error">
                <AlertTitle>The request could not be completed</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <TabsContent value="notes" keepMounted className="dashboard-panel">
              <NotesWorkspace
                notes={notes}
                selectedId={selectedId}
                draft={draft}
                onDraftChange={setDraft}
                loading={loadingNotes}
                loadFailed={notesLoadFailed}
                saving={savingNote}
                generatingTags={generatingTags}
                deleting={deletingNote}
                onRefresh={refreshNotes}
                onNew={startNewNote}
                onSelect={selectNote}
                onSave={saveCurrentNote}
                onGenerateTags={addGeneratedTags}
                onDelete={removeSelectedNote}
              />
            </TabsContent>

            <TabsContent value="ask" keepMounted className="dashboard-panel">
              <AskWorkspace
                onError={(requestError) =>
                  setError(getErrorMessageFromUnknown(requestError))
                }
                onClearError={() => setError(null)}
                onOpenSource={openSourceNote}
                openingSource={openingSource}
              />
            </TabsContent>

            <TabsContent
              value="assistant"
              keepMounted
              className="dashboard-panel"
            >
              <ChatWorkspace
                onError={(requestError) =>
                  setError(getErrorMessageFromUnknown(requestError))
                }
                onClearError={() => setError(null)}
              />
            </TabsContent>

            <TabsContent value="queue" keepMounted className="dashboard-panel">
              <QueueWorkspace active={activeTab === "queue"} />
            </TabsContent>
          </section>
        </div>
      </Tabs>
    </main>
  )
}

function NotesWorkspace({
  notes,
  selectedId,
  draft,
  onDraftChange,
  loading,
  loadFailed,
  saving,
  generatingTags,
  deleting,
  onRefresh,
  onNew,
  onSelect,
  onSave,
  onGenerateTags,
  onDelete,
}: {
  notes: Note[]
  selectedId: string | null
  draft: NoteDraft
  onDraftChange: (value: SetStateAction<NoteDraft>) => void
  loading: boolean
  loadFailed: boolean
  saving: boolean
  generatingTags: boolean
  deleting: boolean
  onRefresh: () => Promise<void>
  onNew: () => void
  onSelect: (note: Note) => void
  onSave: () => Promise<void>
  onGenerateTags: (content: string) => Promise<void>
  onDelete: () => Promise<void>
}) {
  const [filter, setFilter] = useState("")
  const [confirmDelete, setConfirmDelete] = useState(false)
  const filteredNotes = notes.filter((note) => {
    const query = filter.trim().toLowerCase()

    return (
      !query ||
      note.title.toLowerCase().includes(query) ||
      note.content.toLowerCase().includes(query) ||
      note.tags.some((tag) => tag.toLowerCase().includes(query))
    )
  })

  return (
    <div className="dashboard-note-layout">
      <Card className="dashboard-note-list">
        <CardHeader>
          <CardTitle>Your library</CardTitle>
          <CardDescription>
            {notes.length} {notes.length === 1 ? "note" : "notes"}
          </CardDescription>
          <CardAction>
            <Button
              size="sm"
              onClick={onNew}
              disabled={saving}
              aria-label="Create a new note"
            >
              <Plus data-icon="inline-start" />
              New note
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="dashboard-note-list-content">
          <FieldGroup className="dashboard-list-search">
            <Field>
              <FieldLabel htmlFor="note-filter" className="sr-only">
                Filter notes
              </FieldLabel>
              <Input
                id="note-filter"
                type="search"
                placeholder="Filter your notes"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              />
            </Field>
          </FieldGroup>

          {loading ? (
            <div
              className="dashboard-note-skeletons"
              aria-label="Loading notes"
            >
              {Array.from({ length: 4 }, (_, index) => (
                <div className="dashboard-note-skeleton" key={index}>
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              ))}
            </div>
          ) : loadFailed ? (
            <Empty className="dashboard-empty">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileText />
                </EmptyMedia>
                <EmptyTitle>Notes could not be loaded</EmptyTitle>
                <EmptyDescription>
                  Check the backend connection, then try again.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button variant="outline" onClick={() => void onRefresh()}>
                  Try again
                </Button>
              </EmptyContent>
            </Empty>
          ) : notes.length === 0 ? (
            <Empty className="dashboard-empty">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileText />
                </EmptyMedia>
                <EmptyTitle>No notes yet</EmptyTitle>
                <EmptyDescription>
                  Add a title and the detail you will want to find later.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={onNew}>
                  <Plus data-icon="inline-start" />
                  Write your first note
                </Button>
              </EmptyContent>
            </Empty>
          ) : filteredNotes.length === 0 ? (
            <Empty className="dashboard-empty">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Search />
                </EmptyMedia>
                <EmptyTitle>No matching notes</EmptyTitle>
                <EmptyDescription>
                  Try another title, word, or tag.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="dashboard-note-items">
              {filteredNotes.map((note) => (
                <button
                  type="button"
                  className="dashboard-note-item"
                  data-active={note.id === selectedId}
                  key={note.id}
                  aria-pressed={note.id === selectedId}
                  onClick={() => onSelect(note)}
                >
                  <span className="dashboard-note-item-title">
                    {note.title}
                  </span>
                  <span className="dashboard-note-item-preview">
                    {note.content.replace(/\s+/g, " ").slice(0, 100)}
                  </span>
                  <span className="dashboard-note-item-meta">
                    {formatNoteDate(note.updatedAt)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="dashboard-note-editor">
        <CardHeader>
          <div className="dashboard-editor-heading">
            <Badge variant={selectedId ? "secondary" : "outline"}>
              {selectedId ? "Editing note" : "New note"}
            </Badge>
            <CardTitle>
              {draft.title.trim() || "Give this note a title"}
            </CardTitle>
            <CardDescription>
              Notes are indexed when they are saved.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form
            className="dashboard-note-form"
            onSubmit={(event: FormEvent<HTMLFormElement>) => {
              event.preventDefault()
              void onSave()
            }}
          >
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="note-title">Title</FieldLabel>
                <Input
                  id="note-title"
                  required
                  minLength={3}
                  placeholder="e.g. Refreshing Prisma client after schema changes"
                  value={draft.title}
                  onChange={(event) =>
                    onDraftChange((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  disabled={saving}
                />
                <FieldDescription>
                  Make it easy to recognize in search results.
                </FieldDescription>
              </Field>

              <Field>
                <FieldLabel htmlFor="note-content">Note</FieldLabel>
                <Textarea
                  id="note-content"
                  required
                  minLength={3}
                  placeholder="Write the steps, reasoning, or code detail you want to keep."
                  value={draft.content}
                  onChange={(event) =>
                    onDraftChange((current) => ({
                      ...current,
                      content: event.target.value,
                    }))
                  }
                  disabled={saving}
                  className="dashboard-note-textarea"
                />
                <FieldDescription>
                  Include the context your future self will need.
                </FieldDescription>
              </Field>

              <Field>
                <div className="dashboard-field-heading">
                  <FieldLabel htmlFor="note-tags">Tags</FieldLabel>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      generatingTags || draft.content.trim().length < 10
                    }
                    onClick={() => void onGenerateTags(draft.content)}
                  >
                    {generatingTags ? (
                      <Spinner data-icon="inline-start" />
                    ) : (
                      <WandSparkles data-icon="inline-start" />
                    )}
                    {generatingTags ? "Suggesting…" : "Suggest tags"}
                  </Button>
                </div>
                <Input
                  id="note-tags"
                  placeholder="nestjs, prisma, deployment"
                  value={draft.tags}
                  onChange={(event) =>
                    onDraftChange((current) => ({
                      ...current,
                      tags: event.target.value,
                    }))
                  }
                  disabled={saving}
                />
                <FieldDescription>
                  Separate tags with commas. Suggested tags can be edited.
                </FieldDescription>
              </Field>
            </FieldGroup>

            <div className="dashboard-note-actions">
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <FileText data-icon="inline-start" />
                )}
                {saving ? "Saving…" : selectedId ? "Save changes" : "Save note"}
              </Button>

              {selectedId && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setConfirmDelete(true)}
                  disabled={saving || deleting}
                >
                  <Trash2 data-icon="inline-start" />
                  Delete
                </Button>
              )}
            </div>
          </form>

          <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this note?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently removes the note and its indexed content.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deleting}>
                  Keep note
                </AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={deleting}
                  onClick={() => {
                    setConfirmDelete(false)
                    void onDelete()
                  }}
                >
                  {deleting && <Spinner data-icon="inline-start" />}
                  {deleting ? "Deleting…" : "Delete note"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  )
}

function AskWorkspace({
  onError,
  onClearError,
  onOpenSource,
  openingSource,
}: {
  onError: (error: unknown) => void
  onClearError: () => void
  onOpenSource: (id: string) => Promise<void>
  openingSource: boolean
}) {
  const [question, setQuestion] = useState("")
  const [result, setResult] = useState<AskResponse | null>(null)
  const [searching, setSearching] = useState(false)

  async function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = question.trim()

    if (query.length < 2) {
      return
    }

    onClearError()
    setSearching(true)

    try {
      setResult(await askVault(query))
    } catch (requestError) {
      onError(requestError)
    } finally {
      setSearching(false)
    }
  }

  return (
    <div className="dashboard-ask-layout">
      <Card>
        <CardHeader>
          <CardTitle>Search by meaning</CardTitle>
          <CardDescription>
            Ask about a decision, fix, or implementation detail in your notes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="dashboard-search-form"
            onSubmit={(event) => void submitQuestion(event)}
          >
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="vault-question">
                  What do you want to remember?
                </FieldLabel>
                <Input
                  id="vault-question"
                  required
                  minLength={2}
                  placeholder="Where did I configure Prisma for tests?"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  disabled={searching}
                />
              </Field>
            </FieldGroup>
            <Button
              type="submit"
              disabled={searching || question.trim().length < 2}
            >
              {searching ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <Search data-icon="inline-start" />
              )}
              {searching ? "Searching…" : "Search notes"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {result ? (
        <section className="dashboard-answer-section" aria-live="polite">
          <Card>
            <CardHeader>
              <CardTitle>Answer</CardTitle>
              <CardDescription>
                {result.sources.length
                  ? "Based on the notes most relevant to your question."
                  : "No source notes matched this question."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="dashboard-answer-text">{result.answer}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Source notes</CardTitle>
              <CardDescription>
                {result.sources.length
                  ? "Open a source to inspect or edit the original note."
                  : "No matching notes were found for this question."}
              </CardDescription>
            </CardHeader>
            {result.sources.length > 0 && (
              <CardContent className="dashboard-source-list">
                {result.sources.map((source) => (
                  <article
                    className="dashboard-source-item"
                    key={source.noteId}
                  >
                    <div className="dashboard-source-heading">
                      <h3>{source.title}</h3>
                      <Badge variant="secondary">
                        {Math.round(source.similarity * 100)}% match
                      </Badge>
                    </div>
                    <p>{source.snippet}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={openingSource}
                      onClick={() => void onOpenSource(source.noteId)}
                    >
                      {openingSource ? (
                        <Spinner data-icon="inline-start" />
                      ) : (
                        <FileText data-icon="inline-start" />
                      )}
                      Open note
                    </Button>
                  </article>
                ))}
              </CardContent>
            )}
          </Card>
        </section>
      ) : (
        <Empty className="dashboard-ask-empty">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BrainCircuit />
            </EmptyMedia>
            <EmptyTitle>Your notes, searched by meaning</EmptyTitle>
            <EmptyDescription>
              Ask a question in your own words. DevVault returns a short answer
              and the notes it used.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <p>For example: “What fixed the test database connection?”</p>
          </EmptyContent>
        </Empty>
      )}
    </div>
  )
}

function ChatWorkspace({
  onError,
  onClearError,
}: {
  onError: (error: unknown) => void
  onClearError: () => void
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "I can search your notes or help save a detail. What are you working through?",
    },
  ])
  const [draft, setDraft] = useState("")
  const [sending, setSending] = useState(false)

  async function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = draft.trim()

    if (!message || sending) {
      return
    }

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: message,
    }
    const pendingId = crypto.randomUUID()

    setDraft("")
    setSending(true)
    onClearError()
    setMessages((current) => [
      ...current,
      userMessage,
      {
        id: pendingId,
        role: "assistant",
        content: "Working with your vault…",
        pending: true,
      },
    ])

    let streamedAnswer = ""

    try {
      const response = await chatWithVaultStream(message, (delta) => {
        streamedAnswer += delta
        setMessages((current) =>
          current.map((item) =>
            item.id === pendingId
              ? { ...item, content: streamedAnswer }
              : item
          )
        )
      })
      setMessages((current) =>
        current.map((item) =>
          item.id === pendingId
            ? {
                id: pendingId,
                role: "assistant",
                content: response.answer,
                toolsUsed: response.toolsUsed,
              }
            : item
        )
      )
    } catch (requestError) {
      setMessages((current) =>
        current
          .map((item) =>
            item.id === pendingId
              ? streamedAnswer
                ? { ...item, content: streamedAnswer, pending: false }
                : null
              : item
          )
          .filter((item): item is ChatMessage => item !== null)
      )
      setDraft(message)
      onError(requestError)
    } finally {
      setSending(false)
    }
  }

  return (
    <Card className="dashboard-chat-card">
      <CardHeader>
        <CardTitle>Assistant</CardTitle>
        <CardDescription>
          It can search existing notes and create one when you ask it to
          remember something.
        </CardDescription>
      </CardHeader>
      <CardContent className="dashboard-chat-transcript">
        <MessageScrollerProvider autoScroll>
          <MessageScroller className="dashboard-chat-thread">
            <MessageScrollerViewport aria-label="Assistant conversation">
              <MessageScrollerContent>
                {messages.map((message) => (
                  <MessageScrollerItem
                    key={message.id}
                    messageId={message.id}
                    scrollAnchor={message.role === "user"}
                  >
                    <Message align={message.role === "user" ? "end" : "start"}>
                      <MessageAvatar className="dashboard-chat-avatar">
                        {message.role === "user" ? (
                          <UserRound aria-hidden="true" />
                        ) : (
                          <Bot aria-hidden="true" />
                        )}
                      </MessageAvatar>
                      <MessageContent>
                        <MessageHeader>
                          {message.role === "user" ? "You" : "DevVault"}
                        </MessageHeader>
                        <Bubble
                          align={message.role === "user" ? "end" : "start"}
                          variant={
                            message.role === "user" ? "default" : "muted"
                          }
                        >
                          <BubbleContent>
                            {message.pending && (
                              <Spinner data-icon="inline-start" />
                            )}
                            {message.content}
                          </BubbleContent>
                        </Bubble>
                        {message.toolsUsed && message.toolsUsed.length > 0 && (
                          <Trace aria-label="Assistant activity">
                            {message.toolsUsed.map((tool, index) => (
                              <TraceLine key={`${tool}-${index}`}>
                                <TraceIcon>
                                  <Sparkles />
                                </TraceIcon>
                                <TraceTitle>
                                  {tool === "search-notes"
                                    ? "Searched your notes"
                                    : tool === "create-note"
                                      ? "Used the note creation tool"
                                      : "Used a vault tool"}
                                </TraceTitle>
                              </TraceLine>
                            ))}
                          </Trace>
                        )}
                        {message.pending && (
                          <MessageFooter>In progress</MessageFooter>
                        )}
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>
                ))}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
      </CardContent>
      <CardFooter className="dashboard-chat-composer">
        <form
          className="dashboard-chat-form"
          onSubmit={(event) => void submitMessage(event)}
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="assistant-message" className="sr-only">
                Message the assistant
              </FieldLabel>
              <Textarea
                id="assistant-message"
                rows={2}
                placeholder="Ask a question or tell DevVault what to remember"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                disabled={sending}
                className="dashboard-chat-input"
              />
              <FieldDescription>
                This conversation stays in this page; each message is sent
                separately.
              </FieldDescription>
            </Field>
          </FieldGroup>
          <Button type="submit" disabled={sending || !draft.trim()}>
            {sending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <Send data-icon="inline-start" />
            )}
            {sending ? "Sending…" : "Send message"}
          </Button>
        </form>
      </CardFooter>
    </Card>
  )
}

function QueueWorkspace({ active }: { active: boolean }) {
  const [snapshot, setSnapshot] = useState<QueueSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refreshVersion, setRefreshVersion] = useState(0)

  useEffect(() => {
    if (!active) {
      return
    }

    let mounted = true
    let refreshTimer: ReturnType<typeof setTimeout>

    async function refresh() {
      try {
        const status = await getQueueStatus()

        if (mounted) {
          setSnapshot(status)
          setError(null)
        }
      } catch (requestError) {
        if (mounted) {
          setError(getErrorMessageFromUnknown(requestError))
        }
      } finally {
        if (mounted) {
          refreshTimer = setTimeout(() => void refresh(), 5000)
        }
      }
    }

    void refresh()

    return () => {
      mounted = false
      clearTimeout(refreshTimer)
    }
  }, [active, refreshVersion])

  const statuses = [
    { key: "wait", label: "Waiting", icon: Clock3 },
    { key: "active", label: "Active", icon: LoaderCircle },
    { key: "completed", label: "Completed", icon: CircleCheck },
    { key: "failed", label: "Failed", icon: CircleX },
    { key: "delayed", label: "Delayed", icon: Clock3 },
  ] as const

  return (
    <div className="dashboard-queue">
      <div className="dashboard-queue-heading">
        <div>
          <h2>Note processing</h2>
          <p>Queue totals and the latest embedding jobs refresh every 5 seconds.</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setError(null)
            setRefreshVersion((current) => current + 1)
          }}
        >
          <RefreshCw data-icon="inline-start" />
          Refresh
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Queue status could not be loaded</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="dashboard-queue-summary">
        {statuses.map(({ key, label, icon: Icon }) => (
          <Card className="dashboard-queue-stat" key={key}>
            <CardContent>
              <div className="dashboard-queue-stat-label">
                <Icon aria-hidden="true" />
                <span>{label}</span>
              </div>
              <p>{snapshot ? snapshot.counts[key] : "—"}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent jobs</CardTitle>
          <CardDescription>
            Job contents are kept out of this status view.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!snapshot && !error ? (
            <p className="dashboard-queue-empty">Loading queue status…</p>
          ) : snapshot?.recentJobs.length ? (
            <ul className="dashboard-queue-jobs">
              {snapshot.recentJobs.map((job) => (
                <li className="dashboard-queue-job" key={job.id}>
                  <div>
                    <p className="dashboard-queue-job-name">{job.name}</p>
                    <p className="dashboard-queue-job-meta">
                      Job {job.id} · {job.attemptsMade}/{job.attempts} attempts
                      ·{" "}
                      {new Intl.DateTimeFormat("en", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(job.timestamp))}
                    </p>
                  </div>
                  <Badge
                    variant={
                      job.state === "failed"
                        ? "destructive"
                        : job.state === "active"
                          ? "default"
                          : "secondary"
                    }
                  >
                    {job.state}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dashboard-queue-empty">
              No jobs are currently available in the queue.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
