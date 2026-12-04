"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getLastSite, setLastSite, siteFromThemeParam } from "@/lib/siteContext";
import { isAdoptionRoute, isInvestorsPage, isSharedPage } from "@/lib/siteRoutes";

// The whole Avatar AI Adoption site (lib/siteRoutes) has no chatbot / help bubble / quiz prompt
// (those belong to Avatar Learning). Pages shared with Avatar Learning (/investors/*, legal pages)
// belong to whichever site the visitor came from (lib/siteContext), so they read the recorded site
// and never overwrite it. Old /investors?theme=dark|light links still say which site.

// These three widgets (chatbot, help bubble, career-quiz prompt) are global
// but not part of first paint — none of them are visible until the user has
// been on the page for a few seconds or scrolls. Loading them via
// next/dynamic keeps framer-motion/react-markdown/pretext out of every
// route's main chunk, and mounting them only once the browser is idle keeps
// their JS from competing with hydrating the actual page content.
const ChatbotAgent = dynamic(() => import("./ChatbotAgent"), { ssr: false });
const HelpWidget = dynamic(
  () => import("./HelpWidget").then((m) => m.HelpWidget),
  { ssr: false },
);
const CareerQuizPrompt = dynamic(
  () => import("@/components/quiz/CareerQuizPrompt").then((m) => m.CareerQuizPrompt),
  { ssr: false },
);

type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

export function DeferredWidgets() {
  const pathname = usePathname() ?? "";
  // Paths alone decide most routes on the first render (no flash on Adoption pages).
  const pathExcluded = isAdoptionRoute(pathname);
  // Shared pages (investors, legal) depend on the recorded site, read from window in an effect —
  // useSearchParams here would need a Suspense boundary in the root layout.
  const [contextExcluded, setContextExcluded] = useState<boolean | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (!isSharedPage(pathname)) {
      const adoption = isAdoptionRoute(pathname);
      setLastSite(adoption ? "adoption" : "learning");
      setContextExcluded(adoption);
      return;
    }
    const legacy = isInvestorsPage(pathname)
      ? siteFromThemeParam(new URLSearchParams(window.location.search).get("theme"))
      : null;
    setContextExcluded((legacy ?? getLastSite()) === "adoption");
  }, [pathname]);

  const isExcluded = pathExcluded || contextExcluded !== false;

  useEffect(() => {
    if (isExcluded) return;
    const idleWindow = window as IdleWindow;
    if (idleWindow.requestIdleCallback) {
      const id = idleWindow.requestIdleCallback(() => setMounted(true), {
        timeout: 2500,
      });
      return () => idleWindow.cancelIdleCallback?.(id);
    }
    const timer = setTimeout(() => setMounted(true), 2000);
    return () => clearTimeout(timer);
  }, [isExcluded]);

  if (isExcluded || !mounted) return null;

  return (
    <>
      <ChatbotAgent />
      <HelpWidget />
      <CareerQuizPrompt />
    </>
  );
}
