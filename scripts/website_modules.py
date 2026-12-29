"""Content hashes in the addresses of the JavaScript modules that website pages import.

A page and every module it reaches must name a local module as ``path?v=<hash>``. The hash covers
the module after its own imports are versioned, so a change deep in the graph changes every address
above it, and a returning visitor never mixes a new page with a cached old module.
"""
from __future__ import annotations

import hashlib
import re
from pathlib import Path
from typing import NamedTuple
from urllib.parse import unquote, urlsplit


SITE_PREFIX = "/token-economy/"
SITE_ORIGIN = "https://agent-orchestrator.dev"
SCRIPT = re.compile(r"<script\b([^>]*)>(.*?)</script\s*>", re.I | re.S)
LINK = re.compile(r"<link\b([^>]*)>", re.I)
ATTRIBUTE = re.compile(r"""([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))""")
# import x from 'y', import 'y' and export { x } from 'y', also minified.
STATIC_IMPORT = re.compile(
    r"""(?:^|[;}]|\*/)[ \t]*(?:import\s*(?:(?![.(])[^"'`;()=]+?\bfrom\s*)?"""
    r"""|export\s*[{*][^"'`;()=]*?\bfrom\s*)(?P<quote>["'])(?P<spec>[^"'\n]+)(?P=quote)""", re.M)
DYNAMIC_IMPORT = re.compile(
    r"""(?<![\w$.])import\s*\(\s*(?:(?P<quote>["'`])(?P<spec>[^"'`\n$]+)(?P=quote)\s*[,)])?""")
VERSIONED = re.compile(r"v=[0-9a-f]{16}")


class Import(NamedTuple):
    start: int
    end: int
    spec: str


def content_version(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()[:16]


def script_imports(text: str, offset: int = 0) -> list[Import]:
    found = []
    for pattern in (STATIC_IMPORT, DYNAMIC_IMPORT):
        for match in pattern.finditer(text):
            line = text[text.rfind("\n", 0, match.start()) + 1:match.start()].lstrip()
            if line.startswith(("//", "* ")) or (line.startswith("/*") and "*/" not in match[0] + line):
                continue
            # A computed address has no span to version; module_target rejects its empty name.
            start, end = match.span("spec") if match["spec"] else (match.start(), match.start())
            found.append(Import(offset + start, offset + end, match["spec"] or ""))
    return found


def page_imports(text: str) -> list[Import]:
    def attributes(match: re.Match) -> dict[str, tuple[str, int, int]]:
        values = {}
        for item in ATTRIBUTE.finditer(match[1]):
            group = next(g for g in (2, 3, 4) if item[g] is not None)
            values[item[1].lower()] = (item[group], match.start(1) + item.start(group), match.start(1) + item.end(group))
        return values

    found = []
    for match in SCRIPT.finditer(text):
        values = attributes(match)
        kind = values.get("type", ("",))[0].lower()
        if "src" in values:
            if kind == "module":
                spec, start, end = values["src"]
                found.append(Import(start, end, spec))
        elif kind in ("", "module", "text/javascript"):
            found.extend(script_imports(match[2], match.start(2)))
    for match in LINK.finditer(text):
        values = attributes(match)
        if "modulepreload" in values.get("rel", ("",))[0].lower().split() and "href" in values:
            spec, start, end = values["href"]
            found.append(Import(start, end, spec))
    return found


def file_imports(path: Path, text: str) -> list[Import]:
    return page_imports(text) if path.suffix == ".html" else script_imports(text)


def module_target(site: Path, path: Path, item: Import) -> Path | None:
    """Return the imported file, or None for a module outside this website."""
    split = urlsplit(item.spec.removeprefix(SITE_ORIGIN))
    if split.scheme or split.netloc:
        return None
    # In a page, script and link addresses may omit the "./" that an import statement needs.
    if not item.spec or (path.suffix != ".html" and not split.path.startswith(("./", "../", "/"))):
        raise ValueError(f"{path}: import {item.spec or '(computed address)'} cannot be versioned; use a literal path")
    if split.path.startswith("/"):
        if not split.path.startswith(SITE_PREFIX):
            return None
        target = site / unquote(split.path[len(SITE_PREFIX):])
    else:
        target = path.parent / unquote(split.path)
    target = target.resolve()
    if not target.is_file() or not target.is_relative_to(site.resolve()):
        raise ValueError(f"{path}: imported module {item.spec} does not exist in the website")
    return target


def website_files(site: Path) -> list[Path]:
    return sorted(p.resolve() for p in site.rglob("*") if p.suffix in (".html", ".js", ".mjs") and p.is_file())


def unversioned_imports(site: Path) -> list[str]:
    """List every import of a local module, from a page or a module, that has no content hash."""
    failures = []
    for path in website_files(site):
        text = path.read_bytes().decode("utf-8")
        for item in file_imports(path, text):
            if module_target(site, path, item) and not VERSIONED.fullmatch(urlsplit(item.spec).query):
                line = text.count("\n", 0, item.start) + 1
                failures.append(f"{path.relative_to(site.resolve()).as_posix()}:{line} imports {item.spec}")
    return failures


def versioned_files(site: Path) -> list[tuple[Path, bytes]]:
    """Return every page and script with the current hash in each local module address."""
    done: dict[Path, bytes] = {}

    def version(path: Path, importers: tuple[Path, ...]) -> bytes:
        if path in importers:
            raise ValueError(f"{path}: circular module imports cannot carry content hashes")
        if path not in done:
            content = path.read_bytes()
            if path.suffix in (".html", ".js", ".mjs"):
                text = content.decode("utf-8")
                for item in sorted(file_imports(path, text), reverse=True):
                    target = module_target(site, path, item)
                    if target:
                        address = item.spec.split("?", 1)[0].split("#", 1)[0]
                        address += "?v=" + content_version(version(target, (*importers, path)))
                        text = text[:item.start] + address + text[item.end:]
                content = text.encode("utf-8")
            done[path] = content
        return done[path]

    for path in website_files(site):
        version(path, ())
    # Modules come before the pages that name them.
    return sorted(((path, content) for path, content in done.items()), key=lambda entry: entry[0].suffix == ".html")
