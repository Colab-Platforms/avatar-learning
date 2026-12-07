"use client";

import { useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { ChevronRight, Target } from "lucide-react";
import { EmptyState, ErrorNote, formatWhen, PageHeader, Panel } from "@/components/business-admin/ui";
import { BookedDemoLeadDetails } from "@/components/business-admin/leads/BookedDemoLeadDetails";
import { requestedProductNames } from "@/lib/adoptionProductNames";
import { fetchBookedDemoLeads } from "@/lib/bookedDemoLeadsApi";
import { describeApiError } from "@/lib/businessAdminApi";

export default function BookedDemoLeadsPage() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const leads = useInfiniteQuery({
    queryKey: ["business-admin", "booked-demo-leads"],
    queryFn: ({ pageParam }) => fetchBookedDemoLeads(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const items = leads.data?.pages.flatMap((page) => page.items) ?? [];
  const selectedLead = items.find((lead) => lead.id === selectedId);

  return (
    <>
      <PageHeader title="Booked Demo Leads" description="Requests submitted through the Book a Demo form." />
      <Panel>
        {leads.isPending && <p role="status" className="text-sm text-white/55">Loading demo requests…</p>}
        {leads.isError && <ErrorNote message={describeApiError(leads.error)} onRetry={() => void leads.refetch()} />}
        {leads.isSuccess && !items.length && <EmptyState icon={Target} title="No demo requests yet" description="New submissions will appear here." compact />}
        {items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead className="border-b border-white/10 text-white/60">
                <tr>{["Lead", "Company", "Requested products", "Submitted"].map((heading) => (
                  <th key={heading} scope="col" className="p-3 font-medium">{heading}</th>
                ))}</tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((lead) => (
                  <tr key={lead.id} className="cursor-pointer align-top hover:bg-white/5 focus-within:bg-white/5" onClick={() => setSelectedId(lead.id)}>
                    <td className="p-3">
                      <button type="button" aria-haspopup="dialog" aria-label={`View details for ${lead.name}`} className="inline-flex items-center gap-1 text-left font-medium text-brand-400 hover:underline">
                        {lead.name}
                        <ChevronRight size={14} aria-hidden="true" className="shrink-0" />
                      </button>
                      <p className="break-all text-white/60">{lead.email}</p>
                    </td>
                    <td className="p-3">{lead.company || "—"}</td>
                    <td className="p-3">{requestedProductNames(lead.tools)}</td>
                    <td className="p-3 text-white/60">{formatWhen(lead.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {leads.hasNextPage && (
          <button type="button" className="mt-4 text-sm text-brand-400 hover:underline disabled:opacity-50" disabled={leads.isFetching} onClick={() => void leads.fetchNextPage()}>
            {leads.isFetchingNextPage ? "Loading…" : "Load more"}
          </button>
        )}
      </Panel>
      {selectedLead && <BookedDemoLeadDetails lead={selectedLead} onClose={() => setSelectedId(null)} />}
    </>
  );
}
