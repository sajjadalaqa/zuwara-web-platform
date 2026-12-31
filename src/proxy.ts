import { blogId, blogPath, blogSlug, legacyBlogSlug } from "./lib/blog-slugs";
import { d4hV2, D4hV2Error } from "./lib/api/d4h/v2";
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const handleLocaleRouting = createMiddleware(routing);

// Public content must resolve identically with or without cookies. Keep the existing
// preference-based routing for auth, dashboard and transactional workflows.
const publicRouting = createMiddleware({ ...routing, localeDetection: false });
const englishHome = createMiddleware({ ...routing, localePrefix: "always", localeDetection: false });
const publicContent = /^\/(?:about|account-deletion|blog|categories|contact|data-deletion|download|faq|help|home-services|how-it-works|insights|privacy-policy|services|specialties|terms|healthcare|provider|therapy)(?:\/|$)/i;

// next-intl can omit the cookie when Accept-Language already matches. Our root
// and booking routes need an explicit preference even in that case.
function publicPage(request: NextRequest) {
  const home = request.nextUrl.pathname === "/en";
  const response = home ? englishHome(request) : publicRouting(request);
  const destination = request.headers.get("sec-fetch-dest");
  if ((!destination || destination === "document") && !request.headers.has("rsc") &&
      !request.headers.has("next-router-prefetch") && !response.headers.has("location")) {
    const locale = /^\/ar(?:\/|$)/.test(request.nextUrl.pathname) ? "ar" : "en";
    if (request.cookies.get("NEXT_LOCALE")?.value !== locale) {
      response.cookies.set("NEXT_LOCALE", locale, { path: "/", sameSite: "lax" });
    }
  }
  return response;
}

export default async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (pathname === "/sitemap.xml" || pathname === "/robots.txt") {
    const host = (request.headers.get("host") || "").split(":")[0].toLowerCase();
    if (host === "www.zuwara.sa" || host === "zuwara.sa") return NextResponse.next();
    const headers = { "X-Robots-Tag": "noindex, nofollow", "Content-Type": "text/plain; charset=utf-8" };
    if (pathname === "/sitemap.xml") return new NextResponse(null, { status: 404, headers });
    return new NextResponse("User-agent: *\nAllow: /\n", { headers });
  }
  if (pathname === "/app") return NextResponse.next();

  const detail = pathname.match(/^\/(?:(en|ar)\/)?blog\/([^/]+)\/?$/);
  if (detail) {
    const locale = detail[1] === "ar" ? "ar" : "en";
    let slug: string;
    try { slug = decodeURIComponent(detail[2]).normalize("NFC"); }
    catch { return new NextResponse(null, { status: 404 }); }
    // Redirect before rendering so crawlers receive an HTTP 301 with the original query.
    const alias = legacyBlogSlug(slug);
    if (alias) {
      const url = request.nextUrl.clone();
      url.pathname = blogPath(locale, alias);
      return NextResponse.redirect(url, 301);
    }
    const id = /^[1-9]\d*$/.test(slug) ? Number(slug) : /[^a-z0-9-]/.test(slug) ? blogId(slug) : null;
    if (id && Number.isSafeInteger(id)) {
      try {
        const { data } = await d4hV2<{ id: number; title: string }>("/blogs/" + id, { locale });
        if (data.id !== id) return new NextResponse(null, { status: 502 });
        const url = request.nextUrl.clone();
        url.pathname = blogPath(locale, blogSlug(id, data.title));
        return NextResponse.redirect(url, 301);
      } catch (error) {
        if (!(error instanceof D4hV2Error && error.status === 404)) throw error;
      }
    }
    return publicPage(request);
  }

  if (pathname === "/en" || pathname === "/ar") return publicPage(request);
  const path = pathname.replace(/^\/(ar|en)(?=\/)/, "");
  if (publicContent.test(path) && !/\/(book|availability)(\/|$)/.test(path)) {
    return publicPage(request);
  }

  const segment = pathname.split("/")[1];
  const hasLocalePrefix = routing.locales.some(locale => locale === segment);
  const savedLocale = request.cookies.get("NEXT_LOCALE")?.value;
  const hasSavedLocale = routing.locales.some(locale => locale === savedLocale);

  // The root is a language selector, never the canonical English homepage.
  if (pathname === "/" && hasSavedLocale) {
    const destination = request.nextUrl.clone();
    destination.pathname = "/" + savedLocale;
    return NextResponse.redirect(destination);
  }
  if (!hasLocalePrefix && !hasSavedLocale) {
    const destination = request.nextUrl.clone();
    destination.pathname = "/ar" + (pathname === "/" ? "" : pathname);
    return NextResponse.redirect(destination);
  }

  return handleLocaleRouting(request);
}

export const config = {
  matcher: ["/sitemap.xml", "/robots.txt", "/((?!api|trpc|_next|_vercel|.*\\..*).*)"],
};
