"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { adminFetch, getAdminAccessToken } from "../../lib/adminAuthClient";
import {
  getDispatchState,
  getDispatchStateLabel,
  getLastActivityAt,
  getNextDispatcherAction,
  sortDispatchQueue
} from "../../lib/jobQueueView";

type JobRow = {
  id: string;
  status: string;
  title: string;
  description: string | null;
  address: string | null;
  service_city: string | null;
  service_state: string | null;
  start_time: string | null;
  hourly_rate: number | null;
  created_at: string;
  updated_at: string | null;
  last_activity_at: string | null;
  applicant_count: number;
  approved_applicant_count: number;
  patient_name: string | null;
  nurse_user_id: string | null;
  nurse_name: string | null;
};

function formatDateTime(value: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString();
}

function formatRate(value: number | null) {
  if (value === null || value === undefined) return "-";
  return `$${value}/hr`;
}

function relativeAge(value: string | null) {
  if (!value) return "-";
  const minutes = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 60_000));
  if (Number.isNaN(minutes)) return "-";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

function formatLocation(job: Pick<JobRow, "service_city" | "service_state" | "address">) {
  return [job.service_city, job.service_state].filter(Boolean).join(", ") || job.address || "Location pending";
}

export default function JobsPage() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"active" | "open" | "assigned" | "all">("active");

  useEffect(() => {
    const load = async () => {
      const token = getAdminAccessToken();
      if (!token) {
        setError("Please sign in.");
        return;
      }

      const res = await adminFetch("/api/admin/jobs");

      if (!res.ok) {
        setError("Unable to load jobs.");
        return;
      }

      const data = (await res.json()) as JobRow[];
      setJobs(sortDispatchQueue(data));
    };

    void load();
  }, []);

  const visibleJobs = useMemo(() => jobs.filter((job) => {
    const matchesFilter = filter === "all"
      || (filter === "active" && (job.status === "open" || job.status === "assigned"))
      || job.status === filter;
    const haystack = `${job.title} ${job.patient_name ?? ""} ${job.nurse_name ?? ""} ${job.service_city ?? ""} ${job.service_state ?? ""} ${getNextDispatcherAction(job)} ${getDispatchStateLabel(getDispatchState(job))}`.toLowerCase();
    return matchesFilter && haystack.includes(query.trim().toLowerCase());
  }), [filter, jobs, query]);

  const openCount = jobs.filter((job) => job.status === "open").length;
  const assignedCount = jobs.filter((job) => job.status === "assigned").length;
  const readyCount = jobs.filter((job) => getDispatchState(job) === "ready_to_assign").length;
  const urgentCount = jobs.filter((job) => ["overdue_open", "time_sensitive"].includes(getDispatchState(job))).length;

  return (
    <>
    <section className="page-intro">
      <div><p className="eyebrow">Dispatch</p><h2>Care request queue</h2><p>Prioritize requests by schedule risk, applicant readiness, assignment state, and latest activity.</p></div>
      <div className="compact-stats"><span><strong>{urgentCount}</strong><small>Time sensitive</small></span><span><strong>{readyCount}</strong><small>Ready to assign</small></span><span><strong>{assignedCount}</strong><small>In progress</small></span><span><strong>{jobs.length}</strong><small>All records</small></span></div>
    </section>
    <section className="data-section">
      <div className="dispatch-summary-strip" aria-label="Dispatch summary">
        <span><strong>{openCount}</strong> open requests</span>
        <span><strong>{jobs.reduce((total, job) => total + job.applicant_count, 0)}</strong> active applicants</span>
        <span><strong>{jobs.reduce((total, job) => total + (job.approved_applicant_count ?? 0), 0)}</strong> approved applicants</span>
      </div>
      <div className="queue-toolbar">
        <div className="segmented" aria-label="Filter care requests">
          {(["active", "open", "assigned", "all"] as const).map((option) => <button className={filter === option ? "active" : ""} key={option} onClick={() => setFilter(option)}>{option}</button>)}
        </div>
        <label className="search-field"><span>⌕</span><input aria-label="Search requests" placeholder="Search patient, nurse, city, action" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      </div>
      {error ? <p className="notice">{error}</p> : null}
      <div className="table-shell"><table>
        <thead>
          <tr>
            <th>Priority</th>
            <th>Request</th>
            <th>Schedule / location</th>
            <th>People</th>
            <th>Coverage</th>
            <th>Last update</th>
            <th>Next action</th>
          </tr>
        </thead>
        <tbody>
          {visibleJobs.map((job) => {
            const dispatchState = getDispatchState(job);
            const nextAction = getNextDispatcherAction(job);
            return (
            <tr className={`dispatch-row dispatch-row-${dispatchState}`} key={job.id}>
              <td>
                <span className={`badge state-badge state-${dispatchState}`}>{getDispatchStateLabel(dispatchState)}</span>
                <div className="table-meta">{job.status.replaceAll("_", " ")}</div>
              </td>
              <td>
                <strong>{job.title}</strong>
                <div className="table-meta">Pricing: {job.hourly_rate == null ? "quote pending" : `${formatRate(job.hourly_rate)} legacy`}</div>
              </td>
              <td>
                <strong>{formatDateTime(job.start_time)}</strong>
                <div className="table-meta">{formatLocation(job)}</div>
              </td>
              <td>
                <strong>{job.patient_name ?? "Patient pending"}</strong>
                <div className="table-meta">{job.nurse_name ?? (job.nurse_user_id ? "Assigned professional" : "Unassigned")}</div>
              </td>
              <td>
                <strong>{job.applicant_count} applicant{job.applicant_count === 1 ? "" : "s"}</strong>
                <div className="table-meta">{job.approved_applicant_count ?? 0} approved</div>
              </td>
              <td>
                <strong>{relativeAge(getLastActivityAt(job))}</strong>
                <div className="table-meta">Created {relativeAge(job.created_at)}</div>
              </td>
              <td>
                <Link className="row-action" href={`/jobs/${job.id}`}>{nextAction} <span>›</span></Link>
              </td>
            </tr>
            );
          })}
        </tbody>
      </table></div>
      {visibleJobs.length === 0 && !error ? <div className="empty-state centered"><strong>No matching requests</strong><p>Try another status or search term.</p></div> : null}
    </section>
    </>
  );
}
