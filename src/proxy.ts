import { blogPath, blogSlug } from "./lib/blog-slugs";
import { d4hV2, D4hV2Error } from "./lib/api/d4h/v2";
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const handleLocaleRouting = createMiddleware(routing);

const routeBlog = createMiddleware({ ...routing, localeDetection: false });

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
    if (/^[1-9]\d*$/.test(detail[2]) && Number.isSafeInteger(Number(detail[2]))) {
      const id = Number(detail[2]);
      try {
        const { data } = await d4hV2<{ id: number; title: string }>("/blogs/" + id, { locale });
        if (data.id !== id) return new NextResponse(null, { status: 502 });
        const url = request.nextUrl.clone();
        url.pathname = blogPath(locale, blogSlug(id, data.title, locale));
        return NextResponse.redirect(url, 301);
      } catch (error) {
        if (!(error instanceof D4hV2Error && error.status === 404)) throw error;
      }
    }
    return routeBlog(request);
  }

  const segment = pathname.split("/")[1];
  const hasLocalePrefix = routing.locales.some(locale => locale === segment);
  const savedLocale = request.cookies.get("NEXT_LOCALE")?.value;
  const hasSavedLocale = routing.locales.some(locale => locale === savedLocale);

  // Keep existing English/Arabic URL conventions, but start new visitors in Arabic.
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
