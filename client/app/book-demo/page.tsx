"use client";

import { useEffect, useState } from "react";
import { DemoRequestForm } from "@/components/ai-ecosystem/DemoRequestForm";
import { useAdoptionSession } from "@/lib/adoptionSession";
import { BackLink } from "@/app/adoption/_components/form";

/**
 * Book a Demo for AI Adoption, as its own page (used from the account
 * dashboard). Same form as the homepage; signed-in customers get their name
 * and email filled in. ?tools=CRM,HRMS pre-ticks tools.
 */
export default function AdoptionBookDemoPage() {
  const { status, user } = useAdoptionSession();
  const [tools, setTools] = useState<string[] | null>(null);

  useEffect(() => {
    setTools((new URLSearchParams(window.location.search).get("tools") ?? "").split(",").filter(Boolean));
  }, []);

  const ready = status !== "loading" && tools !== null;

  return (
    // Compact single-page layout: the whole form (every field, the message and Send) fits one desktop screen.
    <div style={{ width: "100%", maxWidth: 760, borderRadius: 24, padding: 1, background: "linear-gradient(180deg,rgba(143,233,242,.4),rgba(255,255,255,.06) 50%)" }}>
      <div style={{ borderRadius: 23, background: "#0b0d12", padding: "clamp(20px,3vw,28px) clamp(20px,3.5vw,36px)", display: "flex", flexDirection: "column", gap: 18 }}>
        {user && <BackLink href="/adoption/account">Back to my account</BackLink>}
        <div>
          <h1 style={{ margin: 0, fontSize: "clamp(24px,3.2vw,30px)", lineHeight: 1.1, letterSpacing: "-0.03em", fontWeight: 600, background: "linear-gradient(180deg,#fff 40%,#8e98a4)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
            Book a Demo
          </h1>
          <p style={{ margin: "6px 0 0", fontSize: 14, lineHeight: 1.45, color: "#a3abb5" }}>
            Tell us about your business and the tools you&apos;d like to see. We reply within 1 business day.
          </p>
        </div>
        {ready ? (
          // Remount once the session is known so the signed-in name/email are filled in.
          <DemoRequestForm compact key={user?.id ?? "guest"} prefill={user ? { name: user.fullName, email: user.email, company: user.companyName ?? undefined } : undefined} initialTools={tools} />
        ) : (
          <p style={{ margin: 0, color: "#a3abb5" }} aria-live="polite">Loading…</p>
        )}
      </div>
    </div>
  );
}
