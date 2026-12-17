import type { Metadata } from "next"

import Dashboard from "@/components/dashboard"

export const metadata: Metadata = {
  title: "Vault dashboard | DevVault AI",
  description:
    "Save developer notes, search them by meaning, and ask the DevVault assistant.",
}

export default function DashboardPage() {
  return <Dashboard />
}
