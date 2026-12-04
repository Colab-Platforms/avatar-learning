"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { ErrorNote, Panel } from "@/components/business-admin/ui";
import { describeApiError, fetchEmailMessage } from "@/lib/businessAdminApi";
import { btnGhost, MessageStatus, reasonText, TRIGGER_LABEL, TZ, whenLocal } from "./shared";
import { EMAIL_ACTIVITY_PATH } from "./tabs";

const PREVIEW_POLICY = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">`;

export function EmailMessageDetail({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ["email", "message", id],
    queryFn: ({ signal }) => fetchEmailMessage(id, signal),
    retry: false,
  });
  const message = query.data;

  return (
    <div className="grid gap-4">
      <div>
        <Link href={EMAIL_ACTIVITY_PATH} className={btnGhost}><ArrowLeft size={16} /> Back to email activity</Link>
      </div>
      {query.isPending && <p role="status" className="text-sm text-white/60">Loading email…</p>}
      {query.isError && <ErrorNote message={describeApiError(query.error)} onRetry={() => void query.refetch()} />}
      {message && (
        <>
          <Panel>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4 pt-2">
              <h2 className="min-w-0 break-words text-xl font-semibold text-white [overflow-wrap:anywhere]">{message.subject || "(No subject)"}</h2>
              <MessageStatus status={message.status} />
            </div>
            <dl className="grid gap-x-8 gap-y-3 break-words text-sm text-white/85 sm:grid-cols-2 lg:grid-cols-3 [&_dt]:mb-1 [&_dt]:text-xs [&_dt]:text-white/55">
              <div><dt>Recipient</dt><dd>{message.toEmail}</dd></div>
              {message.content?.from && <div><dt>Sender</dt><dd>{message.content.from}</dd></div>}
              <div><dt>Source</dt><dd>{message.isTest ? "Test email" : TRIGGER_LABEL[message.trigger]}</dd></div>
              {message.template && <div><dt>Template</dt><dd>{message.template.name}</dd></div>}
              {message.automation && <div><dt>Automation</dt><dd>{message.automation.name}</dd></div>}
              <div><dt>Type</dt><dd>{message.templateType === "PROMOTIONAL" ? "Promotional" : "Account / service"}</dd></div>
              <div><dt>Recorded</dt><dd>{whenLocal(message.createdAt)}</dd></div>
              <div><dt>Scheduled for</dt><dd>{whenLocal(message.scheduledFor)}</dd></div>
              <div><dt>Sent</dt><dd>{whenLocal(message.sentAt)}</dd></div>
              <div><dt>Delivered</dt><dd>{whenLocal(message.deliveredAt)}</dd></div>
              <div><dt>Send attempts</dt><dd>{message.attempts}</dd></div>
              {message.resendId && <div><dt>Resend message ID</dt><dd className="font-mono text-xs">{message.resendId}</dd></div>}
              {message.failureReason && <div className="sm:col-span-2"><dt>Status details</dt><dd>{reasonText(message.failureReason)}</dd></div>}
            </dl>
            <p className="mt-4 text-xs text-white/45">Times shown in {TZ}.</p>
          </Panel>
          <Panel title="Message body">
            {message.content?.html ? (
              <iframe title="Email message body" sandbox="" referrerPolicy="no-referrer" srcDoc={PREVIEW_POLICY + message.content.html} className="h-[28rem] w-full rounded-lg border border-white/10 bg-white" />
            ) : message.content?.text ? (
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-white/85">{message.content.text}</p>
            ) : (
              <p className="text-sm text-white/60">The message body is unavailable.</p>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
