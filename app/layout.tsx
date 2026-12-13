import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rumbo Norte CRM",
  description: "Single customer view for a small travel agency (synthetic data).",
};

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/contacts", label: "Contacts" },
  { href: "/segments", label: "Segments" },
  { href: "/identity", label: "Identity rule" },
  { href: "/quality", label: "Data quality" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">
        <header className="border-b border-neutral-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4">
            <Link href="/" className="font-semibold">
              Rumbo Norte <span className="font-normal text-neutral-500">CRM</span>
            </Link>
            <nav className="flex flex-wrap gap-4 text-sm text-neutral-700">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="hover:text-black hover:underline">
                  {n.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
        <footer className="mx-auto max-w-6xl px-6 pb-10 text-xs text-neutral-500">
          University project. All customer data is invented.
        </footer>
      </body>
    </html>
  );
}
