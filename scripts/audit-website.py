"""Measure public HTML routes at the deployment prefix with local Chromium and axe-core."""
import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright


SITE = Path(__file__).resolve().parents[1] / "website"
PREFIX = "/token-economy/"
SCREENSHOTS = {"api/", "cap-forecast/", "code-review/", "context-cost/", "provider-quota-dashboard/"}
VIEWS = [(1280, 900, "light"), (1280, 900, "dark"), (390, 844, "light")]
OBSERVE = """
window.paint = {lcp: 0, cls: 0};
new PerformanceObserver(list => paint.lcp = list.getEntries().at(-1).startTime)
  .observe({type:'largest-contentful-paint', buffered:true});
new PerformanceObserver(list => {
  for (const shift of list.getEntries()) if (!shift.hadRecentInput) paint.cls += shift.value;
}).observe({type:'layout-shift', buffered:true});
"""
AXE = """async () => {
  const result = await axe.run(document, {runOnly: {type: 'tag',
    values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']}});
  return result.violations.map(v => ({rule: v.id, nodes: v.nodes.map(n => ({
    target: n.target, failure: n.failureSummary
  }))}));
}"""


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def audit(browser, origin, route, view, axe, output):
    width, height, theme = view
    page = browser.new_page(viewport={"width": width, "height": height}, color_scheme=theme)
    sizes, unexpected = [], []

    def record(request):
        if request.url.startswith(origin + PREFIX) and not request.url.split("?")[0].endswith(".json"):
            size = request.sizes()
            sizes.append(size["responseHeadersSize"] + size["responseBodySize"])

    page.on("requestfinished", record)
    page.on("request", lambda r: unexpected.append(r.url) if not r.url.startswith((origin + "/", "data:")) else None)
    page.on("pageerror", lambda e: unexpected.append(str(e)))
    page.on("response", lambda r: unexpected.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    try:
        page.add_init_script(OBSERVE)
        page.goto(origin + PREFIX + route, wait_until="commit")
        if route == "model-benchmarks/":
            page.wait_for_url("**/models/")
        page.wait_for_load_state("networkidle")
        page.wait_for_function("paint.lcp > 0")
        measures = page.evaluate("""() => ({...paint,
          overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth)})""")
        if route in SCREENSHOTS:
            page.screenshot(path=output / f"{route.rstrip('/')}-{width}-{theme}.png")
        page.keyboard.press("Tab")
        skip = page.locator(".site-skip-link").evaluate("el => el === document.activeElement")
        page.keyboard.press("Enter")
        page.wait_for_function("document.activeElement.id === 'main-content'")
        # A first-click direct link and a native disclosure are reachable at both widths.
        if width == 390:
            page.locator(".site-menu-button").focus()
            page.keyboard.press("Enter")
        menu = page.locator(".site-nav-heading").first
        menu.focus()
        page.keyboard.press("ArrowDown")
        opened = page.evaluate("document.activeElement.matches('.site-nav-menu a')")
        page.keyboard.press("Escape")
        closed = menu.evaluate("el => el === document.activeElement && el.getAttribute('aria-expanded') === 'false'")
        if width == 390:
            page.keyboard.press("Escape")
        page.evaluate("window.scrollTo({top: 0, behavior:'instant'})")
        # axe walks imported stylesheets in the page. Capture site traffic
        # before injecting the audit library and its own requests.
        weight = sum(sizes)
        site_errors = list(unexpected)
        page.add_script_tag(path=axe)
        violations = page.evaluate(AXE)
        keyboard = skip and opened and closed
        passed = (weight <= 200_000 and (width < 1280 or measures["lcp"] < 1500)
                  and measures["cls"] < .05 and measures["overflow"] == 0
                  and keyboard and not violations and not site_errors)
        return dict(width=width, theme=theme, bytes=weight, **measures, keyboard=keyboard,
                    violations=violations, unexpected=site_errors, passed=passed)
    finally:
        page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chrome", required=True, type=Path)
    parser.add_argument("--axe", required=True, type=Path, help="Local axe-core 4.x axe.min.js")
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    results = {}
    with TemporaryDirectory() as root, sync_playwright() as pw:
        (Path(root) / PREFIX.strip("/")).symlink_to(SITE, target_is_directory=True)
        with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=root)) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            origin = f"http://127.0.0.1:{server.server_port}"
            browser = pw.chromium.launch(executable_path=args.chrome.resolve(), args=["--no-sandbox"])
            try:
                for path in sorted(SITE.rglob("*.html")):
                    if "_includes" in path.parts:
                        continue
                    route = path.relative_to(SITE).as_posix().removesuffix("index.html")
                    results[route] = [audit(browser, origin, route, view, args.axe, args.output) for view in VIEWS]
                    print(PREFIX + route, "pass" if all(r["passed"] for r in results[route]) else "FAIL", flush=True)
            finally:
                browser.close()
                server.shutdown()
                (args.output / "page-budgets.json").write_text(json.dumps(results, indent=2) + "\n")
    return int(any(not row["passed"] for views in results.values() for row in views))


if __name__ == "__main__":
    raise SystemExit(main())
