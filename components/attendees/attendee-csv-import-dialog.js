"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import api from "@/lib/api";
import { parseAttendeeCsv } from "@/lib/attendee-csv-import.mjs";

const maxRows = 2500;
const selectClassName = "h-10 w-full rounded-xl bg-[#fff4ee] px-3 text-sm focus-visible:ring-2 focus-visible:ring-[#f6671e]/25";
const answerLabelClassName = "text-sm font-semibold text-[#25170f]";

function SharedAnswer({ field, answer, onChange }) {
  const id = `csv-answer-${field.id}`;
  const label = <>{field.label}{field.is_required && <span aria-label="required" className="ml-1 text-[#c3382f]">*</span>}</>;
  const description = field.description && <p className="text-xs text-[#6f625b]">{field.description}</p>;
  const options = field.options ?? [];

  if (field.type === "multiple" || field.type === "checkboxes") {
    const isCheckbox = field.type === "checkboxes";
    const selected = Array.isArray(answer) ? answer : [];

    return (
      <fieldset className="min-w-0 space-y-2 rounded-xl border border-[#ffdece] p-3">
        <legend className={answerLabelClassName}>{label}</legend>
        {description}
        {options.length === 0 && <p className="text-sm text-[#6f625b]">This question has no options.</p>}
        {!isCheckbox && !field.is_required && (
          <label className="flex items-start gap-2 text-sm">
            <input type="radio" name={id} checked={!answer} onChange={() => onChange(null)} className="mt-0.5 size-4 shrink-0 accent-[#f6671e]" />
            No selection
          </label>
        )}
        {options.map((option) => (
          <label key={option.id} className="flex items-start gap-2 text-sm">
            <input
              type={isCheckbox ? "checkbox" : "radio"}
              name={id}
              value={option.value}
              checked={isCheckbox ? selected.includes(option.value) : answer === option.value}
              required={field.is_required && !isCheckbox}
              onChange={(event) => {
                if (!isCheckbox) {
                  onChange(option.value);
                } else if (event.target.checked) {
                  onChange([...selected, option.value]);
                } else {
                  onChange(selected.filter((value) => value !== option.value));
                }
              }}
              className="mt-0.5 size-4 shrink-0 accent-[#f6671e]"
            />
            {option.label}
          </label>
        ))}
      </fieldset>
    );
  }

  const control = {
    id,
    value: answer ?? "",
    required: field.is_required,
    onChange: (event) => onChange(event.target.value || null),
  };

  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={id} className={answerLabelClassName}>{label}</label>
      {description}
      {field.type === "paragraph" ? (
        <textarea {...control} maxLength={5000} className="min-h-24 w-full resize-y rounded-xl bg-[#fff4ee] px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-[#f6671e]/25" />
      ) : field.type === "dropdown" ? (
        <select {...control} className={selectClassName}>
          <option value="">Select an option</option>
          {options.map((option) => <option key={option.id} value={option.value}>{option.label}</option>)}
        </select>
      ) : (
        <Input {...control} type={field.type === "date" ? "date" : "text"} maxLength={field.type === "short" ? 1000 : undefined} />
      )}
    </div>
  );
}

function RowIssues({ errors }) {
  if (!errors.length) return null;

  return (
    <details className="rounded-xl border border-[#ffdece] bg-white p-3">
      <summary className="cursor-pointer text-sm font-semibold">
        View {errors.length} row {errors.length === 1 ? "issue" : "issues"}
      </summary>
      <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto text-sm text-[#6f625b]">
        {[...errors].sort((a, b) => a.row_number - b.row_number).map(({ row_number, message }) => (
          <li key={row_number}><span className="font-semibold">Row {row_number}.</span> {message}</li>
        ))}
      </ul>
    </details>
  );
}

function validationMessage(error, fallback) {
  if (error.response?.status !== 422) return fallback;

  return Object.values(error.response?.data?.errors ?? {})
    .flat()
    .find((message) => typeof message === "string") || fallback;
}

export default function AttendeeCsvImportDialog({ eventSlug, fields, onOpenChange, onImported }) {
  const customFields = fields.filter((field) => field.system_key === null);
  const [parsed, setParsed] = useState(null);
  const [answers, setAnswers] = useState({});
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const total = parsed ? parsed.rows.length + parsed.errors.length : 0;
  const fileError = total > maxRows
    ? `Choose a CSV with at most ${maxRows.toLocaleString()} attendee rows.`
    : parsed && !parsed.rows.length
      ? "No attendee rows could be read. Check the CSV format and choose a file again."
      : "";
  const importableCount = preview?.data.importable_rows.length ?? 0;

  async function readFile(event) {
    const file = event.target.files[0];
    setParsed(null);
    setPreview(null);
    setError("");
    if (!file) return;

    setBusy("reading");
    try {
      setParsed(parseAttendeeCsv(await file.text()));
    } catch {
      setError("The CSV could not be read. Choose the file again.");
    } finally {
      setBusy("");
    }
  }

  async function previewRows(event) {
    event.preventDefault();
    if (!parsed?.rows.length || total > maxRows || busy) return;

    const requiredCheckbox = customFields.find((field) => field.type === "checkboxes" && field.is_required && !answers[field.id]?.length);
    if (requiredCheckbox) {
      setError(`Choose at least one option for "${requiredCheckbox.label}".`);
      return;
    }

    const payload = {
      rows: parsed.rows,
      shared_answers: customFields.map((field) => ({
        form_field_id: field.id,
        answer: answers[field.id] ?? (field.type === "checkboxes" ? [] : null),
      })),
    };

    setPreview(null);
    setError("");
    setBusy("previewing");
    try {
      const { data } = await api.post(`/api/events/${eventSlug}/registrations/import/preview`, payload);
      setPreview({ data: data.data, payload });
    } catch (requestError) {
      setError(validationMessage(requestError, "The preview could not be loaded. Try again."));
    } finally {
      setBusy("");
    }
  }

  async function importRows() {
    if (!importableCount || busy) return;

    const importableRows = new Set(preview.data.importable_rows);
    setError("");
    setBusy("importing");
    try {
      const { data } = await api.post(`/api/events/${eventSlug}/registrations/import`, {
        ...preview.payload,
        rows: preview.payload.rows.filter((row) => importableRows.has(row.row_number)),
      });
      setResult({
        ...data.data,
        skipped: total - data.data.created,
        errors: [...parsed.errors, ...preview.data.errors, ...data.data.errors],
      });
      setParsed(null);
      setAnswers({});
      setPreview(null);
    } catch (requestError) {
      setError(validationMessage(requestError, "The import result could not be confirmed. Preview the CSV again before retrying."));
      setPreview(null);
      return;
    } finally {
      setBusy("");
    }

    onImported?.();
  }

  function changeAnswer(fieldId, answer) {
    setAnswers((values) => ({ ...values, [fieldId]: answer }));
    setPreview(null);
    setError("");
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!busy) onOpenChange(open); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-2xl p-5 sm:p-6" showCloseButton={!busy}>
        <DialogHeader className="pr-10">
          <DialogTitle>Upload attendees from CSV</DialogTitle>
          <DialogDescription>Import attendees into this event and send their registration confirmations.</DialogDescription>
        </DialogHeader>
        {result ? (
          <>
            <div role="status" className="space-y-1 rounded-xl bg-[#fff4ee] p-4 text-sm text-[#25170f]">
              <p className="font-semibold">{result.created} imported · {result.skipped} skipped</p>
              <p>{result.emails.disabled ? "Confirmation emails are disabled in this environment." : `${result.emails.queued} confirmation emails queued.`}</p>
              {result.emails.failed > 0 && <p className="text-[#93000a]">{result.emails.failed} confirmation emails could not be queued.</p>}
            </div>
            <RowIssues errors={result.errors} />
            <DialogFooter><Button type="button" onClick={() => onOpenChange(false)}>Done</Button></DialogFooter>
          </>
        ) : (
          <form onSubmit={previewRows} className="min-w-0 space-y-5 text-[#25170f]" aria-busy={Boolean(busy)}>
            <fieldset disabled={Boolean(busy)} className="min-w-0 space-y-5">
              <div className="space-y-2">
                <label htmlFor="attendee-csv-file" className={answerLabelClassName}>CSV file</label>
                <Input id="attendee-csv-file" type="file" accept=".csv,text/csv" onChange={readFile} className="file:mr-2 file:font-semibold" aria-describedby="attendee-csv-hint" />
                <p id="attendee-csv-hint" className="text-xs text-[#6f625b]">Use the fullname and email columns. Put each name in double quotes, for example &quot;Doe, John Daniel&quot;.</p>
              </div>

              {customFields.length > 0 && (
                <section className="space-y-4 border-t border-[#ffdece] pt-4">
                  <div>
                    <h3 className="text-sm font-semibold">Shared form answers</h3>
                    <p className="text-xs text-[#6f625b]">These answers apply to everyone imported from this file.</p>
                  </div>
                  {customFields.map((field) => (
                    <SharedAnswer key={field.id} field={field} answer={answers[field.id]} onChange={(value) => changeAnswer(field.id, value)} />
                  ))}
                </section>
              )}
            </fieldset>

            {(fileError || error) && <p role="alert" className="rounded-xl bg-[#ffdad6] p-3 text-sm text-[#93000a]">{fileError || error}</p>}
            {parsed && (
              <div className="space-y-2 rounded-xl bg-[#fff4ee] p-4 text-sm">
                <p role="status" className="font-semibold">
                  {preview ? `${importableCount} ready to import · ${total - importableCount} to skip` : `${parsed.rows.length} rows parsed · ${parsed.errors.length} with CSV issues`}
                </p>
                <RowIssues errors={[...parsed.errors, ...(preview?.data.errors ?? [])]} />
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="secondary" disabled={Boolean(busy)} onClick={() => onOpenChange(false)}>Cancel</Button>
              {!preview && (
                <Button type="submit" disabled={Boolean(busy) || !parsed?.rows.length || total > maxRows}>
                  {busy === "reading" ? "Reading CSV…" : busy === "previewing" ? "Checking rows…" : "Preview import"}
                </Button>
              )}
              {preview && (
                <Button type="button" disabled={Boolean(busy) || importableCount === 0} onClick={importRows}>
                  {busy === "importing" ? "Importing…" : `Import ${importableCount} ${importableCount === 1 ? "attendee" : "attendees"}`}
                </Button>
              )}
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
