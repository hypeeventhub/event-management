const defaultBackendUrl = process.env.NEXT_PUBLIC_BACKEND_API || "http://localhost:8000";

function attendanceApiUrl(token, suffix = "") {
  return new URL(`/api/public/attendance/${encodeURIComponent(token)}${suffix}`, defaultBackendUrl).toString();
}

async function getPublicJson(url, fetchImpl = globalThis.fetch) {
  const response = await fetchImpl(url, {
    headers: { Accept: "application/json" },
    credentials: "omit",
    cache: "no-store",
  });
  if (response.ok) return response.json();

  const error = new Error("The shared attendance link is unavailable.");
  error.status = response.status;
  throw error;
}

export function loadSharedAttendance(token, { page = 1, search = "", checkIn = "all", sort = "newest_registered", perPage = 50, fetchImpl } = {}) {
  const query = new URLSearchParams({ page: String(page), per_page: String(perPage) });
  if (search.trim()) query.set("search", search.trim());
  if (checkIn) query.set("check_in", checkIn);
  if (sort) query.set("sort", sort);
  return getPublicJson(`${attendanceApiUrl(token)}?${query.toString()}`, fetchImpl);
}

export function loadSharedRegistrationForm(token, registrationKey, { fetchImpl } = {}) {
  const suffix = `/registrations/${encodeURIComponent(registrationKey)}/answers`;
  return getPublicJson(attendanceApiUrl(token, suffix), fetchImpl).then((response) => response.data);
}

export function loadSharedSeating(token, tableNumber, { fetchImpl } = {}) {
  const query = new URLSearchParams({ table_number: String(tableNumber) });
  return getPublicJson(`${attendanceApiUrl(token, "/seating")}?${query.toString()}`, fetchImpl)
    .then((response) => response.data);
}

export async function loadAllSharedAttendance(token, { checkIn = "all", sort = "newest_registered", fetchImpl } = {}) {
  const firstPage = await loadSharedAttendance(token, { page: 1, perPage: 100, checkIn, sort, fetchImpl });
  const registrations = [...firstPage.data];

  for (let page = 2; page <= firstPage.meta.last_page; page += 1) {
    const response = await loadSharedAttendance(token, { page, perPage: 100, checkIn, sort, fetchImpl });
    registrations.push(...response.data);
  }

  return { event: firstPage.event, registrations };
}

export function buildSharedAttendanceExportData(registrations, seatingEnabled) {
  const columns = [
    { header: "Name", key: "name" },
    { header: "Registration status", key: "status" },
    { header: "Check-in", key: "check_in" },
    ...(seatingEnabled ? [
      { header: "Table number", key: "table_number" },
      { header: "Seat number", key: "seat_number" },
    ] : []),
  ];
  const rows = registrations.map((registration) => ({
    name: registration.name,
    status: registration.status,
    check_in: registration.checked_in ? "Checked in" : "Not checked in",
    ...(seatingEnabled ? {
      table_number: registration.table_number ?? "",
      seat_number: registration.seat_number ?? "",
    } : {}),
  }));

  return { columns, sheets: [{ name: "All Registrants", rows }] };
}

function csvValue(value) {
  const stringValue = value === null || value === undefined ? "" : String(value);
  const safeValue = /^[=+\-@]/.test(stringValue) ? `'${stringValue}` : stringValue;
  return /[",\r\n]/.test(safeValue) ? `"${safeValue.replaceAll('"', '""')}"` : safeValue;
}

export function buildSharedAttendanceCsv(exportData) {
  const sheet = exportData.sheets[0];
  const header = exportData.columns.map((column) => csvValue(column.header)).join(",");
  const rows = sheet.rows.map((row) => exportData.columns.map((column) => csvValue(row[column.key])).join(","));
  return [header, ...rows].join("\r\n");
}
