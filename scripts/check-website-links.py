#!/usr/bin/env python3
"""Check local website links and fragments without making network requests."""
from __future__ import annotations

from html.parser import HTMLParser
import json
from pathlib import Path
from urllib.parse import unquote, urlsplit
import xml.etree.ElementTree as ET


ROOT = Path(__file__).resolve().parents[1]
WEBSITE = ROOT / "website"
SITE_PREFIX = "/token-economy"
PUBLIC_BASE = f"https://agent-orchestrator.dev{SITE_PREFIX}/"
HOME_VIEWS = {"finder", "explore", "models", "model", "prices", "how", "compare",
              "cost", "coverage", "routes", "guides", "install", "history", "research", "routing"}
ICON_LINKS = {
    ("icon", f"{SITE_PREFIX}/icons/favicon.ico"),
    ("icon", f"{SITE_PREFIX}/icons/favicon.svg"),
    ("apple-touch-icon", f"{SITE_PREFIX}/icons/apple-touch-icon.png"),
    ("manifest", f"{SITE_PREFIX}/icons/site.webmanifest"),
}


class PageParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.canonical = ""
        self.meta: dict[str, str] = {}
        self.ids: set[str] = set()
        self.references: list[tuple[str, str]] = []
        self.icons: set[tuple[str, str]] = set()

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        if tag == "link":
            for rel in (values.get("rel") or "").lower().split():
                if rel in {"icon", "apple-touch-icon", "manifest"}:
                    self.icons.add((rel, values.get("href") or ""))
        if tag == "link" and values.get("rel") == "canonical":
            self.canonical = values.get("href") or ""
        if tag == "meta":
            key = values.get("property") or values.get("name") or values.get("http-equiv")
            if key:
                self.meta[key.lower()] = values.get("content") or ""
        if values.get("id"):
            self.ids.add(values["id"] or "")
        for attribute in ("href", "src"):
            if values.get(attribute):
                self.references.append((attribute, values[attribute] or ""))


def parse(path: Path) -> PageParser:
    parser = PageParser()
    parser.feed(path.read_text(encoding="utf-8"))
    return parser


def target_for(page: Path, reference: str) -> tuple[Path, str] | None:
    split = urlsplit(reference)
    if split.scheme or split.netloc or reference.startswith(("mailto:", "data:")):
        return None
    raw_path = unquote(split.path)
    if not raw_path:
        return page.resolve(), unquote(split.fragment)
    if raw_path.startswith(SITE_PREFIX):
        raw_path = raw_path[len(SITE_PREFIX):]
        target = WEBSITE / raw_path.lstrip("/")
    elif raw_path.startswith("/"):
        return None
    else:
        target = page.parent / raw_path
    if not raw_path or raw_path.endswith("/"):
        target /= "index.html"
    return target.resolve(), unquote(split.fragment)


def main() -> None:
    pages = sorted(path for path in WEBSITE.rglob("*.html") if "_includes" not in path.parts)
    parsed = {path.resolve(): parse(path) for path in pages}
    failures: list[str] = []
    manifest = WEBSITE / "icons/site.webmanifest"
    if manifest.is_file():
        for icon in json.loads(manifest.read_text(encoding="utf-8"))["icons"]:
            if not (manifest.parent / icon["src"]).is_file():
                failures.append(f"site.webmanifest: missing icon {icon['src']}")
    sitemap = ET.parse(WEBSITE / "sitemap.xml")
    expected_urls = set()
    for page in pages:
        info = parsed[page.resolve()]
        for rel, href in sorted(ICON_LINKS - info.icons):
            failures.append(f"{page.relative_to(ROOT)}: missing {rel} link to {href}")
        for rel, href in sorted(info.icons - ICON_LINKS):
            failures.append(f"{page.relative_to(ROOT)}: unexpected {rel} link {href[:80]}")
        url = PUBLIC_BASE + page.relative_to(WEBSITE).as_posix().removesuffix("index.html")
        if "refresh" in info.meta and info.canonical != PUBLIC_BASE:
            failures.append(f"{page}: forwarding page must use the homepage canonical URL")
        if "refresh" not in info.meta and "noindex" not in info.meta.get("robots", ""):
            expected_urls.add(url)
            if info.canonical != url:
                failures.append(f"{page}: canonical should be {url}")
        for key in ("description", "og:title", "og:description", "og:image"):
            if not info.meta.get(key):
                failures.append(f"{page}: missing {key}")
        image_url = info.meta.get("og:image", "")
        image_path = WEBSITE / image_url.removeprefix(PUBLIC_BASE)
        if not image_url.startswith(PUBLIC_BASE) or not image_path.is_file() or image_path.stat().st_size > 100_000:
            failures.append(f"{page}: missing, non-local or oversized social preview")
        for attribute, reference in parsed[page.resolve()].references:
            target = target_for(page, reference)
            if target is None:
                continue
            target_path, fragment = target
            if target_path in parsed and "refresh" in parsed[target_path].meta:
                failures.append(f"{page.relative_to(ROOT)}: link directly to the new view for {reference}")
                continue
            if not target_path.exists():
                failures.append(f"{page.relative_to(ROOT)}: {attribute}=\"{reference}\" has no target")
                continue
            if fragment and target_path.suffix.lower() == ".html":
                target_page = parsed.get(target_path)
                if target_page is None:
                    target_page = parse(target_path)
                if target_path == WEBSITE / "index.html" and fragment.split("?", 1)[0] in HOME_VIEWS:
                    continue
                if fragment not in target_page.ids:
                    failures.append(f"{page.relative_to(ROOT)}: {reference} has no #{fragment}")
    locations = [loc.text for loc in sitemap.findall("{*}url/{*}loc")]
    if sorted(locations) != sorted(expected_urls):
        failures.append("sitemap.xml must contain each indexable page exactly once")
    if f"Sitemap: {PUBLIC_BASE}sitemap.xml" not in (WEBSITE / "robots.txt").read_text().splitlines():
        failures.append("robots.txt must advertise the public sitemap")
    if failures:
        raise SystemExit("Website link check failed:\n" + "\n".join(failures))
    print(f"Website link check passed for {len(pages)} HTML pages.")


if __name__ == "__main__":
    main()
