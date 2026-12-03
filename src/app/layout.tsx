import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/lib/site";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: SITE_NAME, template: `%s · Buildemics Students` },
  description: SITE_DESCRIPTION,
  openGraph: { type: "website", siteName: SITE_NAME, title: SITE_NAME, description: SITE_DESCRIPTION },
  twitter: { card: "summary_large_image", title: SITE_NAME, description: SITE_DESCRIPTION },
  alternates: { types: { "text/plain": "/llms.txt" } },
};

export const viewport: Viewport = { themeColor: "#5C1FD0", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-ink/10 bg-white">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-ink/60 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>
              Buildemics pairs school students with PhD mentors for real research projects. Profiles marked
              “Demo” are sample data.
            </p>
            <p className="flex gap-4">
              <a className="hover:text-spark" href="/llms.txt">llms.txt</a>
              <a className="hover:text-spark" href="/llms-full.txt">llms-full.txt</a>
              <a className="hover:text-spark" href="/sitemap.xml">sitemap</a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
