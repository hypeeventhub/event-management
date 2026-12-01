"use client";

import { Check, Clipboard, Link2, LoaderCircle, RefreshCw, X } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";

import { Button } from "@/components/ui/button";
import api from "@/lib/api";

function shareEndpoint(eventSlug) {
  return `/api/events/${encodeURIComponent(eventSlug)}/attendance-share-link`;
}

async function fetchShareStatus(url) {
  const response = await api.get(url);
  return response.data.data;
}

export function AttendanceShareControl({ eventSlug }) {
  const endpoint = shareEndpoint(eventSlug);
  const { data: linkStatus, error: statusError, isLoading, mutate } = useSWR(endpoint, fetchShareStatus);
  const [shareUrl, setShareUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function createLink() {
    if (busy) return;
    if (linkStatus?.active && !window.confirm("Replace the current link? The old URL will stop working immediately.")) return;

    setBusy(true);
    setError("");
    setMessage("");
    setCopied(false);
    try {
      const response = await api.post(endpoint);
      const url = new URL(`/shared-attendance/${encodeURIComponent(response.data.data.token)}`, window.location.origin).toString();
      setShareUrl(url);
      setMessage("Anyone with this link can view attendance, seating, and submitted custom form answers. Copy it now; replacing the link will disable this one.");
      await mutate();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "The share link could not be created.");
    } finally {
      setBusy(false);
    }
  }

  async function revokeLink() {
    if (busy || !window.confirm("Revoke this attendance link? Anyone using it will lose access.")) return;

    setBusy(true);
    setError("");
    setMessage("");
    setShareUrl("");
    setCopied(false);
    try {
      await api.delete(endpoint);
      await mutate();
      setMessage("The attendance link was revoked.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "The share link could not be revoked.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      setError("The link could not be copied. Select and copy the link text instead.");
    }
  }

  return (
    <section aria-label="External attendance link" className="w-full rounded-xl border border-[#ffdece] bg-white p-4 sm:max-w-xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-semibold"><Link2 className="size-4 text-[#f6671e]" />External attendance view</h2>
          <p className="mt-1 text-xs text-[#6f625b]">Read-only attendee list, submitted registration forms, seating chart, and exports.</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${linkStatus?.active ? "bg-[#e5f3e7] text-[#255b31]" : "bg-[#f7f1ed] text-[#6f625b]"}`}>
          {isLoading ? "Checking…" : statusError ? "Status unavailable" : linkStatus?.active ? "Link active" : "No active link"}
        </span>
      </div>

      {linkStatus?.active && !shareUrl && <p className="mt-3 text-xs text-[#6f625b]">The URL is shown only when first generated. Replace it to create and copy a fresh URL.</p>}
      {shareUrl && <div className="mt-3 space-y-2">
        <label htmlFor={`attendance-share-url-${eventSlug}`} className="sr-only">Attendance share URL</label>
        <input id={`attendance-share-url-${eventSlug}`} readOnly value={shareUrl} className="h-10 w-full rounded-lg border border-[#ead4c7] bg-[#fffaf7] px-3 text-xs text-[#25170f]" />
        <Button type="button" size="sm" variant="secondary" onClick={copyLink}><Clipboard className="size-4" />{copied ? <><Check className="size-4" />Copied</> : "Copy link"}</Button>
      </div>}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={createLink} disabled={busy || isLoading || Boolean(statusError)}>
          {busy ? <LoaderCircle className="animate-spin" /> : linkStatus?.active ? <RefreshCw /> : <Link2 />}
          {linkStatus?.active ? "Replace link" : "Create view-only link"}
        </Button>
        {linkStatus?.active && <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={revokeLink}><X className="size-4" />Revoke</Button>}
      </div>
      {message && <p role="status" className="mt-3 text-xs text-[#255b31]">{message}</p>}
      {error && <p role="alert" className="mt-3 text-xs text-[#93000a]">{error}</p>}
    </section>
  );
}
