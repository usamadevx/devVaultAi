import type { NextConfig } from "next"

const apiBaseUrl = (
  process.env.DEVVAULT_API_URL ?? "http://localhost:5000/v1"
).replace(/\/+$/, "")

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/notes/generate-tags",
        destination: `${apiBaseUrl}/notes/generate-tags`,
      },
      {
        source: "/api/notes/ask",
        destination: `${apiBaseUrl}/notes/ask`,
      },
      {
        source: "/api/notes/chat",
        destination: `${apiBaseUrl}/notes/chat`,
      },
      {
        source: "/api/notes/chat/stream",
        destination: `${apiBaseUrl}/notes/chat/stream`,
      },
      {
        source: "/api/notes/queue",
        destination: `${apiBaseUrl}/notes/queue`,
      },
      {
        source: "/api/notes/:id",
        destination: `${apiBaseUrl}/notes/:id`,
      },
      {
        source: "/api/notes",
        destination: `${apiBaseUrl}/notes`,
      },
    ]
  },
}

export default nextConfig
