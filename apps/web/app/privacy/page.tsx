import type { Metadata } from "next";
import Link from "next/link";
import ContactLink from "../contact-link";

export const metadata: Metadata = {
  title: "Early-access privacy notice",
  description: "What NurseBridges collects through the early-access form on this website, where it goes, and how to have it removed.",
  alternates: { canonical: "/privacy" }
};

// Describes only what this website and the existing access-request API actually
// do (services/api/src/routes/patientAccessRequestRoute.ts and migration
// 20260804013418_add_patient_access_requests.sql). A full privacy policy needs
// legal review before any service launches.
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

      <h2 id="remove">Remove your request or stop contact</h2>
      <p>
        To have your early-access request deleted, or to ask us not to contact you, email <ContactLink subject="Early-access removal request" /> from
        the address you used on the form. You don't need to have heard from us first.
      </p>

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
        When you submit the form, your details pass through the server that runs this website to the NurseBridges API, which
        saves them in the NurseBridges database. That database is hosted by our cloud database provider, Supabase. Access to
        early-access requests is limited to NurseBridges' server systems; they are not visible to other people using
        NurseBridges.
      </p>
      <p>
        To limit repeated submissions, the API also keeps a one-way (hashed) form of your email address in temporary memory,
        not in the database. This website does not use advertising or analytics cookies or tracking scripts.
      </p>

      <p style={{ marginTop: 32 }}>
        <Link href="/early-access">Back to the early-access form</Link>
      </p>
    </div>
  );
}
