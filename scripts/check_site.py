"""Validate the actual static output using only the Python standard library."""

import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit, parse_qs
from xml.etree import ElementTree


BRAIN_RING_ROUTES = {"en": "/brain-ring/", "ru": "/ru/brain-ring/"}


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.language = None
        self.links = []
        self.ids = set()
        self.canonical = []
        self.alternates = []
        self.scripts = []
        self.externalAnchors = []
        self.templateLanguages = []
        self.redirect = None
        self.robots = None
        self.article = False
        self.catalog = False
        self.catalogLinks = []
        self.catalogDepth = 0
        self.catalogHeading = False
        self.journalHeaders = set()
        self.brainRingLinks = []

    def handle_starttag(self, tag, attributes):
        attributes = dict(attributes)
        classes = attributes.get("class", "").split()
        if "reading-layout" in classes or "translation-notice" in classes:
            self.article = True
        if tag == "section":
            if "catalog-list" in classes:
                self.catalog = True
                self.catalogDepth = 1
            elif self.catalogDepth:
                self.catalogDepth += 1
        if tag == "h3" and self.catalogDepth:
            self.catalogHeading = True
        if tag == "a" and self.catalogHeading and attributes.get("href"):
            self.catalogLinks.append(attributes["href"])
        if tag == "meta" and attributes.get("name") == "article-redirect":
            self.redirect = attributes.get("content")
        if tag == "meta" and attributes.get("name") == "robots":
            self.robots = attributes.get("content")
        if tag == "html":
            self.language = attributes.get("lang")
        if tag == "template":
            self.templateLanguages.append("ru" if attributes.get("id") == "russian-error-page" else self.language)
        language = self.templateLanguages[-1] if self.templateLanguages else self.language
        if tag == "header" and "site-header" in classes:
            self.journalHeaders.add(language)
        if tag == "a" and "brain-ring-nav-link" in classes:
            self.brainRingLinks.append((language, attributes))
        if tag == "a" and attributes.get("href"):
            self.externalAnchors.append((attributes["href"], language))
        if attributes.get("id"):
            self.ids.add(attributes["id"])
        for name in ("href", "src", "poster", "data-original", "data-award-logo", "data-brain-ring-preview"):
            if attributes.get(name):
                self.links.append(attributes[name])
        if tag == "img" and attributes.get("srcset"):
            self.links.extend(item.strip().split()[0] for item in attributes["srcset"].split(","))
        if tag == "link" and attributes.get("rel") == "canonical":
            self.canonical.append(attributes.get("href"))
        if tag == "link" and attributes.get("rel") == "alternate":
            self.alternates.append((attributes.get("hreflang"), attributes.get("href")))
        if tag == "script" and attributes.get("src"):
            self.scripts.append(attributes["src"])

    def handle_endtag(self, tag):
        if tag == "section" and self.catalogDepth:
            self.catalogDepth -= 1
        if tag == "h3":
            self.catalogHeading = False
        if tag == "template" and self.templateLanguages:
            self.templateLanguages.pop()


def ExternalLocaleError(url, language):
    parts = urlsplit(url)
    query = parse_qs(parts.query)
    if parts.hostname == "fuzzy-technologies.github.io" and parts.path in ("", "/", "/ru/"):
        return parts.path != ("/ru/" if language == "ru" else "/")
    if parts.hostname == "history-math.blogspot.com":
        return query.get("hl") != [language]
    if parts.hostname == "commons.wikimedia.org" and parts.path.startswith("/wiki/"):
        return query.get("uselang") != [language]
    if parts.hostname == "creativecommons.org" and re.fullmatch(r"/licenses/[^/]+/\d+(?:\.\d+)?/(?:deed(?:\.[a-z-]+)?)?", parts.path):
        return not parts.path.endswith("/deed." + language)
    return False


def CheckBrainRingMenu(page, basePath):
    errors = []
    for language in page.journalHeaders:
        route = BRAIN_RING_ROUTES.get(language)
        links = [link for locale, link in page.brainRingLinks if locale == language]
        preview = f"{basePath}/assets/brain-ring/cover-{language}-small.webp"
        if (not route or len(links) != 1 or links[0].get("href") != basePath + route or
                links[0].get("data-brain-ring-preview") != preview or
                "hidden" in links[0] or "inert" in links[0] or links[0].get("aria-hidden") == "true"):
            errors.append(f"Missing, hidden or wrong-language Brain Ring menu entry ({language})")
    return errors


def CheckSite(sitePath, basePath, site_origin="https://history-math.org"):
    """Check rendered files against the configured publication origin and path."""

    sitePath = Path(sitePath).resolve()
    origin_parts = urlsplit(site_origin)
    errors = []
    parsed = {}
    for path in sitePath.rglob("*.html"):
        page = PageParser()
        page.feed(path.read_text(encoding="utf-8"))
        parsed[path] = page

    def Resolve(url, source):
        parts = urlsplit(url)
        if parts.scheme or parts.netloc:
            if parts.netloc != origin_parts.netloc:
                return None
            if not parts.path.startswith(basePath + "/") and basePath:
                return None
        path = unquote(parts.path)
        if not path:
            destination = source
        elif path.startswith("/"):
            if basePath and not (path.startswith(basePath + "/") or path == basePath):
                errors.append(f"{source}: missing project base path: {url}")
                return None
            destination = sitePath / path[len(basePath):].lstrip("/")
        else:
            destination = source.parent / path
        if path.endswith("/") or destination.is_dir():
            destination /= "index.html"
        destination = destination.resolve()
        if not destination.is_relative_to(sitePath) or not destination.is_file():
            errors.append(f"{source}: broken local URL: {url}")
        elif parts.fragment and destination in parsed and unquote(parts.fragment) not in parsed[destination].ids:
            errors.append(f"{source}: missing anchor: {url}")
        return destination

    for path, page in parsed.items():
        relative = path.relative_to(sitePath).as_posix()
        expectedLanguage = "ru" if relative.startswith("ru/") else "en"
        if page.language != expectedLanguage:
            errors.append(f"{path}: wrong document language")
        if relative == "index.html":
            publicPath = "/"
        elif relative.endswith("/index.html"):
            publicPath = "/" + relative.removesuffix("index.html")
        else:
            publicPath = "/" + relative
        expectedCanonical = site_origin + basePath + publicPath
        if page.redirect:
            match = re.fullmatch(r"/(ru/)?articles/([a-z0-9-]+)/", publicPath)
            slug = re.sub(r"^(hm-(?:tt-)?[0-9a-f]{12})$", r"\1-" + expectedLanguage, match[2]) if match else None
            expectedRedirect = basePath + "/" + (match[1] or "") + "publications/" + slug + "/" if match else None
            target = Resolve(page.redirect, path)
            if (page.redirect != expectedRedirect or page.robots != "noindex, follow" or
                    target not in parsed or parsed[target].redirect or parsed[target].language != expectedLanguage):
                errors.append(f"{path}: invalid article redirect")
            expectedCanonical = site_origin + (expectedRedirect or "")
        if page.canonical != [expectedCanonical]:
            errors.append(f"{path}: wrong canonical {page.canonical}")
        if page.article and not re.fullmatch(r"/(?:ru/)?publications/[a-z0-9-]+/", publicPath):
            errors.append(f"{path}: stale publication route")
        for error in CheckBrainRingMenu(page, basePath):
            errors.append(f"{path}: {error}")
        if publicPath in BRAIN_RING_ROUTES.values() and "noindex" in (page.robots or "").lower():
            errors.append(f"{path}: published Brain Ring page blocks indexing")
        for url, language in page.externalAnchors:
            if ExternalLocaleError(url, language):
                errors.append(f"{path}: wrong external link language ({language}): {url}")
        for url in page.links:
            Resolve(url, path)
        for language, url in page.alternates:
            target = Resolve(url, path)
            if target in parsed and parsed[target].language != language:
                errors.append(f"{path}: wrong alternate language")
            if target in parsed and parsed[target].redirect:
                errors.append(f"{path}: redirect in alternate link")
        if not re.fullmatch(r"(?:ru/)?publications/[a-z0-9-]+/index\.html", relative) and any("katex" in script for script in page.scripts):
            errors.append(f"{path}: unexpected math renderer")

    for path in sitePath.rglob("*.css"):
        for url in re.findall(r"url\(['\"]?([^)'\"]+)", path.read_text(encoding="utf-8")):
            if not url.startswith("data:"):
                Resolve(url, path)
    for language in ("en", "ru"):
        indexes = {}
        for kind in ("search", "discovery"):
            records = json.loads((sitePath / "assets" / f"{kind}-{language}.json").read_text(encoding="utf-8"))
            indexes[kind] = records
            if len({record["url"] for record in records}) != len(records):
                errors.append(f"Duplicate {kind} record")
            for record in records:
                if record["language"] != language or record["status"] not in ("published", "demo"):
                    errors.append(f"Non-public or wrong-language {kind} record")
                if kind == "search" and record.get("translation_notice"):
                    errors.append("Translation notice in article-only search index")
                if kind == "search" and not isinstance(record.get("text"), str):
                    errors.append("Missing full text in search index")
                if kind == "discovery" and "text" in record:
                    errors.append("Full text in lightweight discovery index")
                target = Resolve(record["url"], sitePath / "index.html")
                if target in parsed and parsed[target].redirect:
                    errors.append(f"Redirect in {kind} index: {record['url']}")
                if record.get("preview_image"):
                    Resolve(record["preview_image"], sitePath / "index.html")
        discovery = indexes["discovery"]
        if {record["url"] for record in indexes["search"]} != {record["url"] for record in discovery if not record.get("translation_notice")}:
            errors.append(f"Search/discovery coverage differs ({language})")
        discovered = {Resolve(record["url"], sitePath / "index.html") for record in discovery}
        rendered = {path for path, page in parsed.items() if page.article and page.language == language}
        if not rendered.issubset(discovered):
            errors.append(f"Rendered articles missing from discovery ({language})")
        catalogs = [(path, page) for path, page in parsed.items() if page.catalog and page.language == language]
        if catalogs:
            catalog_targets = [Resolve(url, path) for path, page in catalogs for url in page.catalogLinks]
            if len(catalog_targets) != len(discovery) or set(catalog_targets) != discovered:
                errors.append(f"Static catalog loses or duplicates articles ({language})")
            if any(len(page.catalogLinks) > 20 for _path, page in catalogs):
                errors.append(f"Static catalog page exceeds 20 cards ({language})")
    sitemap = ElementTree.parse(sitePath / "sitemap.xml")
    locations = [loc.text for loc in sitemap.findall(".//{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
    for location in locations:
        target = Resolve(location, sitePath / "index.html")
        if target in parsed and parsed[target].redirect:
            errors.append(f"Redirect in sitemap: {location}")
    journal_pages = sum(bool(page.journalHeaders) for page in parsed.values())
    if journal_pages:
        for route in BRAIN_RING_ROUTES.values():
            if site_origin + basePath + route not in locations:
                errors.append(f"Published Brain Ring page missing from sitemap: {route}")
    forbidden = [path for path in sitePath.rglob("*") if path.suffix in (".md", ".rb", ".py", ".sqlite3") or
                 path.name in ("Gemfile", "package.json", "AGENTS.md", ".felab.json")]
    errors.extend(f"Unexpected output file: {path}" for path in forbidden)
    if errors:
        raise SystemExit("\n".join(errors))
    print(f"PASS: localized Brain Ring navigation on {journal_pages} journal pages")
    print(f"PASS: {len(parsed)} HTML pages, local URLs/assets/anchors, canonical/hreflang, language indexes and sitemap ({basePath or 'root domain'})")


if __name__ == "__main__":
    CheckSite(sys.argv[1] if len(sys.argv) > 1 else "_site", sys.argv[2] if len(sys.argv) > 2 else "",
              sys.argv[3] if len(sys.argv) > 3 else "https://history-math.org")
