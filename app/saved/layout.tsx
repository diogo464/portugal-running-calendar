import type { Metadata } from "next"

// Saved races live in the visitor's browser, so there is nothing here for search engines.
export const metadata: Metadata = {
  title: "Provas guardadas | Portugal Run Calendar",
  robots: { index: false, follow: true },
}

export default function SavedLayout({ children }: { children: React.ReactNode }) {
  return children
}
