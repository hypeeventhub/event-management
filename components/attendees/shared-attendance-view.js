"use client";

import { useEffect, useState } from "react";
import { Eye } from "lucide-react";
import useSWR from "swr";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SharedRegistrationFormDialog } from "@/components/attendees/shared-registration-form-dialog";
import { buildSharedAttendanceCsv, buildSharedAttendanceExportData, loadAllSharedAttendance, loadSharedAttendance, loadSharedSeating } from "@/lib/shared-attendance.mjs";

const pageSize = 50;

function fetchAttendance([token, page, search, checkIn, sort]) {
  return loadSharedAttendance(token, { page, search, checkIn, sort, perPage: pageSize });
}

function fetchSeating([token, tableNumber]) {
  return loadSharedSeating(token, tableNumber);
}

function ErrorPage({ unavailable }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fffaf7] p-6 text-[#25170f]">
      <Card className="max-w-lg space-y-3 p-7 text-center">
        <h1 className="text-2xl font-bold">{unavailable ? "Attendance link unavailable" : "Could not load attendance"}</h1>
        <p className="text-sm text-[#6f625b]">{unavailable ? "This link may have been revoked or is no longer valid. Ask the event organizer for a current link." : "Check your connection and reload this page."}</p>
      </Card>
    </main>
  );
}

function fileBaseName(title) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "event";
}

function downloadBlob(contents, type, name) {
  const file = new Blob([contents], { type });
  const downloadUrl = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
}

export function SharedAttendanceView({ token }) {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [checkIn, setCheckIn] = useState("all");
  const [sort, setSort] = useState("newest_registered");
  const [selectedRegistration, setSelectedRegistration] = useState(null);
  const [tableNumber, setTableNumber] = useState(1);
  const [exporting, setExporting] = useState("");
  const [exportError, setExportError] = useState("");

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const { data, error, isLoading, isValidating } = useSWR(
    token ? [token, page, search, checkIn, sort] : null,
    fetchAttendance,
    { keepPreviousData: true, shouldRetryOnError: (failure) => failure.status !== 404 },
  );
  const event = data?.event;
  const seatingEnabled = Boolean(event?.seating_enabled);
  const seatingKey = seatingEnabled ? [token, tableNumber] : null;
  const { data: seating, error: seatingError, isLoading: seatingLoading } = useSWR(seatingKey, fetchSeating, {
    shouldRetryOnError: (failure) => failure.status !== 404,
  });

  async function exportData(format) {
    if (exporting) return;
    setExporting(format);
    setExportError("");
    try {
      const allData = await loadAllSharedAttendance(token, { checkIn, sort });
      const exportWorkbook = buildSharedAttendanceExportData(allData.registrations, allData.event.seating_enabled);
      const name = fileBaseName(allData.event.title);

      if (format === "csv") {
        downloadBlob(buildSharedAttendanceCsv(exportWorkbook), "text/csv;charset=utf-8", `${name}-attendance.csv`);
      } else {
        const [{ createAttendeeWorkbookSheets }, { default: writeExcelFile }] = await Promise.all([
          import("@/lib/attendee-workbook.mjs"),
          import("write-excel-file/browser"),
        ]);
        await writeExcelFile(createAttendeeWorkbookSheets(exportWorkbook)).toFile(`${name}-attendance.xlsx`);
      }
    } catch {
      setExportError("The attendance export could not be generated. The link may have been revoked; reload and try again.");
    } finally {
      setExporting("");
    }
  }

  if (isLoading && !data) {
    return <main className="flex min-h-screen items-center justify-center bg-[#fffaf7] text-sm text-[#6f625b]">Loading attendance…</main>;
  }
  if (error?.status === 404 || (!data && error)) return <ErrorPage unavailable={error?.status === 404} />;
  if (!data) return <main className="flex min-h-screen items-center justify-center bg-[#fffaf7] text-sm text-[#6f625b]">Loading attendance…</main>;

  const unavailable = error?.status === 404;
  if (unavailable) return <ErrorPage unavailable />;

  const registrations = data.data;
  const meta = data.meta;
  const lastPage = Math.max(1, meta.last_page);

  return (
    <main className="min-h-screen bg-[#fffaf7] px-4 py-6 text-[#25170f] sm:px-8 sm:py-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-[0.08em] text-[#f6671e] uppercase">Shared attendance · View only</p>
            <h1 className="mt-1 wrap-anywhere text-3xl font-bold">{event.title}</h1>
            <p className="mt-1 text-sm text-[#6f625b]">{meta.total.toLocaleString()} registration{meta.total === 1 ? "" : "s"}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" disabled={Boolean(exporting)} onClick={() => exportData("excel")}>{exporting === "excel" ? "Preparing Excel…" : "Download Excel"}</Button>
            <Button type="button" variant="secondary" disabled={Boolean(exporting)} onClick={() => exportData("csv")}>{exporting === "csv" ? "Preparing CSV…" : "Download CSV"}</Button>
          </div>
        </header>

        {exportError && <p role="alert" className="rounded-xl bg-[#ffdad6] px-4 py-3 text-sm text-[#93000a]">{exportError}</p>}

        <Card className="overflow-hidden border border-[#ffdece]">
          <div className="flex flex-col gap-3 border-b border-[#f3e1d7] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-bold">Attendees</h2>
              <p className="text-xs text-[#6f625b]">Search by attendee name. Check-in and seating are read-only.</p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:max-w-3xl sm:flex-row">
              <label className="block w-full sm:flex-1">
                <span className="sr-only">Filter by check-in status</span>
                <select value={checkIn} onChange={(eventChange) => { setCheckIn(eventChange.target.value); setPage(1); }} className="h-10 w-full rounded-lg border border-[#ffdece] bg-white px-3 text-sm outline-none focus:border-[#f6671e] focus:ring-2 focus:ring-[#f6671e]/20">
                  <option value="all">All check-ins</option>
                  <option value="checked_in">Checked in</option>
                  <option value="not_checked_in">Not checked in</option>
                </select>
              </label>
              <label className="block w-full sm:flex-1">
                <span className="sr-only">Sort attendees</span>
                <select value={sort} onChange={(eventChange) => { setSort(eventChange.target.value); setPage(1); }} className="h-10 w-full rounded-lg border border-[#ffdece] bg-white px-3 text-sm outline-none focus:border-[#f6671e] focus:ring-2 focus:ring-[#f6671e]/20">
                  <option value="newest_registered">Newest registered</option>
                  <option value="oldest_registered">Oldest registered</option>
                  <option value="name_az">Name A-Z</option>
                  <option value="name_za">Name Z-A</option>
                </select>
              </label>
              <label className="relative block w-full sm:flex-[1.2]">
                <span className="sr-only">Search attendees by name</span>
                <input type="search" value={searchInput} onChange={(inputEvent) => setSearchInput(inputEvent.target.value)} placeholder="Search attendee name" className="h-10 w-full rounded-lg border border-[#ffdece] bg-white px-3 text-sm outline-none focus:border-[#f6671e] focus:ring-2 focus:ring-[#f6671e]/20" />
              </label>
            </div>
          </div>
          {registrations.length === 0 ? (
            <p className="p-10 text-center text-sm text-[#6f625b]">{search ? "No attendees match that name." : checkIn === "checked_in" ? "No checked-in attendees." : checkIn === "not_checked_in" ? "No attendees are waiting to check in." : "No attendees are registered yet."}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-[#fff4ee] text-xs text-[#6f625b] uppercase"><tr><th className="px-4 py-3">Attendee</th><th className="px-4 py-3">Registration status</th><th className="px-4 py-3">Check-in</th>{seatingEnabled && <><th className="px-4 py-3">Table</th><th className="px-4 py-3">Seat</th></>}<th className="px-4 py-3">Registration form</th></tr></thead>
                <tbody className="divide-y divide-[#f3e1d7]">
                  {registrations.map((registration, index) => (
                    <tr key={`${meta.current_page}-${index}-${registration.name}`}>
                      <td className="px-4 py-3 font-semibold">{registration.name}</td>
                      <td className="px-4 py-3 capitalize">{registration.status}</td>
                      <td className="px-4 py-3">{registration.checked_in ? "Checked in" : "Not checked in"}</td>
                      {seatingEnabled && <><td className="px-4 py-3">{registration.table_number ? `Table ${registration.table_number}` : "—"}</td><td className="px-4 py-3">{registration.seat_number ? `Seat ${registration.seat_number}` : "—"}</td></>}
                      <td className="px-4 py-3"><Button type="button" variant="secondary" size="sm" aria-label={`View registration form for ${registration.name}`} onClick={() => setSelectedRegistration(registration)}><Eye className="size-4" />View form</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex flex-col gap-3 border-t border-[#f3e1d7] px-4 py-3 text-sm text-[#6f625b] sm:flex-row sm:items-center sm:justify-between">
            <span>{meta.total ? `Page ${meta.current_page} of ${lastPage}` : "0 attendees"}{isValidating ? " · Updating…" : ""}</span>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" size="sm" disabled={page <= 1 || isValidating} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</Button>
              <Button type="button" variant="secondary" size="sm" disabled={page >= lastPage || isValidating} onClick={() => setPage((current) => Math.min(lastPage, current + 1))}>Next</Button>
            </div>
          </div>
        </Card>

        <SharedRegistrationFormDialog
          token={token}
          registration={selectedRegistration}
          open={Boolean(selectedRegistration)}
          onOpenChange={(open) => { if (!open) setSelectedRegistration(null); }}
        />

        {seatingEnabled && (
          <Card className="space-y-4 border border-[#ffdece] p-4 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div><h2 className="font-bold">Seating arrangement</h2><p className="mt-1 text-sm text-[#6f625b]">Occupied seats show the attendee and check-in status.</p></div>
              <label className="flex items-center gap-2 text-sm font-semibold">Table
                <select value={tableNumber} onChange={(eventChange) => setTableNumber(Number(eventChange.target.value))} className="h-10 rounded-lg border border-[#ffdece] bg-white px-3 outline-none focus:border-[#f6671e] focus:ring-2 focus:ring-[#f6671e]/20">
                  {Array.from({ length: event.table_count }, (_, index) => index + 1).map((table) => <option key={table} value={table}>Table {table}</option>)}
                </select>
              </label>
            </div>
            {seatingLoading ? <p role="status" className="text-sm text-[#6f625b]">Loading seating chart…</p> : seatingError ? <p role="alert" className="text-sm text-[#93000a]">The seating chart is unavailable. Reload the page to try again.</p> : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                {seating?.seats.map((seat) => (
                  <div key={seat.seat_number} className={`min-h-24 rounded-xl border p-3 ${seat.name ? "border-[#ffb895] bg-[#fff4ee]" : "border-[#eee4de] bg-white"}`}>
                    <p className="text-xs font-semibold text-[#6f625b]">Seat {seat.seat_number}</p>
                    <p className="mt-2 break-words text-sm font-semibold">{seat.name || "Available"}</p>
                    {seat.name && <p className="mt-1 text-xs text-[#6f625b]">{seat.checked_in ? "Checked in" : "Not checked in"}</p>}
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
        <p className="text-center text-xs text-[#8a766b]">This is a read-only attendance view.</p>
      </div>
    </main>
  );
}
