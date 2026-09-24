import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Early-access privacy notice",
  description: "What NurseBridges collects through the early-access form on this website, and how it is used.",
  alternates: { canonical: "/privacy" }
};

// Describes only what this website actually does. A full privacy policy needs
// legal review before any service launches (decision review, launch gates).
export default function PrivacyPage() {
  return (
    <div className="container narrow prose" style={{ paddingBottom: 72 }}>
      <div className="page-head">
        <p className="eyebrow">Privacy</p>
        <h1>Early-access privacy notice</h1>
        <p>
          This notice covers only the early-access form on this website. NurseBridges is not yet providing services. A full
          privacy policy will be published before any service begins.
        </p>
      </div>

      <h2>What we collect</h2>
      <p>When you request early access, you give us:</p>
      <ul>
        <li>your name and email address;</li>
        <li>your phone number, if you choose to add it;</li>
        <li>your city or ZIP code;</li>
        <li>whether the request is for you or a family member; and</li>
        <li>your agreement to be contacted, with the time you gave it.</li>
      </ul>
      <p>
        We do not ask for diagnoses, medications, medical history, insurance details, or documents, and we ask you not to
        include them.
      </p>

      <h2>How we use it</h2>
      <p>
        We use this information only to contact you about early access and whether NurseBridges is available in your area.
        Sending a request does not create an account.
      </p>

      <h2>Where it goes</h2>
      <p>
        The form sends your details to NurseBridges' own systems, where our team reviews early-access requests. This
        website does not use advertising or analytics cookies or tracking scripts.
      </p>

      <h2>Your choices</h2>
      <p>
        If you'd like us to remove your request or stop contacting you, reply to any message we send you and tell us. You
        don't need to send another request to update your details.
      </p>

      <p style={{ marginTop: 32 }}>
        <Link href="/early-access">Back to the early-access form</Link>
      </p>
    </div>
  );
}
