import { notFound, redirect } from "next/navigation";
import { EmailAutomation } from "@/components/business-admin/email/EmailAutomation";
import { EMAIL_TABS } from "@/components/business-admin/email/tabs";

export default async function EmailAutomationTabPage({ params }: { params: Promise<{ tab: string }> }) {
  const { tab } = await params;
  const selected = EMAIL_TABS.find(({ id }) => id === tab);

  if (!selected) notFound();
  if (selected.id === "overview") redirect(selected.href);

  return <EmailAutomation tab={selected.id} />;
}
