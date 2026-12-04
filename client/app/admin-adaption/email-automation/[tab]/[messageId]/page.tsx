import { notFound } from "next/navigation";
import { EmailAutomation } from "@/components/business-admin/email/EmailAutomation";
import { EmailMessageDetail } from "@/components/business-admin/email/EmailMessageDetail";

export default async function EmailMessagePage({ params }: { params: Promise<{ tab: string; messageId: string }> }) {
  const { tab, messageId } = await params;
  if (tab !== "activity" || !/^[A-Za-z0-9_-]{8,64}$/.test(messageId)) notFound();

  return (
    <EmailAutomation tab="activity">
      <EmailMessageDetail id={messageId} />
    </EmailAutomation>
  );
}
