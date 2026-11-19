import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { ThemeProvider } from "@/hooks/useTheme";
import { FilterProvider } from "@/hooks/useFilterContext";
import { SavedEventsProvider } from "@/hooks/useSavedEvents";
import { getSiteUrl } from "@/lib/utils";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: "Portugal Run Calendar — provas de corrida em Portugal",
  description: "Calendário de provas de corrida em Portugal: datas, distâncias, preços e inscrições de corridas, trails, meias maratonas e maratonas.",
  applicationName: "Portugal Run Calendar",
  formatDetection: { telephone: false, email: false, address: false },
  openGraph: {
    siteName: "Portugal Run Calendar",
    locale: "pt_PT",
    type: "website",
    images: ["/og-default.png"],
  },
  twitter: { card: "summary_large_image" },
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.png", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#18181B" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT" suppressHydrationWarning>
      <head />
      <body
        className={`${inter.variable} antialiased`}
      >
        {/* Google Analytics */}
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=AW-979750030"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'AW-979750030');
          `}
        </Script>

        <ThemeProvider defaultTheme="system" storageKey="portugal-running-theme">
          <SavedEventsProvider>
            <FilterProvider>
              {children}
            </FilterProvider>
          </SavedEventsProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
