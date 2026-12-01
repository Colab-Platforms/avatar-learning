import type { Metadata } from "next";

// SEO metadata only (the page is a client component). Sign-in required, so it is kept out of
// search: noindex here and in next.config.ts headers, and not listed in the sitemap.
export const metadata: Metadata = {
  title: "Direct2Hire Assessment & Career Counselling | Avatar Learning",
  description:
    "Take the Direct2Hire assessment and book career counselling with Avatar Learning to find the right AI career path for you.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
