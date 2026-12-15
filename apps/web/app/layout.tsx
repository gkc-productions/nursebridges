import "./globals.css";
import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Newsreader, Public_Sans } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { MOTION_BOOT_SCRIPT } from "../lib/motion";
import { SERVICE_AREA_LABEL, indexingAllowed, siteUrl } from "../lib/site";
import Motion from "./motion";

// Fonts are downloaded at build time and served from this site, so pages make
// no third-party font requests (the privacy notice relies on that).
const display = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], weight: ["400", "500", "600"], variable: "--font-display", display: "swap" });
const body = Public_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-body", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono", display: "swap" });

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
    { media: "(prefers-color-scheme: light)", color: "#eef3f2" },
    { media: "(prefers-color-scheme: dark)", color: "#0a1418" }
  ]
};

function Brand() {
  return (
    <Link className="brand" href="/" aria-label="NurseBridges home">
      <Image src="/brand/nursebridge-mark.png" alt="" width={36} height={36} priority />
      <span>NurseBridges</span>
    </Link>
  );
}

const navLinks = [
  { href: "/#appointment-day", label: "An appointment day" },
  { href: "/#scope", label: "Planned scope" },
  { href: "/nurses", label: "For nurses" },
  { href: "/#faq", label: "FAQ" }
];

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The boot script adds the "motion" class before React hydrates, so the
    // class list legitimately differs from the server render.
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: MOTION_BOOT_SCRIPT }} />
      </head>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <div className="status-bar" role="note">
          <span className="status-dot" aria-hidden="true" />
          <span><strong>Pre-launch.</strong> Early access only in the {SERVICE_AREA_LABEL}. NurseBridges is not yet providing services.</span>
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
              <span className="footer-label">Site</span>
              <Link href="/early-access">Request early access</Link>
              <Link href="/nurses">For registered nurses</Link>
              <Link href="/privacy">Early-access privacy notice</Link>
            </nav>
            <p className="footer-emergency">
              <strong>Not for emergencies.</strong> If you or someone you care for needs urgent help, call 911.
            </p>
            <p className="footer-fine">
              © {new Date().getFullYear()} NurseBridges. NurseBridges is not a hospital, clinic, or emergency service. Photos are
              illustrative and do not show NurseBridges nurses or patients.
            </p>
          </div>
        </footer>
        <Motion />
      </body>
    </html>
  );
}
