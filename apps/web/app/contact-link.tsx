import { CONTACT_PLACEHOLDER, contactEmail } from "../lib/contact";

// Renders the removal/stop-contact address, or an unmistakable placeholder
// when none is configured, so a missing address can't go unnoticed.
export default function ContactLink({ subject }: { subject?: string }) {
  const email = contactEmail();
  if (!email) {
    return <mark className="placeholder" data-placeholder="contact-email">{CONTACT_PLACEHOLDER}</mark>;
  }
  const href = subject ? `mailto:${email}?subject=${encodeURIComponent(subject)}` : `mailto:${email}`;
  return <a href={href}>{email}</a>;
}
