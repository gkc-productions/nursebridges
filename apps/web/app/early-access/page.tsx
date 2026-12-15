import type { Metadata } from "next";
import Link from "next/link";
import { SERVICE_AREA_LABEL } from "../../lib/site";
import ContactLink from "../contact-link";
import EarlyAccessForm from "./early-access-form";

export const metadata: Metadata = {
  title: "Request early access",
  description: `Request early access to NurseBridges, an RN appointment-companion service in preparation for the ${SERVICE_AREA_LABEL}.`,
  alternates: { canonical: "/early-access" }
};

export default function EarlyAccessPage() {
  return (
    <div className="container narrow">
      <div className="page-head">
        <p className="eyebrow">Early access · {SERVICE_AREA_LABEL}</p>
        <h1>Request early access</h1>
        <p>
          Tell us how to reach you, and we'll keep your request so we can contact you if NurseBridges becomes available in
          your area. A request doesn't create an account, commit you to anything, or reserve a visit.
        </p>
      </div>
      <div className="card form-card">
        <EarlyAccessForm />
      </div>
      <p className="hint" style={{ marginBottom: 72 }}>
        How we handle this information is explained in our <Link href="/privacy">early-access privacy notice</Link>. To
        remove a request or stop contact at any time, email <ContactLink subject="Early-access removal request" />.
      </p>
    </div>
  );
}
