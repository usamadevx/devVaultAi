import {
  ArrowRight,
  BrainCircuit,
  FilePlus2,
  FileText,
  Search,
  Sparkles,
  Tags,
  Wrench,
} from "lucide-react"

import VaultPreview from "@/components/vault-preview"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

const capabilities = [
  {
    icon: FilePlus2,
    title: "Keep the whole thought",
    description:
      "Save a title, note, and tags together. DevVault indexes the content so it is ready to find later.",
    endpoint: "POST /v1/notes",
  },
  {
    icon: Tags,
    title: "Let the right tags find you",
    description:
      "Generate a few useful technical tags from a note instead of stopping to categorize every detail.",
    endpoint: "POST /v1/notes/generate-tags",
  },
  {
    icon: Search,
    title: "Search the idea, not the filename",
    description:
      "Ask a question in plain language. The closest notes become the context for a concise answer.",
    endpoint: "GET /v1/notes/ask",
  },
  {
    icon: BrainCircuit,
    title: "See where an answer came from",
    description:
      "Answers include their source notes, so a useful memory is easy to inspect and trust.",
    endpoint: "Sources included",
  },
  {
    icon: Wrench,
    title: "Chat that can search and save",
    description:
      "The assistant can search your existing notes or create one when you ask it to remember something.",
    endpoint: "POST /v1/notes/chat",
  },
  {
    icon: FileText,
    title: "Manage notes end to end",
    description:
      "List, read, update, and remove notes through the same straightforward notes API.",
    endpoint: "GET · PATCH · DELETE /v1/notes",
  },
]

export default function Home() {
  return (
    <main id="top" className="site-shell">
      <header className="topbar page-width">
        <a className="brand" href="#top" aria-label="DevVault AI home">
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="brand-name">
            devvault<span>AI</span>
          </span>
        </a>

        <nav className="main-nav" aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#capabilities">Capabilities</a>
        </nav>

        <Button size="sm" variant="outline" render={<a href="/dashboard" />}>
          Open dashboard
          <ArrowRight data-icon="inline-end" />
        </Button>
      </header>

      <section className="hero page-width" aria-labelledby="hero-title">
        <div className="hero-copy">
          <Badge variant="secondary">
            <Sparkles data-icon="inline-start" />
            Developer knowledge, indexed
          </Badge>

          <h1 id="hero-title">
            Keep the thought.
            <span>Find it when it counts.</span>
          </h1>

          <p className="hero-description">
            Code snippets, decisions, and half-formed ideas become a searchable
            memory for your next build — with answers that point back to the
            notes behind them.
          </p>

          <div className="hero-actions">
            <Button size="lg" render={<a href="/dashboard" />}>
              Open your vault
              <ArrowRight data-icon="inline-end" />
            </Button>
            <a className="text-link" href="#capabilities">
              Browse capabilities
            </a>
          </div>

          <p className="hero-note">
            <span className="signal-dot" aria-hidden="true" />
            Save once. Find by meaning. Keep the source.
          </p>
        </div>

        <VaultPreview />
      </section>

      <section
        id="how-it-works"
        className="workflow-section"
        aria-labelledby="workflow-title"
      >
        <div className="page-width workflow-layout">
          <div className="workflow-heading">
            <p className="section-label">A better kind of memory</p>
            <h2 id="workflow-title">
              Your notes start connecting
              <br />
              the moment you save them.
            </h2>
          </div>
          <p className="workflow-summary">
            Every note is broken into useful pieces and indexed. Ask the
            question you remember — DevVault finds the related details, then
            shows its work.
          </p>
        </div>

        <div className="page-width workflow-steps">
          <article className="workflow-step">
            <div className="step-icon">
              <FilePlus2 aria-hidden="true" />
            </div>
            <div>
              <p className="step-kicker">Capture</p>
              <h3>Save the useful detail</h3>
              <p>
                Keep implementation notes, decisions, and snippets together.
              </p>
            </div>
          </article>
          <article className="workflow-step workflow-step-featured">
            <div className="step-icon step-icon-featured">
              <Sparkles aria-hidden="true" />
            </div>
            <div>
              <p className="step-kicker">Connect</p>
              <h3>Let meaning do the filing</h3>
              <p>
                Notes become searchable by what they explain, not just their
                title.
              </p>
            </div>
          </article>
          <article className="workflow-step">
            <div className="step-icon">
              <Search aria-hidden="true" />
            </div>
            <div>
              <p className="step-kicker">Recall</p>
              <h3>Ask, then check the source</h3>
              <p>Get a short answer with the notes that helped shape it.</p>
            </div>
          </article>
        </div>
      </section>

      <section
        id="capabilities"
        className="capabilities-section page-width"
        aria-labelledby="capabilities-title"
      >
        <div className="capabilities-intro">
          <div>
            <p className="section-label">A useful set of small tools</p>
            <h2 id="capabilities-title">
              Built around the way
              <br />
              developers remember.
            </h2>
          </div>
          <p>
            Start with a note. Add structure when it helps. Come back with a
            question when the details have left your head.
          </p>
        </div>

        <div className="capability-list">
          {capabilities.map((capability, index) => {
            const Icon = capability.icon

            return (
              <div className="capability-item" key={capability.title}>
                <article className="capability-row">
                  <span className="capability-icon">
                    <Icon aria-hidden="true" />
                  </span>
                  <h3>{capability.title}</h3>
                  <p>{capability.description}</p>
                  <code>{capability.endpoint}</code>
                </article>
                {index < capabilities.length - 1 && <Separator />}
              </div>
            )
          })}
        </div>
      </section>

      <section
        className="closing-section page-width"
        aria-labelledby="closing-title"
      >
        <div className="closing-mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="closing-copy">
          <p className="section-label">For the next time you need it</p>
          <h2 id="closing-title">Make your future self faster.</h2>
          <p>
            Keep the reasoning close to the code. Your next question will know
            where to look.
          </p>
        </div>
        <Button size="lg" variant="secondary" render={<a href="/dashboard" />}>
          Open the dashboard
          <ArrowRight data-icon="inline-end" />
        </Button>
      </section>

      <footer className="footer page-width">
        <a className="brand footer-brand" href="#top">
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="brand-name">
            devvault<span>AI</span>
          </span>
        </a>
        <p>Useful thoughts, ready when you are.</p>
        <a href="#capabilities">What it can do</a>
      </footer>
    </main>
  )
}
