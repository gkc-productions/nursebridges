import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container narrow page-head" style={{ paddingBottom: 96 }}>
      <p className="eyebrow">Page not found</p>
      <h1>We couldn't find that page</h1>
      <p>The link may be out of date.</p>
      <p><Link className="button button-primary" href="/">Go to the home page</Link></p>
    </div>
  );
}
