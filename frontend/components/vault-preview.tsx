"use client"

import { useRef } from "react"
import { useGSAP } from "@gsap/react"
import gsap from "gsap"
import { Check, Code2, FileText, Search, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

gsap.registerPlugin(useGSAP)

const recentNotes = [
  { icon: Code2, title: "Webhook retries", active: true },
  { icon: FileText, title: "Postgres indexes", active: false },
  { icon: FileText, title: "Auth edge cases", active: false },
]

export default function VaultPreview() {
  const previewRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const media = gsap.matchMedia()

      media.add("(prefers-reduced-motion: no-preference)", () => {
        const preview = previewRef.current
        const vaultElement = preview?.querySelector(".vault-window")
        const noteRows = preview?.querySelectorAll(".note-row")
        const queryPanel = preview?.querySelector(".query-panel")

        if (!vaultElement || !noteRows?.length || !queryPanel) {
          return
        }

        const timeline = gsap.timeline({
          defaults: { ease: "power2.out" },
        })

        timeline.fromTo(
          vaultElement,
          { autoAlpha: 0, y: 18 },
          { autoAlpha: 1, y: 0, duration: 0.65 }
        )
        timeline.fromTo(
          noteRows,
          { autoAlpha: 0, x: 8 },
          { autoAlpha: 1, x: 0, duration: 0.32, stagger: 0.07 },
          "-=0.25"
        )
        timeline.fromTo(
          queryPanel,
          { autoAlpha: 0, y: 10 },
          { autoAlpha: 1, y: 0, duration: 0.38 },
          "-=0.12"
        )
      })

      return () => media.revert()
    },
    { scope: previewRef }
  )

  return (
    <div ref={previewRef} className="preview-stage">
      <div className="preview-index" aria-hidden="true">
        <span>01</span>
        <span />
        <span>RECALL</span>
      </div>

      <div className="vault-window">
        <Card>
          <CardHeader className="vault-header">
            <div className="vault-heading">
              <span className="mini-brand-mark" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              <CardTitle>DevVault</CardTitle>
              <span className="workspace-name">/ sample vault</span>
            </div>
            <Badge variant="secondary">
              <Check data-icon="inline-start" />
              Indexed
            </Badge>
          </CardHeader>

          <CardContent className="vault-content">
            <aside className="note-rail" aria-label="Recent notes">
              <p className="rail-heading">Recent notes</p>
              <div className="note-rows">
                {recentNotes.map((note) => {
                  const Icon = note.icon

                  return (
                    <div
                      className={cn(
                        "note-row",
                        note.active && "note-row-active"
                      )}
                      key={note.title}
                    >
                      <Icon aria-hidden="true" />
                      <span>{note.title}</span>
                    </div>
                  )
                })}
              </div>
              <div className="rail-footer">
                <span className="signal-dot" aria-hidden="true" />
                Your knowledge base
              </div>
            </aside>

            <div className="note-detail">
              <div className="note-detail-heading">
                <div>
                  <p className="note-path">API / webhooks.ts</p>
                  <h2>Retry-safe webhook handler</h2>
                </div>
                <span className="note-date">Saved yesterday</span>
              </div>

              <div className="code-sample" aria-label="Saved code note">
                <div className="code-topline">
                  <span />
                  <span />
                  <span />
                  <p>typescript</p>
                </div>
                <pre>
                  <code>
                    <span className="code-muted">{"// "}</span>
                    <span className="code-comment">
                      ignore duplicate deliveries
                    </span>
                    {"\n"}
                    <span className="code-keyword">if</span>
                    {" ("}
                    <span className="code-variable">seenEvents</span>
                    {"."}
                    <span className="code-method">has</span>
                    {"("}
                    <span className="code-variable">event</span>
                    {"."}
                    <span className="code-property">id</span>
                    {")) "}
                    <span className="code-keyword">return</span>{" "}
                    <span className="code-string">
                      &quot;already processed&quot;
                    </span>
                  </code>
                </pre>
              </div>

              <div className="note-tags" aria-label="Note tags">
                <Badge variant="secondary">typescript</Badge>
                <Badge variant="secondary">webhooks</Badge>
                <Badge variant="secondary">reliability</Badge>
              </div>

              <div className="query-panel">
                <div className="query-question">
                  <Search aria-hidden="true" />
                  <p>Where did I handle duplicate webhook events?</p>
                </div>
                <div className="query-answer">
                  <span className="answer-mark" aria-hidden="true">
                    <Sparkles />
                  </span>
                  <div>
                    <p>
                      Check the webhook handler: it tests the event ID before
                      processing, then skips deliveries it has already seen.
                    </p>
                    <span className="answer-source">
                      <Check aria-hidden="true" />
                      Answered from 2 notes
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="preview-caption">
        <span>One question</span>
        <span className="caption-rule" />
        <span>Notes that already know the answer</span>
      </div>
    </div>
  )
}
