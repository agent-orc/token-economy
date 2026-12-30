# website/

The static marketing + documentation site for **Token Economy**, served at
<https://agent-orchestrator.dev/token-economy/>.

- **Plain static HTML with a checked data step.** Every page links the ICO, SVG,
  Apple touch icon and manifest in `/token-economy/icons/`. Pages with the shared header load the local `navigation.css` and `navigation.js` assets.
  Individual pages may also use local CSS and JavaScript. The library guide’s model
  table uses `matrix.js` for compact status controls and expandable evidence.
  `scripts/generate-website-data.py` writes the checked JSON under
  `website/data/`, including benchmark studies, token usage, model efficiency,
  task-class recommendations, and the Cost Frontier. CI rejects stale data.
  `website/data/model-benchmark-matrix.json` joins the versioned external
  benchmark catalog to dated prices for the Models explorer, its effort-specific benchmark worksheet,
  and candidate recommendations.
- **English**, light/dark theme-aware, responsive.

## Homepage

The root URL and `#finder` open Feature work at the Strong target. Mechanical work,
[Feature work](index.html#finder?task=feature-logic) and Hard engineering use the
AA Coding Agent Index v2.1 (`aacode21`). The finder ranks settings by published
cost per task once they reach the target. Strong requires 90% of the best score.
Terminal-Bench 4.1 and DeepSWE remain available in Explore, Compare, Models and Coverage.

Choose a task or target to update the address, for example `#finder?task=reasoning&quality=hard`.
Named targets come from [the finder policy](finder/policy.json). A numeric
`quality` from 40 to 100 sets a custom percentage of the best score. The page uses
the [existing finder selection module](finder/selection.mjs) for successor rules,
restricted settings, task costs and ordering. The table puts the cheapest qualifying
setting for each model first, then qualifying scores without a price, then the
models outside the target. Filters keep the full board's target. CSV exports the
displayed order and unrounded costs. Both creative boards use the effort dial's
published scores and have no measured task price.

The other views are `#explore`, `#models`, `#model?id=…`, `#prices`, `#how`,
`#compare`, `#cost`, `#coverage`, `#routes` and `#guides`. Search with Ctrl+K.
Compare accepts two to four settings in `a` through `d` as `modelId:effort`, with
an optional `board`. When a requested effort lacks a measurement, Compare names
the nearest measured effort it used. Pinned settings stay in browser storage.
API opens [the C# reference](api/). Without JavaScript, the homepage links to
[the library guide](library.html) and [the Atlas data](data/cost-frontier.json).

The static views in `site/` read `site/data.js` (`window.TE`). Run
`python3 scripts/generate-website-data.py` from the repository root after changing
the catalogue, policy, scripts or styles. It projects the same checked feeds as
the public data files, then writes a SHA-256 content prefix into each homepage
script and stylesheet URL. Commit the generated data and updated `index.html`.
`python3 scripts/generate-website-data.py --check` rejects stale data and hashes.

On every page, the generator also writes a content hash into the address of each
local module, for example `import '../outcome.js?v=…'`. This covers module
scripts, `modulepreload` links and `import` or `export … from` statements in pages
and modules. A module is hashed after its own imports, so a change reaches every
address above it. Run the generator after changing a module. `--check` names the
file and line of an import without a hash. Import paths must be literal and
modules must not import each other in a circle.

Use `node scripts/test-homepage.mjs` to check the views at desktop and phone
widths, including ranking parity with the shared finder policy. It also compares
every priced setting with the finder rules, then opens every model page and Compare
on every board to reject `$0`, `NaN` and `Infinity`.

Old section bookmarks such as `/#suggest` forward to the same fragment on
`library.html`. The installation bookmark `/#install` opens Guides.

The library overview renders one raw case from `token-usage.json` as a dated
`ComputeCost` calculation. The full token-usage charts (per model, per task
class, per measured reissue count, and one measured session over time) live on
the Agent Studio usage-evidence page and read the same file.

The token-efficiency matrix carries the concrete input, output, and effective
cached-input rates resolved from the dated catalog, alongside its derived cost
class. Generation fails when a catalog model with a price valid at generation
time would be published with an unknown cost class.

The token-usage charts (per model, per task class, per measured reissue count,
and one measured session over time) read `token-usage.json` only. That file is
derived from the capability run under `benchmarks/results/`, the card backtest
snapshot in `results/complexity-backtest/`, the session table in
`docs/analyses/long-vs-short-session-cost.md`, and list prices resolved from
`src/TokenEconomy/catalog/model-prices.json` at each run's own timestamp.
`WebsiteTokenUsageDataTests` re-costs the committed file through
`ModelPriceCatalog.ComputeCost`, so the generator's arithmetic cannot drift from
the library, and a model without a published rate stays explicitly unpriced —
never a silent $0.

## Legacy bookmarks

Old links keep working under the deployment prefix. The forwarding pages use
the homepage canonical URL and a visible link. Only settings supported by the
destination are copied into its fragment query. Unknown fields are discarded.
The old finder accepts `task`, `difficulty` (now `quality`), vendor `access`
and `budget` (now `max`). For example, `finder/?task=reasoning&difficulty=hard`
opens [Reasoning near the best](index.html#finder?task=reasoning&quality=hard).

| Bookmark | Destination |
| --- | --- |
| `finder/` | [Finder](index.html#finder) |
| `finder/#bill`, `calculator/`, `context-cost/` | [Run cost](index.html#cost) |
| `finder/#library` | [Library guide](library.html) |
| `cost-frontier/` | [Explore](index.html#explore) |
| `models/`, `model-benchmarks/` | [Models](index.html#models) |
| `price-history/` | [Prices](index.html#prices) |
| `research/` | [Coverage](index.html#coverage) |
| `task-class-routing/` | [Task routes](index.html#routes) |

Run cost reads `input`, `output`, `cached` and `tasks` as `i`, `o`, `c` and `n`.
Monthly totals have no per-run equivalent. Session links accept `preset` and
`model` as `s` and `sm`. The Models search accepts `q` and `provider` (now `labs`). Prices accepts
`model` and `date` as `m` and `day`. Coverage has no filters.
The [benchmark worksheet](models/benchmark-detail.html) still accepts its
original comparison parameters and assessment anchors. Link to it directly.

Edit the [package policy](../src/TokenEconomy/catalog/finder-policy.json) and run
`python3 scripts/generate-website-data.py` to refresh the [finder copy](finder/policy.json)
and the library’s embedded benchmark settings. The website checks verify the
predecessor rule and quality target against the rendered [finder](index.html#finder).

When adding a benchmark result, add its setup or corpus, fixture, raw JSON, and
derived report or capability record first, then run `python
scripts/generate-website-data.py`. The browser renders the resulting table; do
not add result rows to `benchmarks/index.html` by hand. Follow the
[end-to-end benchmark methodology](../benchmarks/README.md) for fixture and
oracle requirements, execution, immutable artifacts, statistics, and the full
publication checklist.
The canonical copied header is
[`_includes/site-navigation.html`](_includes/site-navigation.html). Copy it
unchanged between the marker comments on all public pages except the homepage and forwarding pages; the website-data
`--check` command rejects missing or drifting copies. The shared header stylesheet
`navigation.css` imports `design-system.css` on pages with the shared header. Use its prefixed
tokens and opt-in components for new pages. See the
[design direction](../docs/website/design-direction.md). The separate
[`scripts/check-website-links.py`](../scripts/check-website-links.py) check
validates local files and fragments.

Editing: change the relevant HTML page and push to `main`; CI deploys the whole
directory recursively (see [`DEPLOY.md`](DEPLOY.md)). The deployed folder stays
self-contained and makes no third-party asset requests. Because production is
mounted at `/token-economy/`, preview the same path locally:

```bash
preview_root="$(mktemp -d)"
ln -s "$PWD/website" "$preview_root/token-economy"
python3 -m http.server 8080 --directory "$preview_root"
# → http://localhost:8080/token-economy/
```

Generated-data sections intentionally show a visible fallback under `file://`.

The provider availability page is a deterministic contract example rather
than live telemetry. It mirrors `ProviderAvailabilitySnapshot`: provider/CLI
probe state, independently named observed quota windows, explicitly inferred
projections, freshness, warning state, and decision-time cost coverage. It
must not imply that the library selects a route.

## Model table and navigation

The library guide’s five-column model table orders entries by verified publication date, newest
first. Unknown dates follow dated entries; deprecated models appear only inside
the collapsed archive. Release dates come from the price catalog's explicit
`releaseDate` / `releaseDateSource` metadata, never from price validity periods.

Status controls separate routing permission from provisional evidence. Their
expandable rows show supported reasoning levels, policy routes, task-study
links, dated external scores with benchmark versions, and qualification gaps.
External scores do not replace compatibility scores or establish local route
qualification. The generator only attaches a task's headline outcome to its
primary recommended model, not to its separately listed alternatives.

Navigation uses button disclosures with native first-click links. Escape,
focus leaving the menu, outside clicks, route changes, and viewport changes
close the relevant menu. Async landing-page data announces completion through
`site:content-ready`; anchor restoration stops after content settles or the
reader starts scrolling. New delayed-content pages should use the same event
and `data-pending-content` marker.

Public text follows the Voice writing-rules `public-docs` and
`technical-reference` profiles: lead with the reader's task, keep evidence and
qualification limits beside results, and move source-maintenance details out
of introductory copy. Lexical scans alone do not establish editorial quality.

## Prices

[Prices](index.html#prices) uses the dated catalogue in [price-history.json](data/price-history.json).

## Complexity and model assessments

`task-complexity/` documents intake sources, policy anchors, AGT import, historical coverage and held-out evaluation. Its three C# downloads are compiled against the local source; the API reader requires a host-supplied AGT URL and task key. September audit evidence is anonymized in `docs/analyses/agt-*-2026-09-12.*`.

Model assessments are maintained in `docs/analyses/model-assessments-2026-09-12.json`; the website generator joins them to benchmark records with original scales, source type, harness and uncertainty. Research notes are in `docs/model-empirical-research-2026-09-12.md`.

## Code review

`code-review/` is the dedicated review-capability guide. The generator projects every
`BenchmarkCapabilityClass.CodeReview` measurement into `data/code-review.json` and
checks that its ID belongs to one documented study in
`docs/analyses/code-review-studies-2026-09-12.json`. Study summaries carry no duplicate
score fields. Precision, known-issue coverage and internal configurations retain
their original protocol and units; Kodus ratios remain on the 0–1 scale.

The feed also includes the committed Quality Studio operational report, with
fixtures excluded and unavailable qualification visible. `api/review-benchmarks.cs`
and `api/quality-studio-drop.cs` are compiled, read-only examples. Native Quality
Studio `quality-run-report.v1` exports remain a separate contract from Token
Economy's review-run drop. Research and integration limits are documented in
`docs/code-review-research-2026-09-12.md` and the public guide.


## Ecosystem link

The up arrow means one level up to the parent Agent Orchestrator site.

The shared header places an up arrow and `agent-orc` beside GitHub. The
label stays the same at every width. `family-navigation.css?v=3` implements
`family-link-v3` and is kept byte-identical to Runner's local copy. The link
inherits the header font and uses a transparent surface without a border.
Its accessible name is `agent-orc · Agent Orchestrator`. It opens the Agent Orchestrator home page in the same tab.

At 360 pixels and below, the product mark and gaps become smaller and GitHub
remains available in the More menu. The product name, menu button and back
link stay in one row with the existing content gutters.

Maintain the [Marketing Studio contract](https://github.com/RobertMischke/agent-studio-marketing/blob/main/02-produktname/dachmarke-und-produktseiten-header.md) when changing
the link, its shared styles or adoption status. Copy the canonical header into
all pages with the shared header and run the existing website data/link checks. Check small and wide
viewports, both themes, keyboard menus and deep-link alignment after height changes.

## Long-context cost

[Run cost](index.html#cost) projects session costs from the checked preset
catalogue and today's rates. See [method and scenario findings](../docs/context-cost-explorer.md).
Run `node scripts/test-context-cost.mjs` to exercise the session chart.

## Human-friendly language

[`human-friendly-language/`](human-friendly-language/) reads
`data/language-capabilities.json`, generated from the language catalogue and
text-work priors. It presents model/language/effort scores, dated provenance,
primary studies, and cost per quality point without replacing unknowns with
zero. The task-study and language pages share `evidence-page.css` tokens and
components. Install the Python schema tools before generating website data:

```bash
python3 -m pip install -r scripts/requirements-language.txt
python3 scripts/generate-website-data.py
python3 scripts/generate-website-data.py --check
node scripts/test-language-page.mjs /absolute/path/to/results
```

The browser check needs Node 22+ and Chromium (`CHROME_PATH` may specify it). On Linux, `node scripts/check-website.mjs` installs the pinned Chromium headless shell and Python schema tools when missing.
See the [intake guide](../docs/human-friendly-language.md) for the importer.

## Benchmark evidence

[Explore](index.html#explore) and [Finder](index.html#finder) read the generated
projection of [cost-frontier.json](data/cost-frontier.json). A board bookmark
such as `?board=chart` now selects the cost and score axes for that benchmark.
It joins curated Cost Frontier evidence, dated list prices, release posts and the
editorial/interaction catalog in `src/TokenEconomy/catalog/cost-frontier-metadata.json`.
Benchmark cost kinds use `measured`, `chartRead`, and `estimated` throughout the
catalog, generated data, and page. External models retain their lab-specific
vendor codes in metadata; the chart groups those labs under “Other labs.”
The catalog's `lifecycleStatus` selects current models before generation. The
generator checks that every Cost Frontier row is selected once, rejects superseded rows, and
requires each current model on a chart or in a documented gap list. Rows of
superseded models stay in the catalogue but never reach the page. `boardSuccessors` in the metadata, also published in `data/cost-frontier.json`, maps a predecessor key to its successor: the predecessor's priced rows leave a board only when the successor's best row there scores at least as high as the predecessor's best row (`succeeded_on_board` in `scripts/generate-website-data.py`), score-only rows stay, and `current` omits the predecessor. A board with `projectionSnapshot` shows one dated view of a changing scale such as Elo. With `projectionSince`, it shows the latest row per model and setting published from that date through the snapshot, so a rating unchanged since an earlier snapshot keeps its first observation. Eight
categories, 16 insights, ten missions and current release posts are included.

[Effort data](data/effort-dial.json) is written by `tools/EffortDialSiteData`
from the library's `EffortDial`. See [the effort guide](../docs/effort-dial.md).
Run `node scripts/test-cost-frontier-dial.mjs` to check the target percentage
and the successor exceptions. Refresh boards monthly and after releases using
the [source-specific methods](../docs/benchmarks-research.md).

## Public routes and previews

Use the homepage fragments above in new links. Forwarding pages stay out of
the sitemap. The link checker verifies their canonical URL. The browser checks
exercise the redirects under the production prefix.

Every indexable HTML page has a canonical URL in `sitemap.xml`. Keep page titles,
descriptions and local `social/*.png` previews in sync when editing a page.
The link check verifies sitemap membership and the 100,000-byte image budget.
Guides display the latest catalogue verification in a `time[data-price-verified]`
element. Website data generation updates those dates from the same price snapshot
as the Prices view. Study dates and example decision times remain local to the evidence.

For a whole-site browser audit, run `python3 scripts/audit-website.py` with
`--chrome` pointing to Chromium, `--axe` pointing to a local axe-core 4.x
`axe.min.js`, and `--output` pointing to an evidence directory. The authoring
environment needs Python Playwright. The audit serves the site at its production
prefix, opens a fresh browser context per route and viewport, and writes
`page-budgets.json` plus four pages of screenshots. Its exit code is nonzero
on a budget, keyboard, accessibility, or request failure.
