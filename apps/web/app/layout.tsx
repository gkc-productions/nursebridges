import "./globals.css";
import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { SERVICE_AREA_LABEL, indexingAllowed, siteUrl } from "../lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "NurseBridges — RN appointment companion, Atlanta (early access)",
    template: "%s — NurseBridges"
  },
  description:
    "NurseBridges is preparing a registered-nurse appointment-companion service for adults and family caregivers in the Atlanta metro area. Early access only; not yet providing services.",
  applicationName: "NurseBridges",
  openGraph: {
    type: "website",
    siteName: "NurseBridges",
    title: "NurseBridges — RN appointment companion (early access)",
    description:
      "A registered nurse to help you prepare for, attend, and follow up on planned medical appointments. Pre-launch in the Atlanta metro area.",
    images: [{ url: "/brand/nursebridge-mark.png", width: 1254, height: 1254, alt: "NurseBridges" }]
  },
  robots: indexingAllowed() ? { index: true, follow: true } : { index: false, follow: false },
  icons: { icon: "/brand/nursebridge-mark.png", apple: "/brand/nursebridge-mark.png" }
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1210" }
  ]
};

function Brand() {
  return (
    <Link className="brand" href="/" aria-label="NurseBridges home">
      <Image src="/brand/nursebridge-mark.png" alt="" width={40} height={40} priority />
      <span>NurseBridges</span>
    </Link>
  );
}

const navLinks = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#scope", label: "What's included" },
  { href: "/nurses", label: "For nurses" },
  { href: "/#faq", label: "FAQ" }
];

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <div className="status-bar" role="note">
          <strong>Pre-launch.</strong> Early access only in the {SERVICE_AREA_LABEL}. NurseBridges is not yet providing services.
        </div>
        <header className="site-header">
          <div className="container header-inner">
            <Brand />
            <nav className="nav-desktop" aria-label="Main">
              {navLinks.map((link) => (
                <Link key={link.href} href={link.href}>{link.label}</Link>
              ))}
            </nav>
            <div className="header-actions">
              <Link className="button button-primary button-small" href="/early-access">Request early access</Link>
              <details className="nav-mobile">
                <summary aria-label="Open menu">Menu</summary>
                <nav aria-label="Mobile">
                  {navLinks.map((link) => (
                    <Link key={link.href} href={link.href}>{link.label}</Link>
                  ))}
                  <Link href="/early-access">Request early access</Link>
                </nav>
              </details>
            </div>
          </div>
        </header>
        <main id="main">{children}</main>
        <footer className="site-footer">
          <div className="container footer-inner">
            <div className="footer-brand">
              <Brand />
              <p>An RN appointment-companion service in preparation for the {SERVICE_AREA_LABEL}.</p>
            </div>
            <nav aria-label="Footer" className="footer-links">
              <Link href="/early-access">Request early access</Link>
              <Link href="/nurses">For registered nurses</Link>
              <Link href="/privacy">Early-access privacy notice</Link>
            </nav>
            <p className="footer-emergency">
              <strong>Not for emergencies.</strong> If you or someone you care for needs urgent help, call 911.
            </p>
            <p className="footer-fine">© {new Date().getFullYear()} NurseBridges. NurseBridges is not a hospital, clinic, or emergency service.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
