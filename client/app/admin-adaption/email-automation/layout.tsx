import type { ReactNode } from "react";
import { PageHeader } from "@/components/business-admin/ui";

export default function EmailAutomationLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PageHeader title="Email Automation" description="Create email templates, set up automations and scheduled emails, and see every message sent through Resend." />
      <div className="[&_#email-automation-heading]:sr-only [&>section]:mt-0">
        {children}
      </div>
    </>
  );
}
