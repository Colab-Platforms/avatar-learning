import Link from "next/link";
import { BASE } from "@/components/business-admin/nav";
import { PageHeader, Panel } from "@/components/business-admin/ui";

export default function LeadsPage() {
  return (
    <>
      <PageHeader title="Leads" />
      <Panel>
        <Link href={`${BASE}/leads/booked-demo`} className="text-sm font-medium text-brand-400 hover:underline">
          Booked Demo Leads
        </Link>
        <p className="mt-1 text-sm text-white/55">View contact details and requested products from the Book a Demo form.</p>
      </Panel>
    </>
  );
}
