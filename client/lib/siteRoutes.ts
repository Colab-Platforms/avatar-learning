// Which routes belong to which site (pure path checks, no React; safe to import anywhere, including tests).
// AI Adoption owns the routes below; everything else is Avatar Learning, except the shared pages
// (/investors/*, the legal pages), which belong to whichever site the visitor came from (lib/siteContext).

// "/" is the AI Adoption Ecosystem page; "/ai-adaption-ecosystem" now just redirects there.
const ADOPTION_PATHS = ["/", "/about", "/services", "/blogs", "/insights", "/thank-you", "/faq", "/book-demo", "/adoption"];
// /admin-adaption is the internal Business Admin.
const ADOPTION_PREFIXES = ["/ai-adaption-ecosystem", "/admin-adaption", "/adoption/", "/blogs/", "/insights/"];

const SHARED_INVESTORS_PREFIX = "/investors";
const SHARED_LEGAL_PATHS = ["/privacy-policy", "/terms-and-conditions"];

export function isAdoptionRoute(pathname: string): boolean {
  return ADOPTION_PATHS.includes(pathname) || ADOPTION_PREFIXES.some((p) => pathname.startsWith(p));
}

export function isInvestorsPage(pathname: string): boolean {
  return pathname.startsWith(SHARED_INVESTORS_PREFIX);
}

/** Pages shared by both sites: styled (and attributed) as the site the visitor came from. */
export function isSharedPage(pathname: string): boolean {
  return SHARED_LEGAL_PATHS.includes(pathname) || isInvestorsPage(pathname);
}
