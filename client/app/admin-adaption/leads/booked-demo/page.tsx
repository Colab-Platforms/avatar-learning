"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Target } from "lucide-react";
import { EmptyState, ErrorNote, formatWhen, PageHeader, Panel } from "@/components/business-admin/ui";
import { BookedDemoLeadDetails } from "@/components/business-admin/leads/BookedDemoLeadDetails";
import { Pager } from "@/components/business-admin/monitoring/parts";
import { requestedProductList } from "@/lib/adoptionProductNames";
import { fetchBookedDemoLeads } from "@/lib/bookedDemoLeadsApi";
import { describeApiError } from "@/lib/businessAdminApi";

function ProductTags({ tools }: { tools: string[] }) {
  const products = requestedProductList(tools);
  if (!products.length) return <span className="text-white/45">—</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {products.map((product) => (
        <span key={product} className="rounded-md bg-white/6 px-2 py-0.5 text-xs font-medium text-white/85">
          {product}
        </span>
      ))}
    </span>
  );
}

function BookedDemoLeadsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rawPage = searchParams.get("page");
  const parsedPage = Number(rawPage);
  const page = Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const leads = useQuery({
    queryKey: ["business-admin", "booked-demo-leads", page],
    queryFn: ({ signal }) => fetchBookedDemoLeads(page, signal),
  });
  const pageHref = useCallback((nextPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextPage === 1) params.delete("page");
    else params.set("page", String(nextPage));
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  }, [pathname, searchParams]);

  const resolvedPage = leads.data?.currentPage;
  useEffect(() => {
    if (!leads.isSuccess || leads.isFetching || resolvedPage === undefined) return;
    const canonicalPage = resolvedPage === 1 ? null : String(resolvedPage);
    if (rawPage !== canonicalPage) router.replace(pageHref(resolvedPage), { scroll: false });
  }, [leads.isFetching, leads.isSuccess, pageHref, rawPage, resolvedPage, router]);

  const items = leads.data?.data ?? [];
  const selectedLead = items.find((lead) => lead.id === selectedId);

  return (
    <>
      <PageHeader title="Booked Demo Leads" description="Requests submitted through the Book a Demo form." />

      {(leads.isPending || leads.isError || (leads.isSuccess && !items.length)) && (
        <Panel>
          {leads.isPending && <p role="status" className="text-sm text-white/55">Loading demo requests…</p>}
          {leads.isError && <ErrorNote message={describeApiError(leads.error)} onRetry={() => void leads.refetch()} />}
          {leads.isSuccess && !items.length && <EmptyState icon={Target} title="No demo requests yet" description="New submissions will appear here." compact />}
        </Panel>
      )}

      {items.length > 0 && (
        <>
          {/* Wide screens: table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-white/6 bg-ink-900 md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-white/55">
                <tr>
                  {["Lead", "Company", "Requested products", "Submitted"].map((heading) => (
                    <th key={heading} scope="col" className="px-4 py-3 font-semibold">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((lead) => (
                  <tr key={lead.id} className="cursor-pointer align-top hover:bg-white/5 focus-within:bg-white/5" onClick={() => setSelectedId(lead.id)}>
                    <td className="px-4 py-3.5">
                      <button type="button" aria-haspopup="dialog" aria-label={`View details for ${lead.name}`} className="inline-flex items-center gap-1 text-left font-medium text-brand-400 hover:underline">
                        {lead.name}
                        <ChevronRight size={14} aria-hidden="true" className="shrink-0" />
                      </button>
                      <p className="mt-0.5 text-xs text-white/60 [overflow-wrap:anywhere]">{lead.email}</p>
                    </td>
                    <td className="px-4 py-3.5 text-white/85">{lead.company || "—"}</td>
                    <td className="px-4 py-3.5 text-white/85"><ProductTags tools={lead.tools} /></td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-white/60">{formatWhen(lead.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phones: cards */}
          <ul className="space-y-3 md:hidden" aria-label="Booked demo leads">
            {items.map((lead) => (
              <li key={lead.id}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-label={`View details for ${lead.name}`}
                  onClick={() => setSelectedId(lead.id)}
                  className="w-full rounded-2xl border border-white/6 bg-ink-900 p-4 text-left transition-colors hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex min-w-0 items-center gap-1 font-medium text-brand-400">
                      <span className="[overflow-wrap:anywhere]">{lead.name}</span>
                      <ChevronRight size={14} aria-hidden="true" className="shrink-0" />
                    </span>
                    <span className="shrink-0 pt-0.5 text-xs text-white/55">{formatWhen(lead.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-sm text-white/70 [overflow-wrap:anywhere]">{lead.email}</p>
                  <div className="mt-3 space-y-2 border-t border-white/6 pt-3 text-xs">
                    {lead.company && (
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="shrink-0 text-white/45">Company</span>
                        <span className="min-w-0 text-right font-medium text-white/85 [overflow-wrap:anywhere]">{lead.company}</span>
                      </div>
                    )}
                    <div className="flex flex-col gap-1.5">
                      <span className="text-white/45">Requested products</span>
                      <ProductTags tools={lead.tools} />
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>

          {leads.data && (
            <Pager
              page={leads.data.currentPage}
              total={leads.data.totalRecords}
              pageSize={leads.data.pageSize}
              onPage={(nextPage) => {
                setSelectedId(null);
                router.push(pageHref(nextPage));
              }}
            />
          )}
        </>
      )}

      {selectedLead && <BookedDemoLeadDetails lead={selectedLead} onClose={() => setSelectedId(null)} />}
    </>
  );
}

export default function BookedDemoLeadsPage() {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-white/55">Loading demo requests…</p>}>
      <BookedDemoLeadsContent />
    </Suspense>
  );
}
