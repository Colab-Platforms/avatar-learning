"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { requestedProductNames } from "@/lib/adoptionProductNames";
import type { BookedDemoLead } from "@/lib/bookedDemoLeadsApi";

const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });

function Detail({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="mb-1 text-xs font-medium text-white/55">{label}</dt>
      <dd className="whitespace-pre-wrap [overflow-wrap:anywhere] text-sm text-white/90">{children || "—"}</dd>
    </div>
  );
}

export function BookedDemoLeadDetails({ lead, onClose }: { lead: BookedDemoLead; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current?.close();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-ink-900 text-white shadow-2xl backdrop:bg-black/65 sm:w-[calc(100%-2rem)]"
    >
      <header className="sticky top-0 flex items-center justify-between gap-4 border-b border-white/10 bg-ink-900 px-4 py-3.5 sm:px-5 sm:py-4">
        <h2 id={titleId} className="min-w-0 [overflow-wrap:anywhere] text-lg font-semibold">{lead.name}</h2>
        <button type="button" aria-label="Close lead details" className="shrink-0 rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white" onClick={() => dialog.current?.close()}>
          <X size={18} />
        </button>
      </header>
      <dl className="grid gap-x-6 gap-y-4 p-4 sm:grid-cols-2 sm:gap-y-5 sm:p-5">
        <Detail label="Demo request ID" wide><span className="font-mono">{lead.id}</span></Detail>
        <Detail label="Work email">{lead.email}</Detail>
        <Detail label="Phone">{lead.phone}</Detail>
        <Detail label="Company">{lead.company}</Detail>
        <Detail label="Role">{lead.role}</Detail>
        <Detail label="Company size">{lead.companySize}</Detail>
        <Detail label="Submitted">{dateTime.format(new Date(lead.createdAt))}</Detail>
        <Detail label="Requested products" wide>{requestedProductNames(lead.tools)}</Detail>
        {lead.customRequirement && <Detail label="Custom tool requirements" wide>{lead.customRequirement}</Detail>}
        <Detail label="How can we help?" wide>{lead.message}</Detail>
        <Detail label="Demo status"><span className="capitalize">{lead.status.toLowerCase().replaceAll("_", " ")}</span></Detail>
        {lead.scheduledAt && <Detail label="Scheduled demo">{dateTime.format(new Date(lead.scheduledAt))}</Detail>}
      </dl>
    </dialog>
  );
}
