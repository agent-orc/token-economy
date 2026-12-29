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

The root URL and `#finder` open Feature work at the Strong target. Choose a task or
target to update the address, for example `#finder?task=reasoning&quality=hard`.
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
the detailed pages, then writes a SHA-256 content prefix into each homepage
script and stylesheet URL. Commit the generated data and updated `index.html`.
`python3 scripts/generate-website-data.py --check` rejects stale data and hashes.
Use `node scripts/test-homepage.mjs` to check the views at desktop and phone
widths, including price and ranking parity with [the detailed finder](finder/).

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

## Decision evidence

[Benchmark coverage](research/) uses the same ranking module as the finder. Its counts use Balanced, Any API and no price limit. [Review findings and follow-up sources](../docs/website/decision-review-2026-12-16.md) record the December snapshot.

The [C# example](finder/#library) exports the rows in the selected access scope, the benchmark threshold, budget and cost units. The example applies the finder policy and calls `ModelPriceCatalog.ComputeCost` separately to price sample token usage. The download contains public evidence only.

## Model finder

The [finder](finder/) compares current Atlas configurations on the external board assigned to the selected task. The [mapping policy](finder/policy.json) defines the task IDs, reasons, cost units and quality bars. “How the ranking works” renders the same data. The finder uses every model in the Atlas `models` object and joins its score-only rows, creative boards and effort-dial cost estimates in the browser. A predecessor listed in `boardSuccessors` loses its priced rows on a board only when its successor's best row there scores at least as high as its own best row, as on the Atlas boards. Score-only rows stay. Opus 5.6 replaces Opus 5.5 on Terminal-Bench 4.1. Both stay on GDPval-AA, where Opus 5.5 leads. Below the results, “Not measured on this benchmark” lists models in the Atlas `current` lineup without a score on the selected board. Access, budget and quality filters do not affect this list.

The URL accepts `task` (default `feature-logic`), `difficulty` (`easy`, `normal`, or `hard`, default `normal`), `access` (default `any`, or a selectable CLI ID `claude-code`, `codex`, `antigravity`, or vendor `anthropic`, `openai`, `google`), optional nonnegative USD `budget` per task, and `tasks` per month (blank by default to omit monthly estimates). Unknown menu values use the default. The URL updates when a field changes.

The best current score on the board sets the easy and normal bars at 80% and 90% of that score. Hard allows a three-point gap in native units. The winner minimizes cost among generally available configurations meeting the bar, access and budget. The three targets are Economical, Balanced and Near best. The shortlist shows the cheapest qualifying setting for each of up to three distinct models, ordered by price. A second list ranks up to three unpriced models by score. The evidence disclosure includes other settings and restricted rows. API inventory can include test-only entries. CLI filters exclude them. Equal scores prefer lower cost and equal costs prefer higher scores. The last tie-break is the evidence row ID. A score-only row can be strongest or set the bar. If no eligible priced row clears the bar, the finder gives the reason. Pass-rate boards divide attempt cost by success fraction. Other priced boards use the published per-task figure, labelled on the result. The monthly estimate multiplies the unrounded figure by volume.

The [old calculator](calculator/) forwards to the finder. A saved workload opens the monthly bill detail at `#bill` and preserves the query. The bill accepts optional `model` (current catalogue ID, otherwise follows the winner or, without a price limit, the leading unpriced qualifier), `preset` (a card type in token-usage.json or the default `custom`), `input` and `output` tokens per task (defaults 100,000 and 10,000), `cached` percent (default 50, up to two decimals) and optional `prompt` tokens per request. The optional `units` field defaults to `task`. With `units=monthly`, input and output are monthly totals, volume is one for the bill, and a tiered tariff requires an explicit per-request `prompt`. Task presets apply in per-task mode. Counts are integers from zero through one billion. Measured presets use their median token count, round 10% to output and assume a 16,000-token prompt. The former chart, benchmark floor and effort parameters have been replaced by the finder selection.

The bill reads `models[].lifecycleStatus` from `data/price-history.json`. This field copies the catalogue’s `current` or `superseded` value and is null for unclassified listings. Every current catalogue model is available for billing, including models without an Atlas result. The bill uses the price effective when the link is opened. Cache reads round to whole tokens, half up. In per-task mode an empty prompt uses input tokens for tier selection. Cache writes are zero. Monthly spend equals the per-task `ModelPriceCatalog.ComputeCost` total times volume. A saved model outside the current inventory displays an unavailable bill.

When adding a benchmark result, add its setup or corpus, fixture, raw JSON, and
derived report or capability record first, then run `python
scripts/generate-website-data.py`. The browser renders the resulting table; do
not add result rows to `benchmarks/index.html` by hand. Follow the
[end-to-end benchmark methodology](../benchmarks/README.md) for fixture and
oracle requirements, execution, immutable artifacts, statistics, and the full
publication checklist.
The canonical copied header is
[`_includes/site-navigation.html`](_includes/site-navigation.html). Copy it
unchanged between the marker comments on all public pages except the homepage; the website-data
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

The five-column model table orders entries by verified publication date, newest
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

## Price history

`price-history/` opens with the fixed-request comparison. Its tariff chart initially selects models with a change in standard input or output rate through the latest verification date. Provider and model selectors also cover the full catalog. Each step runs only through its recorded period or the snapshot date. Diamonds mark independently sourced release dates. The table and CSV reflect the same selection and token direction. The collapsed change log includes future periods, cache rates, tiers, original sources and the existing `#price-{modelId}` links. The dated snapshot retains the fixed-workload subscription comparison.

The generator projects the original `models[].history` from the price catalog and adds `capabilityHistory` to `data/price-history.json`. Its `benchmarkId`, name, unit, methodology URL and token usage identify a single comparison. Each point references a published benchmark result by ID and URL and the model's applicable tariff by `priceValidFrom`. Choose the highest positive Terminal-Bench 2.1 / Artificial Analysis score published by that date among released catalog models, breaking ties by model ID then result ID. Recompute on publication, release and price boundaries. Price one request of 100,000 fresh input and 20,000 output tokens with no cache, then divide USD by the score on its 0–100 scale. The CSV preserves both request USD and USD per point. The comparison table pairs each leader’s score with the same fixed request. The optional chart plots request prices. A missing tariff gives null costs and a gap in the line. This estimates a fixed workload at list price. The underlying score and rate remain available beside the chart.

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

## Long-context cost explorer

`context-cost/` forecasts session costs from dated `price-history.json` and the
checked `context-cost.json` projection of the evidence/preset catalogue. It has
no external runtime dependencies. See [method and scenario findings](../docs/context-cost-explorer.md).
The pure library API is `ContextSessionCost.Forecast`. Run the C#/browser parity
and page smoke check with `JOB_RESULTS_DIR=/absolute/results node scripts/test-context-cost.mjs`
(Node 22, .NET 10, Chromium; optionally set `CHROME_PATH`). Screenshots cover both
themes at 390 and 1440 pixels. Unknown quota/success/TTL values stay explicit;
reasoning levels do not imply invented token multipliers.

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

## Benchmark Atlas

The stable entry point is `cost-frontier/`. The initial board is Terminal-Bench 4.1. Use `?board=chart` to open Chartography, for example. The Atlas combines access restrictions from the price catalogue and benchmark snapshot. On pass-rate boards, the budget, chart, picks and table use spend per trial divided by the fraction solved. ExtractBench Pro converts page spend to document spend using 2,622 pages per 100 documents. Chart-read costs retain their approximate status. Boards with ratings, indices, partial credit or only token-price estimates display the original units and explain the missing solved-task cost. The Quality dial at `cost-frontier/#mix` displays projected ranges for accepted tasks or the explicitly labelled creative proxy.

`cost-frontier/` is the interactive benchmark atlas. It fetches
`data/cost-frontier.json` and makes no third-party requests. The generated file
joins curated Cost Frontier evidence, dated list prices, release posts and the
editorial/interaction catalog in `src/TokenEconomy/catalog/cost-frontier-metadata.json`.
Benchmark cost kinds use `measured`, `chartRead`, and `estimated` throughout the
catalog, generated data, and page. External models retain their lab-specific
vendor codes in metadata; the chart groups those labs under “Other labs.”
The catalog's `lifecycleStatus` selects current models before generation. The
generator checks that every Cost Frontier row is selected once, rejects superseded rows, and
requires each current model on a chart or in a documented gap list. Rows of
superseded models stay in the catalogue but never reach the page. `boardSuccessors` in the metadata, also published in `data/cost-frontier.json`, maps a predecessor key to its successor: the predecessor's priced rows leave a board only when the successor's best row there scores at least as high as the predecessor's best row (`succeeded_on_board` in `scripts/generate-website-data.py`), score-only rows stay, and `current` omits the predecessor. A board with `projectionSnapshot` shows one dated view of a changing scale such as Elo. With `projectionSince`, it shows the latest row per model and setting published from that date through the snapshot, so a rating unchanged since an earlier snapshot keeps its first observation. Eight
categories, 16 insights, ten missions and current release posts are included.
The Quality dial and Effort ladders tabs (`dial.js`, `dial.css`) read
`data/effort-dial.json`, written by `tools/EffortDialSiteData` from the
library's `EffortDial`; see [docs/effort-dial.md](../docs/effort-dial.md#on-the-website-te-84).
Run `JOB_RESULTS_DIR=/absolute/results node scripts/test-cost-frontier-dial.mjs`
for the browser check and desktop and phone screenshots. Refresh live boards monthly and after model or board
releases using the source-specific methods in `docs/benchmarks-research.md`.
Run `python3 scripts/generate-website-data.py` after a catalog change and
`python3 scripts/generate-website-data.py --check` before publishing. The
canonical header is copied from `_includes/site-navigation.html` into every
page except the homepage, which renders the same links in its own header.

## Models explorer

[`models/`](models/) lists every model in `data/price-history.json`, including
restricted and historical entries. It resolves base USD rates per million tokens
at the catalogue snapshot, with each tariff’s own verification date. An omitted
cache-read rate uses the input rate, as on the price history page. Availability
describes catalogue routing status, including explicit test-only pins.
Effort levels and cost classes come from `model-efficiency-matrix.json`.

Choose a benchmark to compare each model’s highest reported score and its cost
at that same setting. Equal scores prefer the lower measured cost. “Measured
only” requires that setting to have a measured cost on the chosen board.
The second score is Terminal-Bench 4.1, or Intelligence Index v5 when Terminal-Bench
4.1 is selected. Units and evidence stay with their respective boards.
The page reads historical benchmark cells from `model-benchmark-matrix.json`,
the newer ARC snapshot from the efficiency matrix, and leaderboard rows from
`cost-frontier.json`. Its `modelIds` object maps frontier keys to canonical IDs.
Each `scoreOnlyEvidence` record supplies its canonical `modelId` and `setting`.
External competitors without a price-catalogue entry stay on the Cost Frontier in the standalone catalogue.

Finder evidence links use `board` and repeated `observation` parameters containing stable
observation IDs in display order. They carry the finder task, quality, access, budget,
volume and bill parameters for the return link. Models resolves the IDs within the
named board using the finder evidence and cost units, including score-only and creative
observations and models without a tariff. A missing ID remains visible as an unavailable
observation. Open the highest-score catalogue using the separate link. Existing model-ID
`compare` URLs continue to open the standalone comparison.

The default URL orders Terminal-Bench 4.1 configurations by ascending USD per solved task.
A headline compares generally selectable settings at or above 90% of the best selectable score in the filtered catalogue. Opening the Frontier filter, more columns, filters, row evidence, a download or a comparison loads the historical matrix, policy and projected fleet ranges. Expanded rows show expected USD per accepted task by work class and effort when available. Linked views load their required evidence on entry.
New shared URLs include the board, sort key and direction. Older query strings that omit these fields retain their Intelligence Index v5, score and descending defaults. Copy the address to share the current view. Query parameters are
`frontier=1`, `selectable=1`, `scored=1`, `columns=all`, `q`, `provider`, `availability`, `costClass`, `measured=1`, `board`, `sort` and
`dir=asc|desc`. Repeat `open` and `compare` with canonical model IDs to restore
expanded evidence and up to four selections in order. `view=charts|table` opens
the comparison. Filtering retains comparisons. CSV and JSON download the
matching rows in their displayed order, including units, settings and source
links. Task-board exports include the original cost column alongside the solved-task cost. Missing values appear as “not measured” in the page and CSV, and as
`null` in JSON.

## Public routes and previews

The shared header links to `/token-economy/#finder`, `#explore`, `#models`,
`#prices`, `#how` and `api/`. The standalone `finder/`, `cost-frontier/`, `models/`
and `price-history/` pages still accept their existing bookmarks and parameters.
The former `model-benchmarks/` landing page redirects to
`models/` with an immediate meta refresh, canonical URL and ordinary link.
For existing comparison URLs, the redirect forwards the full query and fragment
to `models/benchmark-detail.html`. This Models worksheet retains the original
`benchmark`, `reference`, `referenceEffort`, `compare` and `compareEffort`
parameters and assessment anchors. Catalogue evidence links open it directly.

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
`page-budgets.json` plus five pages of screenshots. Its exit code is nonzero
on a budget, keyboard, accessibility, or request failure.
