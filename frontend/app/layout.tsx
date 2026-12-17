import { Geist, Geist_Mono } from "next/font/google"

import "./globals.css"
import type { Metadata } from "next"
import { cn } from "@/lib/utils"

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" })

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export const metadata: Metadata = {
  title: "DevVault AI — Find the note behind the next question",
  description:
    "Keep developer notes, snippets, and decisions in a searchable vault. Ask questions and get answers grounded in your own notes.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={cn("antialiased", fontMono.variable, geist.variable)}
    >
      <body>{children}</body>
    </html>
  )
}
