"""Check a built Next.js release on loopback or the two live www domains."""
import argparse
import http.client
import json
import os
from pathlib import Path
import re
import socket
import subprocess
import time
import xml.etree.ElementTree as ET
from urllib.parse import urlsplit

SA = "www.zuwara.sa"
NET = "www.zuwara.net"


def run(port, enabled, crawl):
    failures = []
    count = 0

    def check(condition, label):
        nonlocal count
        count += 1
        if not condition:
            failures.append(label)
            print("FAIL", label, flush=True)

    def get(host, path, locale=None):
        headers = {"Host": host, "User-Agent": "Googlebot", "Accept-Language": "en"}
        if locale:
            headers["Cookie"] = "NEXT_LOCALE=" + locale
        conn = (http.client.HTTPConnection("localhost", port, timeout=45)
                if port else http.client.HTTPSConnection(host, timeout=45))
        try:
            conn.request("GET", path, headers=headers)
            response = conn.getresponse()
            return response.status, response.headers, response.read().decode("utf-8")
        finally:
            conn.close()

    for host in (SA, NET):
        index = enabled and host == SA
        status, _, text = get(host, "/robots.txt")
        check(status == 200 and "Allow: /" in text and
              re.findall(r"(?im)^Sitemap:\s*(\S+)", text) ==
              (["https://" + SA + "/sitemap.xml"] if index else []), host + " robots")
        status, headers, text = get(host, "/sitemap.xml")
        check(status == (200 if host == SA else 404), host + " sitemap status")
        if host == SA:
            check("<loc>https://" + SA + "/ar</loc>" in text and
                  "zuwara.net" not in text, "Saudi sitemap origin")
            if crawl:
                rows = [(row.findtext("{*}loc"), {link.get("hreflang"): link.get("href")
                         for link in row.findall("{*}link")}) for row in ET.fromstring(text)]
                catalog = dict(rows)
                check(len(rows) == len(catalog) and bool(rows), "unique sitemap URLs")
                for number, (url, languages) in enumerate(rows, 1):
                    parts = urlsplit(url)
                    if (parts.scheme != "https" or parts.netloc != SA or parts.query or
                            parts.fragment or not parts.path.startswith("/")):
                        check(False, f"unexpected sitemap URL at row {number}")
                        continue
                    path = parts.path
                    time.sleep(2.5 if "/healthcare/consultants/" in path else
                               1.2 if "/therapy/" in path or "/healthcare/" in path else .2)
                    status, headers, body = get(SA, path)
                    check(status == 200 and "NEXT_REDIRECT" not in body and
                          "NEXT_HTTP_ERROR_FALLBACK" not in body, path + " direct response")
                    check(re.findall(r'<link rel="canonical" href="([^"]+)"', body) ==
                          [url], path + " canonical")
                    links = dict(re.findall(r'<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"',
                                            body, re.I))
                    check(links == languages and all(catalog.get(x) == links for x in links.values())
                          and (not links or (set(links) == {"ar-SA", "en-SA", "x-default"}
                               and links["ar-SA"] == links["x-default"] and url in links.values())),
                          path + " reciprocal language links")
                    tags = headers.get_all("X-Robots-Tag", []) + re.findall(
                        r'<meta name="(?:robots|googlebot)" content="([^"]+)"', body, re.I)
                    check(("noindex" in ",".join(tags).lower()) == (not enabled), path + " robots")
                    if number % 30 == 0 or number == len(rows):
                        print(f"Checked {number}/{len(rows)} URLs", flush=True)
        for cookie, target in [(None, "/ar"), ("en", "/en"), ("ar", "/ar")]:
            status, headers, _ = get(host, "/", cookie)
            check(status in (302, 307) and urlsplit(headers.get("Location", "")).path == target,
                  f"{host} root locale {cookie}")
        for path in ("/ar", "/en", "/account-deletion", "/data-deletion", "/ar/about", "/about"):
            status, headers, text = get(host, path, "en" if path.startswith("/ar") else "ar")
            label = host + path
            check(status == 200 and "NEXT_HTTP_ERROR_FALLBACK" not in text and
                  "NEXT_REDIRECT" not in text, label + " direct response")
            check(re.findall(r'<link rel="canonical" href="([^"]+)"', text) ==
                  ["https://" + SA + path], label + " canonical")
            tags = ",".join(headers.get_all("X-Robots-Tag", []))
            check(("noindex" in tags.lower()) == (not index), label + " header")
            if index:
                check(not re.search(r'<meta name="(?:robots|googlebot)" content="[^"]*noindex',
                                    text, re.I), label + " HTML")
        for path in ("/app", "/ar/dashboard", "/login-page", "/ar/cart", "/checkout",
                     "/provider/1/book", "/therapy/1/availability", "/search"):
            status, headers, _ = get(host, path)
            check(status < 500 and "noindex" in headers.get("X-Robots-Tag", "").lower(),
                  host + path + " exclusion")
            if path == "/app":
                check(status == 200, host + " app landing")
        status, headers, _ = get(host, "/healthcare/doctors/sample-1?ref=seo")
        dest = urlsplit(headers.get("Location", ""))
        check(status in (301, 308) and dest.path == "/healthcare/consultants/sample-1"
              and dest.query == "ref=seo", host + " legacy consultant")
        if not port:
            for domain in (host, host[4:]):
                for name in ("apple-app-site-association", "assetlinks.json"):
                    status, headers, text = get(domain, "/.well-known/" + name)
                    label = domain + " " + name
                    check(status == 200 and headers.get_content_type() == "application/json", label)
                    if status != 200:
                        continue
                    data = json.loads(text)
                    package = "com.zuwara.patient.flutter.app"
                    if name == "assetlinks.json":
                        check(any(d["target"].get("package_name") == package for d in data), label + " package")
                    else:
                        paths = {x.get("/") for d in data["applinks"]["details"]
                                 if "V3579966P2." + package in d.get("appIDs", [])
                                 for x in d["components"]}
                        check({"/app", "/app/*", "/therapy/*", "/healthcare/doctors/*",
                               "/healthcare/consultants/*"} <= paths, label + " paths")
    print(f"{count - len(failures)}/{count} checks passed")
    return int(bool(failures))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true", help="GET public HTTPS URLs instead of local build")
    parser.add_argument("--indexable", action="store_true", help="expect Saudi public indexing enabled")
    parser.add_argument("--crawl", action="store_true", help="check every Saudi sitemap URL at a paced rate")
    args = parser.parse_args()
    if args.live:
        return run(None, args.indexable, args.crawl)
    if not Path(".next/BUILD_ID").exists():
        parser.error("Build first from the repository root with the matching SITE_INDEXABLE flag.")
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    env = dict(os.environ, SITE_INDEXABLE=str(args.indexable).lower(), NEXT_TELEMETRY_DISABLED="1")
    server = subprocess.Popen(["node", "node_modules/next/dist/bin/next", "start", "-H", "localhost",
                               "-p", str(port)], env=env)
    try:
        for _ in range(100):
            if server.poll() is not None:
                raise RuntimeError("Next.js exited during startup")
            try:
                socket.create_connection(("localhost", port), 1).close()
                break
            except OSError:
                time.sleep(.25)
        return run(port, args.indexable, args.crawl)
    finally:
        server.terminate()
        server.wait(timeout=15)


if __name__ == "__main__":
    raise SystemExit(main())
