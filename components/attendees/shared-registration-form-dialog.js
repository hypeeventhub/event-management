"use client";

import useSWR from "swr";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { loadSharedRegistrationForm } from "@/lib/shared-attendance.mjs";

function fetchRegistrationForm([token, registrationKey]) {
  return loadSharedRegistrationForm(token, registrationKey);
}

function formatAnswer(answer, options = []) {
  const optionLabels = new Map(options.map((option) => [String(option.value), option.label]));
  const formatValue = (value) => {
    if (value === null || value === undefined || value === "") return "";
    if (Array.isArray(value)) return value.map(formatValue).filter(Boolean).join(", ");
    if (typeof value === "object") {
      if ("label" in value) return String(value.label ?? "");
      if ("value" in value) return formatValue(value.value);
      return JSON.stringify(value);
    }

    const stringValue = String(value);
    return optionLabels.get(stringValue) ?? stringValue;
  };

  return formatValue(answer) || "No answer provided";
}

export function SharedRegistrationFormDialog({ token, registration, open, onOpenChange }) {
  const registrationKey = registration?.form_key;
  const { data, error, isLoading } = useSWR(
    open && token && registrationKey ? [token, registrationKey] : null,
    fetchRegistrationForm,
    { shouldRetryOnError: (failure) => failure.status !== 404 },
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0">
        <div className="space-y-5 p-5 sm:p-7">
          <DialogHeader>
            <DialogTitle>Registration form</DialogTitle>
            <DialogDescription>
              Read-only submitted answers for {data?.name || registration?.name || "this attendee"}.
            </DialogDescription>
          </DialogHeader>

          {isLoading && <p role="status" className="text-sm text-[#6f625b]">Loading submitted answers…</p>}
          {error && <p role="alert" className="rounded-lg bg-[#ffdad6] px-3 py-2 text-sm text-[#93000a]">{error.status === 404 ? "This registration form is no longer available." : "The registration form could not be loaded. Try again."}</p>}
          {data && data.answers.length === 0 && <p className="rounded-lg bg-[#fff4ee] px-4 py-5 text-center text-sm text-[#6f625b]">No custom form answers were submitted.</p>}

          {data?.answers?.length > 0 && (
            <dl className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
              {data.answers.map((item, index) => (
                <div key={`${item.label}-${index}`} className="rounded-xl border border-[#ffdece] bg-[#fffaf7] p-4">
                  <dt className="font-semibold">{item.label}{item.required ? <span className="ml-1 text-[#f6671e]" aria-label="required">*</span> : null}</dt>
                  {item.description && <p className="mt-1 text-xs text-[#6f625b]">{item.description}</p>}
                  <dd className="mt-3 whitespace-pre-wrap break-words text-sm">{formatAnswer(item.answer, item.options)}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
