"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { ChevronDown, ChevronLeft, ChevronRight, CircleAlert, LoaderCircle, Mail, Search } from "lucide-react";

import { RoleGate } from "@/components/auth/role-gate";
import { Sidebar } from "@/components/dashboard/sidebar";
import { TopHeader } from "@/components/dashboard/top-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import api from "@/lib/api";

const PAGE_SIZE = 25;

const statusLabels = {
  sent: "Sent",
  delivered: "Delivered",
  delayed: "Delayed",
  bounced: "Bounced",
  complained: "Complained",
  opened: "Opened",
  clicked: "Clicked",
  suppressed: "Suppressed",
  failed: "Failed",
};

const statusStyles = {
  sent: "bg-[#e8efff] text-[#3158a5]",
  delivered: "bg-[#e6f6ec] text-[#17663a]",
  delayed: "bg-[#fff3cf] text-[#815400]",
  bounced: "bg-[#ffdad6] text-[#93000a]",
  complained: "bg-[#ffdad6] text-[#93000a]",
  opened: "bg-[#eee8ff] text-[#5c3ca8]",
  clicked: "bg-[#eee8ff] text-[#5c3ca8]",
  suppressed: "bg-[#f1e6e3] text-[#724a3d]",
  failed: "bg-[#ffdad6] text-[#93000a]",
};

const emailTypeLabels = {
  registration_confirmation: "Registration confirmation",
  event_invitation: "Event invitation",
  account_security: "Account security",
  application_email: "Application email",
};

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function FilterSelect({ label, value, onChange, children }) {
  return (
    <div className="relative min-w-0">
      <select
        aria-label={label}
        value={value}
        onChange={onChange}
        className="min-h-11 w-full appearance-none rounded-xl border border-[#e5d9d2] bg-white px-3.5 pr-10 text-sm font-medium text-[#514640] outline-none transition hover:border-[#d9c8be] focus:border-[#f6671e] focus:ring-2 focus:ring-[#f6671e]/15 sm:px-4"
      >
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-[#766b65] sm:right-4" />
    </div>
  );
}

function EmailLogsShell({ user, logout }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [period, setPeriod] = useState("15d");
  const [status, setStatus] = useState("all");
  const [pageIndex, setPageIndex] = useState(0);
  const [cursors, setCursors] = useState([null]);

  function resetPagination() {
    setPageIndex(0);
    setCursors([null]);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const currentCursor = cursors[pageIndex] || null;
  const { data, error, isLoading, mutate } = useSWR(
    ["/api/email-logs", debouncedSearch, period, status, currentCursor],
    ([url, currentSearch, currentPeriod, currentStatus, cursor]) => api.get(url, {
      params: {
        search: currentSearch || undefined,
        period: currentPeriod,
        status: currentStatus,
        after: cursor || undefined,
      },
    }).then((response) => response.data),
    {
      refreshInterval: debouncedSearch ? 0 : 15000,
      revalidateOnFocus: true,
      refreshWhenHidden: false,
      refreshWhenOffline: false,
    },
  );

  const logs = Array.isArray(data?.data) ? data.data : [];
  const meta = data?.meta ?? {};
  const checkedAt = meta?.checked_at ?? null;
  const emptyMessage = meta?.scan_limit_reached
    ? `No match in the ${Number(meta.scanned ?? 0).toLocaleString()} Resend emails scanned so far. Use Next to continue searching older messages.`
    : meta?.has_more
      ? "No matching emails in this batch. More Resend records remain; use Next to continue."
      : "No Resend emails match these filters.";
  const currentPage = pageIndex + 1;
  const firstItem = logs.length === 0 ? 0 : pageIndex * PAGE_SIZE + 1;
  const lastItem = pageIndex * PAGE_SIZE + logs.length;

  return (
    <div className="min-h-screen bg-[#fffaf7] text-[#25170f]">
      <Sidebar role={user.role} activeItem="Email Logs" mobileOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <TopHeader onMenuOpen={() => setSidebarOpen(true)} onLogout={logout} user={user} />

      <div className="xl:pl-72">
        <main className="min-h-screen px-4 pt-[72px] pb-8 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1600px] space-y-6">
            <section className="space-y-1 pt-0.5">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-[#ffdece] text-[#f6671e]">
                  <Mail aria-hidden="true" className="size-5" />
                </span>
                <h1 className="text-[28px] leading-9 font-bold tracking-tight sm:text-4xl sm:leading-11">Email Logs</h1>
              </div>
              <p className="text-sm text-[#6f625b]">Live sent-email activity from Resend for Hype Event Hub. Browsing refreshes every 15 seconds; recipient searches scan older Resend pages on demand.</p>
            </section>

            <Card className="p-4 sm:p-5">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1fr)_200px_200px]">
                <div className="col-span-2 flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-[#e5d9d2] bg-white px-3 focus-within:border-[#f6671e] focus-within:ring-2 focus-within:ring-[#f6671e]/15 lg:col-span-1">
                  <Search aria-hidden="true" className="size-4 shrink-0 text-[#766b65]" />
                  <Input
                    type="search"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      resetPagination();
                    }}
                    placeholder="Search email..."
                    aria-label="Search recipient email"
                    className="h-10 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
                  />
                </div>

                <FilterSelect
                  label="Filter by date range"
                  value={period}
                  onChange={(event) => {
                    setPeriod(event.target.value);
                    resetPagination();
                  }}
                >
                  <option value="15d">Last 15 days</option>
                  <option value="30d">Last 30 days</option>
                  <option value="90d">Last 90 days</option>
                  <option value="all">All time</option>
                </FilterSelect>
                <FilterSelect
                  label="Filter by email status"
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value);
                    resetPagination();
                  }}
                >
                  <option value="all">All Statuses</option>
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </FilterSelect>
              </div>
            </Card>

            {error && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#ffdad6] px-4 py-3 text-sm font-medium text-[#93000a]">
                <span className="flex items-center gap-2"><CircleAlert aria-hidden="true" className="size-4 shrink-0" />{error?.response?.data?.message || "Email logs could not be loaded."}</span>
                <Button type="button" variant="secondary" onClick={() => mutate()}>Try again</Button>
              </div>
            )}

            <Card className="overflow-hidden p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                  <thead className="bg-[#fff4ee] text-xs font-semibold tracking-wide text-[#6f625b] uppercase">
                    <tr>
                      <th scope="col" className="px-5 py-4">Recipient</th>
                      <th scope="col" className="px-5 py-4">Subject</th>
                      <th scope="col" className="px-5 py-4">Type</th>
                      <th scope="col" className="px-5 py-4">Status</th>
                      <th scope="col" className="px-5 py-4">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ffdece]/70">
                    {isLoading ? (
                      <tr><td colSpan={5} className="h-40 text-center text-[#6f625b]"><LoaderCircle aria-label="Loading email logs" className="mx-auto size-6 animate-spin text-[#f6671e]" /></td></tr>
                    ) : error ? (
                      <tr><td colSpan={5} className="h-28 px-5 text-center text-[#6f625b]">The email log table is unavailable.</td></tr>
                    ) : logs.length === 0 ? (
                      <tr><td colSpan={5} className="h-36 px-5 text-center text-[#6f625b]">{emptyMessage}</td></tr>
                    ) : logs.map((log) => {
                      const displayDate = log.last_event_at || log.sent_at || log.queued_at;
                      const emailType = emailTypeLabels[log.email_type] || "Application email";
                      const statusLabel = statusLabels[log.status] || log.status;

                      return (
                        <tr key={log.id} className="align-middle hover:bg-[#fffaf7]">
                          <td className="max-w-[260px] px-5 py-4 font-medium break-all text-[#25170f]">{log.recipient}</td>
                          <td className="max-w-[360px] px-5 py-4 text-[#514640]">{log.subject}</td>
                          <td className="px-5 py-4 text-[#6f625b]">{emailType}{log.event_title ? ` · ${log.event_title}` : ""}</td>
                          <td className="px-5 py-4">
                            <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[log.status] || "bg-[#f1e6e3] text-[#514640]"}`}>
                              {statusLabel}
                            </span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap text-[#6f625b]">{formatDate(displayDate)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <footer className="flex flex-col gap-3 border-t border-[#ffdece]/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="text-xs text-[#6f625b]">{logs.length ? `Showing ${firstItem}–${lastItem} emails from Resend` : "0 emails from Resend"}{checkedAt ? ` · Updated ${formatDate(checkedAt)}` : ""}</p>
                <div className="flex items-center justify-end gap-2">
                  <span className="mr-1 text-xs text-[#6f625b]">Page {currentPage}{meta?.has_more ? "+" : ""}</span>
                  <Button type="button" variant="secondary" size="icon" aria-label="Previous page" title="Previous page" disabled={pageIndex <= 0 || isLoading} onClick={() => setPageIndex((value) => Math.max(0, value - 1))}><ChevronLeft aria-hidden="true" className="size-4" /></Button>
                  <Button type="button" variant="secondary" size="icon" aria-label="Next page" title="Next page" disabled={!meta?.has_more || !meta?.next_cursor || isLoading} onClick={() => {
                    const nextPage = pageIndex + 1;
                    const nextCursors = cursors.slice(0, nextPage);
                    nextCursors[nextPage] = meta?.next_cursor ?? null;
                    setCursors(nextCursors);
                    setPageIndex(nextPage);
                  }}><ChevronRight aria-hidden="true" className="size-4" /></Button>
                </div>
              </footer>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}

export default function EmailLogsPage() {
  return <RoleGate>{({ user, logout }) => <EmailLogsShell user={user} logout={logout} />}</RoleGate>;
}
