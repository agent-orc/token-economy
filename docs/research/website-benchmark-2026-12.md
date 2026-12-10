---
tags: [token-economy, observation, evidence, decision]
taggingStatus: tagged
---

# Website benchmark · December 2026

**Decision for the next rounds:** deliver a shareable model tariff, make freshness and availability legible at the point of decision, then make the calculator's cheapest usable result explicit. Keep the dated price periods, evidence links and open exports. They let a visitor audit an answer after the decision.

- **Baseline.** Token Economy `website/` from main and origin/main at `7a00314251918d0b47843a9f725b50d0b31e79ba` (TE-94), checked 2026-12-10. The deployed Home, Models, Calculator and Price History HTML matched this commit byte for byte. Inventory, screenshots and scores use the main checkout served at the production URL prefix. The deployed price data was newer, so deployment observations are shown below as a spot check. [Public home, 2026-12-10][TE] [Main snapshot][TE-BASE]
- **Comparison set.** Seven public sites covering independent benchmarking, a model marketplace, first-party tariffs and a workload calculator. Selection reflects the diversity of the visitor tasks. It makes no claim about traffic rank. Dates and cost figures below are observations as of **2026-12-10**, in USD where applicable.
- **Evidence boundaries.** One clean Chromium visit per page and width in light preference, with anonymous cookies, no cache warm-up, no scroll and no throttling. Bytes sum response headers and encoded bodies on completed HTTP requests. They include data and third parties and exclude browser cache hits, wire framing and future interactions. Local HTTP is uncompressed. Public loads use a 4.5-second observation window after DOM ready and local loads use network idle. Compare sizes as cold-load observations with these caveats. They are neither full-site totals nor repeatable latency rankings. The screenshot records the initial viewport, 1280 × 900 or 390 × 844.

## Three visitor questions

No visitor-query analytics were available. These are proxies for the lookup, decision and audit jobs exposed by the home navigation. The same requests and units apply to every site, including provider pages whose scope excludes the target.

1. **Q1 · What is the standard text API list price for Claude Sonnet 4.5 per million input and output tokens?** Record the pair, and keep it distinct from a reseller endpoint, effective paid amount, cache rate or eligibility to buy. A named-model result or provider row counts, whether the model is current or historical.
2. **Q2 · Which text model is cheapest for a month with 1,000 calls, 10,000 input and 2,000 output tokens per call?** That's 10M input and 2M output tokens. Use standard on-demand rates, 0% cache, no batch, no tools, no score floor and no introductory credits. Report the scope of the ranking, and distinguish a raw price leader from an available model. Simple arithmetic is `10 × input + 2 × output` when no tier applies. A different usage blend, a single price sort or a fixed benchmark workload earns partial credit.
3. **Q3 · Did the named model's standard input and output tariffs change since release, and when?** Look for date range, values and publisher. A single recorded period is an informative observation about coverage. Claiming an unchanged price outside that range would require evidence. Marketplace and publisher histories answer different billing questions.

Start at the recorded landing URL and follow on-site search and links. Section anchors and recorded detail URLs are included so the operator can repeat the journeys. Answer speed uses steps to a usable result and the need for external arithmetic or authentication. It does not use a stopwatch or the page-weight measurement.

## Token Economy inventory

Each row is one public HTML entry point from `website/`. The shared navigation include is a fragment. JSON, example source files, robots, sitemap and image assets are supporting files. The redirect row was opened at its original path and the screenshot shows the destination. The 404 document was opened at its file path, which exercises the layout separately from the deployed server's error routing.

**Reading the inventory.** Data names are relative to [`website/data/`](../../website/data/) and indicate automatically loaded data unless marked otherwise. “Price stamp” is the rendered catalogue verification date **2026-11-17**, 23 calendar days before the audit. It gives the date of the catalogue-wide snapshot. Individual tariffs, evidence dates and file generation dates can differ. The layout check means the expected heading/content rendered with zero document overflow and no failed network requests or page errors in the recorded load. Scrollable tables inside their own region are expected. The three visitor tasks were then exercised at both widths through their normal controls or the calculator's supported URL.

| Route | Question answered | Data and freshness | Transferred bytes 1280 / 390 | Layout and screenshots |
| --- | --- | --- | ---: | --- |
| `/` | Where can I compare capability and cost, estimate a workload, or audit a tariff? | `cost-frontier` (tab-specific benchmark source date, default 2026-11-17), `price-history` (price stamp), `routing-policy` (change list, revision 2026-12-08). | 380,724 / 380,724 | Pass / pass · [1280](website-benchmark-2026-12/home-1280.png) · [390](website-benchmark-2026-12/home-390.png) |
| `/models/` | What is the price, supported status and available measured evidence for this model? | `price-history`, `model-efficiency-matrix` (as of 2026-11-17), `model-benchmark-matrix` (as of 2026-10-04), `cost-frontier` (metadata as of 2026-11-01). Price stamp and row checked dates. | 988,922 / 988,922 | Pass / pass · [1280](website-benchmark-2026-12/models-1280.png) · [390](website-benchmark-2026-12/models-390.png) |
| `/calculator/` | What will my workload cost monthly, and which options pass my evidence floor? | `price-history`, `token-usage`, `model-efficiency-matrix`. Price stamp and selected tariff date/source. Preset note cites the usage sample, whose JSON was generated 2026-11-17. | 560,171 / 560,171 | Pass / pass · [1280](website-benchmark-2026-12/calculator-1280.png) · [390](website-benchmark-2026-12/calculator-390.png) |
| `/price-history/` | What rates applied on a date, which changed, and which evidence supports them? | `price-history`. Price stamp and per-period effective/checked dates with source links. | 163,931 / 163,931 | Pass / pass · [1280](website-benchmark-2026-12/price-history-1280.png) · [390](website-benchmark-2026-12/price-history-390.png) |
| `/api/` | How do I use the .NET library for pricing, evidence and routing? | Static reference and examples. Price stamp. | 84,938 / 84,938 | Pass / pass · [1280](website-benchmark-2026-12/api-1280.png) · [390](website-benchmark-2026-12/api-390.png) |
| `/benchmarks/` | How did controlled local runs measure outcomes and costs? | `benchmarks`. Price stamp, per-run times and “Generated 2026-11-17 UTC.” | 198,824 / 198,824 | Pass / pass · [1280](website-benchmark-2026-12/benchmarks-1280.png) · [390](website-benchmark-2026-12/benchmarks-390.png) |
| `/cap-forecast/` | What would a task quota forecast tell an operator? | Static proposal. Price stamp, plan dated 2026-07-11 and explicitly illustrative calibration dates. | 43,916 / 43,916 | Pass / pass · [1280](website-benchmark-2026-12/cap-forecast-1280.png) · [390](website-benchmark-2026-12/cap-forecast-390.png) |
| `/cap-forecast/architecture.html` | What owns the forecast, operational data and public explanation? | Static design. Price stamp. | 43,969 / 43,969 | Pass / pass · [1280](website-benchmark-2026-12/cap-forecast-architecture-1280.png) · [390](website-benchmark-2026-12/cap-forecast-architecture-390.png) |
| `/cap-forecast/data-plan.html` | How could paired usage and quota observations support calibration? | Static design. Price stamp and handoff update dated 2026-07-12. | 47,751 / 47,751 | Pass / pass · [1280](website-benchmark-2026-12/cap-forecast-data-plan-1280.png) · [390](website-benchmark-2026-12/cap-forecast-data-plan-390.png) |
| `/cap-forecast/forecast-v1.html` | What estimator and uncertainty would the first forecast expose? | Static design. Price stamp and illustrative 2026-07-10 calibration examples. | 46,584 / 46,584 | Pass / pass · [1280](website-benchmark-2026-12/cap-forecast-forecast-v1-1280.png) · [390](website-benchmark-2026-12/cap-forecast-forecast-v1-390.png) |
| `/cap-forecast/problem.html` | What can a rounded plan-quota snapshot establish? | Static problem definition. Price stamp. | 41,887 / 41,887 | Pass / pass · [1280](website-benchmark-2026-12/cap-forecast-problem-1280.png) · [390](website-benchmark-2026-12/cap-forecast-problem-390.png) |
| `/cap-forecast/slices.html` | What sequence would validate and deliver the quota work? | Static plan. Price stamp. | 44,996 / 44,996 | Pass / pass · [1280](website-benchmark-2026-12/cap-forecast-slices-1280.png) · [390](website-benchmark-2026-12/cap-forecast-slices-390.png) |
| `/code-review/` | How well did models find actionable code issues in the measured studies? | `code-review` (as of 2026-10-04). Price stamp and study publication or snapshot dates such as 2026-09-04 and 2026-09-12. | 146,695 / 146,695 | Pass / pass · [1280](website-benchmark-2026-12/code-review-1280.png) · [390](website-benchmark-2026-12/code-review-390.png) |
| `/context-cost/` | How do context growth, replay, caching and resets affect cost? | `context-cost` (scenario date 2026-09-18), `price-history`. Price stamp and selected tariff’s effective and checked dates. | 183,373 / 183,373 | Pass / pass · [1280](website-benchmark-2026-12/context-cost-1280.png) · [390](website-benchmark-2026-12/context-cost-390.png) |
| `/cost-frontier/` | Which model/effort gives sufficient capability at lowest measured cost? | `cost-frontier` (metadata as of 2026-11-01), `effort-dial` on interaction only (as of 2026-11-27). Price stamp and individual evidence dates. | 331,580 / 331,580 | Pass / pass · [1280](website-benchmark-2026-12/cost-frontier-1280.png) · [390](website-benchmark-2026-12/cost-frontier-390.png) |
| `/evidence/agent-studio-usage/` | How many tokens did the retained Agent Studio runs use? | `token-usage`. Price stamp and source observations 2026-07-11, 2026-07-25 and 2026-08-10. | 88,906 / 88,906 | Pass / pass · [1280](website-benchmark-2026-12/evidence-agent-studio-usage-1280.png) · [390](website-benchmark-2026-12/evidence-agent-studio-usage-390.png) |
| `/human-friendly-language/` | What evidence supports measuring clear writing and its cost? | `language-capabilities`. Price stamp, “Evidence reviewed through 2026-11-01” and source-level dates. | 119,324 / 119,324 | Pass / pass · [1280](website-benchmark-2026-12/human-friendly-language-1280.png) · [390](website-benchmark-2026-12/human-friendly-language-390.png) |
| `/library.html` | How do I install and integrate the library and interpret its data? | `model-efficiency-matrix`, `price-history`, `benchmarks`, `token-usage`. Price stamp, model and controlled-run dates, and run time next to usage evidence. | 744,874 / 744,874 | Pass / pass · [1280](website-benchmark-2026-12/library-1280.png) · [390](website-benchmark-2026-12/library-390.png) |
| `/model-benchmarks/` | Where did the previous models/benchmarks entry point go? | Redirect to Models. Same four data files and dates as Models after redirect. | 995,401 / 995,401 | Pass / pass · [1280](website-benchmark-2026-12/model-benchmarks-1280.png) · [390](website-benchmark-2026-12/model-benchmarks-390.png) |
| `/models/benchmark-detail.html` | Which effort settings and scores can I compare within one benchmark version? | `model-benchmark-matrix` (as of 2026-10-04). “Benchmark evidence · Reviewed 2026-09-25” in the default view, price stamp and date per evidence row. | 349,991 / 349,991 | Pass / pass · [1280](website-benchmark-2026-12/models-benchmark-detail-1280.png) · [390](website-benchmark-2026-12/models-benchmark-detail-390.png) |
| `/provider-quota-dashboard/` | How should I interpret a time-bounded provider quota decision snapshot? | Inline example. Price stamp and decision time 2026-08-02 12:00 UTC. | 44,384 / 44,384 | Pass / pass · [1280](website-benchmark-2026-12/provider-quota-dashboard-1280.png) · [390](website-benchmark-2026-12/provider-quota-dashboard-390.png) |
| `/routing-policy/` | Which model roles and guardrails does the reviewed routing policy define? | `routing-policy` (JSON policy and evidence date 2026-12-08) and `task-class-recommendations`. Rendered framing still reads “Policy revision · 25 September 2026”; price stamp also shown. | 174,206 / 174,206 | Pass / pass · [1280](website-benchmark-2026-12/routing-policy-1280.png) · [390](website-benchmark-2026-12/routing-policy-390.png) |
| `/task-class-routing/` | What reasoning level and model should I start with by task class? | `task-class-recommendations`. Rationale version 2026-09-25, individually dated tariff examples and price stamp. | 130,907 / 130,907 | Pass / pass · [1280](website-benchmark-2026-12/task-class-routing-1280.png) · [390](website-benchmark-2026-12/task-class-routing-390.png) |
| `/task-complexity/` | How can I estimate risk and difficulty with retained intake evidence? | Static article and downloadable examples. Price stamp and September 2026 archive audit described in text. | 59,904 / 59,904 | Pass / pass · [1280](website-benchmark-2026-12/task-complexity-1280.png) · [390](website-benchmark-2026-12/task-complexity-390.png) |
| `/404.html` | How do I recover from a missing page? | Static fallback. No freshness line. | 33,838 / 33,838 | Pass / pass · [1280](website-benchmark-2026-12/404-1280.png) · [390](website-benchmark-2026-12/404-390.png) |

### Quick accessibility check

Used the repository's Chromium/Playwright setup and the WCAG A/AA tags from `scripts/audit-website.py`, with local axe-core 4.14.1 and its best-practice rules. On all 25 entry points at both widths, Tab reached the skip link first and Enter moved focus to `main-content`. The next focus path from page entry ran through the brand and navigation in visible order. Each destination exposed a main landmark. The shared ecosystem link raised `label-content-name-mismatch` on all 25 entries. Cost Frontier also raised `heading-order` and `region`. Price History's chart Tab check stopped twice at the same price-period label before the release point.

Axe reported no definite contrast violation in the main-checkout sample. It did return contrast cases needing manual review, including 30/28 elements on Home, 72/72 on Calculator, 26/22 on Price History and 66/556 on Library at desktop/mobile. Gradient, SVG and scrolled-table contrast in those cases remains unverified. This check covers the first 10 focus stops, the skip target and the sampled price chart path. It does not establish full keyboard parity, live-region announcements, screen-reader results, high contrast, zoom or dark-theme conformance.

### Observed answers on the baseline

- **Q1.** Home → Models → search “Claude Sonnet 4.5” gives **$3 input / $15 output / $0.30 cache read** per 1M. Evidence expands the effective date (2025-09-29), row check (2026-09-29) and sources. The row says “unsupported” without an adjacent explanation of what catalogue availability means. The query and expanded state reopen from the URL. [Models result, 2026-12-10][TE-M]
- **Q2.** Calculator → Custom workload with the stated inputs ranks **Claude Haiku 5.5 and GPT-6 Luna at $2.00/month each** in this snapshot. Both were displayed at the quoted estimate. The ranking is tariff-based. The calculator offers benchmark/effort gating and a selected model breakdown, but the result gives no eligibility breakdown for real-world availability. [Calculator scenario, 2026-12-10][TE-C]
- **Q3.** Price History → Claude Sonnet 4.5 → Table shows a $3 input period from 2025-09-29 through the displayed cutoff 2026-11-17. Switching to Output checks the $15 series against the same catalogue period. The source log separates the period from the release marker and records the row-level check on 2026-09-29. There is one observed period. The model/series/view selection leaves the URL unchanged, though CSV preserves displayed rows. [Price History, 2026-12-10][TE-H] [Main snapshot][TE-BASE]
- **Deployment spot check.** The live catalogue had 44 priced models and 66 periods through 2026-12-10, compared with 42 and 55 through 2026-11-17 on main. In a separate desktop run, the Q1 rates, row check date and Q2 tie matched the local results. The live Q3 table showed the same single observed $3/$15 period with the newer through date. [Public models, 2026-12-10][TE-M] [Public calculator, 2026-12-10][TE-C] [Public history, 2026-12-10][TE-H] [Public price data, 2026-12-10][TE-D] [Main snapshot][TE-BASE]

## Public comparison

Cold anonymous Chromium runs used the empty browser profile and capture window described above. Weight is the desktop/mobile pair in bytes. Keyboard and mobile grades refer to the entry pages below. Extra destination measurements identify the page where the answer lives. “Observed” and “found” refer to the cited surfaces and journeys, including options visible without login.

### Artificial Analysis · independent benchmark comparison

- **Q1.** The comparison page leads with benchmark and price summaries. The Sonnet detail puts **$3 / $15 per 1M** with a cache discount beside context, latency and speed. It provides more real inference metrics in one place than the Token Economy tariff row. Token Economy makes effective and checked dates easier to audit. [Comparison, 2026-12-10][AA] [Sonnet detail, 2026-12-10][AA-M] [Methodology, 2026-12-10][AA-S]
- **Q2/Q3.** Cost per Intelligence Index task and blended-price charts work for the site's selected mix and measured benchmark tasks. The method identifies current provider-listed prices and describes how it weights token usage. The reviewed comparison/detail surfaces exposed no custom monthly workload ranking or dated list-price periods for this model. Token Economy directly serves both workflows. [Comparison, 2026-12-10][AA] [Sonnet detail, 2026-12-10][AA-M] [Methodology, 2026-12-10][AA-S]
- **Trust and reuse.** The model URL and benchmark methodology are public. The “Updated” label in the overview is less specific than a verification date beside the named tariff. A data API is documented and requires an account/key. [Comparison, 2026-12-10][AA] [Sonnet detail, 2026-12-10][AA-M] [API reference, 2026-12-10][AA-D]
- **Delivery.** Entry weight **1,663,570 / 1,664,011**, Sonnet detail **1,685,745 desktop**. The 390 px summaries stack without document overflow. Desktop axe reported 18 unnamed buttons and 87 contrast failures. The mobile logo link was unnamed. [Comparison, 2026-12-10][AA] [Sonnet detail, 2026-12-10][AA-M]

### OpenRouter · routing marketplace

- **Q1.** Models → search → Sonnet detail gives **$3 / $15 per 1M** near the heading. The Providers and Pricing sections distinguish marketplace providers, in-region endpoints and effective paid rates. This answers “which endpoint can I buy?” more directly than the Token Economy catalogue. On Token Economy, the dated direct-vendor tariff remains the more explicit provenance record. [Model directory, 2026-12-10][OR] [Sonnet detail, 2026-12-10][OR-M]
- **Q2.** The directory offers prompt-price, context and modality filters, and Compare groups low-cost models. Use both rates and multiply them off-page for the scenario. The inspected directory, comparison and marketplace pricing pages do not surface a custom monthly ranking. Token Economy does that calculation directly. [Model directory, 2026-12-10][OR] [Compare, 2026-12-10][OR-C] [Marketplace pricing, 2026-12-10][OR-P]
- **Q3.** Model → Pricing → Listed → All showed a provider price chart with date ticks September through December. Effective versus Listed, input/output/cache selectors, range chips and a provider legend make the distinction clearer than a single list-tariff series. The initial Effective chart reported no data for the selected window. This surfaced marketplace observations and did not establish the direct Anthropic tariff since the September 2025 release. Token Economy answers that dated list-rate question with source-linked periods and a table. [Sonnet pricing, 2026-12-10][OR-M]
- **Trust and reuse.** Model and comparison URLs work as links. The public models JSON returned 474 records on the audit date and includes model IDs and pricing. Listings identify the provider/route and the detail shows dated chart ranges. An independent checked-on date for the quoted Sonnet rate was not visible on the inspected entry or detail. [Model directory, 2026-12-10][OR] [Sonnet pricing, 2026-12-10][OR-M] [Sonnet compare URL, 2026-12-10][OR-CM] [Models JSON, 2026-12-10][OR-D]
- **Delivery.** Directory weight **2,168,661 / 2,099,613**, Sonnet detail **2,577,944 desktop**. A compact search and stacked cards fit 390 px. The cookie panel uses some viewport space. Tab found a skip link first and axe reported two unnamed buttons on both widths. [Model directory, 2026-12-10][OR] [Sonnet pricing, 2026-12-10][OR-M]

### LLM Stats · benchmark directory and price comparison

- **Q1.** Search to model profile, or use the Pricing index. The Sonnet profile puts **$3 / $15 per 1M** in its cost summary, pairs it with an explicitly labelled 20:1 blend, and names Anthropic as the provider. The profile includes a section index and resources with official links. That gives the rate more context without requiring row expansion. [Leaderboard, 2026-12-10][LS] [Pricing index, 2026-12-10][LS-P] [Sonnet profile, 2026-12-10][LS-M]
- **Q2/Q3.** The pricing index adds observed cost per turn for a described cohort and the model page cross-links to side-by-side comparisons, but those observed turns and the default blend do not answer this custom mix. The developer page documents a keyed history endpoint for pricing, ranking and scores, with a six-month Community window. The public profile did not show an anonymous list-price timeline for the named model. Token Economy ranks the entered workload and publishes its history and CSV without a key. [Pricing index, 2026-12-10][LS-P] [Sonnet profile, 2026-12-10][LS-M] [Developer access, 2026-12-10][LS-D]
- **Trust and reuse.** The pricing index showed **430 models, 196 priced** and **“Data checked Dec 10, 2:56 PM UTC · refreshes every 30 min”** at the observed load. That is a more visible refresh time than the Token Economy stamp. It does not certify every individual tariff at that time. The model profile links sources and preassembled compare URLs. REST and MCP are documented, with bulk snapshots on paid plans. [Pricing index, 2026-12-10][LS-P] [Sonnet profile, 2026-12-10][LS-M] [Example compare URL, 2026-12-10][LS-C] [Developer access, 2026-12-10][LS-D]
- **Delivery.** Leaderboard weight **1,771,287 / 1,689,058**, pricing index **1,947,854 / 1,973,328**. There is no page overflow at 390 px. Compact rank and pricing layouts fit, though the mobile pricing capture gave the first viewport primarily to cost-per-turn content. Axe found 75 contrast nodes on the mobile leaderboard and 228 on the mobile pricing index. The pricing index also exposed duplicate mains. [Leaderboard, 2026-12-10][LS] [Pricing index, 2026-12-10][LS-P]

### Anthropic · official Claude pricing

- **Q1.** Table lookup gives **$3 input / $15 output per 1M** for Sonnet 4.5 alongside five-minute and one-hour cache writes and cache hits. Batch, long context, geography and tools explain billing conditions with first-party authority. This is the best reference for billing qualifiers for the named model. Token Economy adds cross-provider comparison and dated evidence. [Model pricing, 2026-12-10][AN-M] [Pricing documentation, 2026-12-10][AN]
- **Q2/Q3.** The page allows a manual within-Claude estimate and explains batch and caching. It does not rank the fixed workload or plot dated tariff periods. A deprecation indicator on Sonnet 4.5's row helps identify when a listed tariff should be checked for availability before using it. Section hashes are shareable. No rate export or structured tariff endpoint was linked from the inspected pricing page. [Model pricing, 2026-12-10][AN-M] [Pricing documentation, 2026-12-10][AN]
- **Trust and delivery.** Primary tariff and linked channel-specific sources. The Sonnet price row did not show a checked-on date. Weight **1,882,831 / 1,999,776**. At 390 px the wide tariff table sits in a contained swipe area, partly covered by the initial cookie banner. Tab entered cookie controls before content. Axe flagged two scroll regions as not keyboard focusable at 390 px. [Pricing documentation, 2026-12-10][AN]

### OpenAI · official developer pricing

- **Q1/Q2/Q3.** Sonnet 4.5 is outside the inspected OpenAI tariff. OpenAI's own tables provide standard, batch and other processing options, short/long context and cached inputs, useful for understanding its own billing. For Q2 those rates support a manual within-provider estimate. The linked image-cost calculator is modality-specific. The pricing document does not expose a consumer text workload ranking or dated tariff periods for Q3. Token Economy serves all three questions for this scenario. [Developer pricing, 2026-12-10][OA] [Image-input calculator link destination, 2026-12-10][OA-I]
- **Trust and reuse.** First-party pricing with linkable sections and a Copy Page control. No row-level verification date, tariff export or unauthenticated structured tariff API was shown on the inspected developer pricing page. [Developer pricing, 2026-12-10][OA]
- **Delivery.** The marketing pricing URL returned a browser challenge, so this row uses official developer pricing for successful measurements and scoring. Weight **868,909 / 883,763**. The mobile controls fit and the table scrolls within the page. Axe flagged five scroll regions without keyboard focusability at 390 px and two empty table headers at each width. [Marketing URL attempt, 2026-12-10][OA-ENTRY] [Developer pricing, 2026-12-10][OA]

### Google · official Gemini Developer API pricing

- **Q1/Q2/Q3.** The inspected Gemini pricing scope excludes Sonnet 4.5. Per-model tables separate free and paid tiers and document thresholds, grounding, caching/storage and modality-specific units. These answer Google billing questions in greater detail than Token Economy. A monthly winner requires manual arithmetic within Google's catalog. The current tariff page links release notes but does not show comparable dated price periods for the target. [Gemini API pricing, 2026-12-10][GO] [Release notes link, 2026-12-10][GO-R]
- **Trust and reuse.** Official provider tariff with model section anchors and a page-copy control. A per-row check date was not visible in the reviewed tables. The agent/Markdown representation returned by an HTTP client is a textual reuse surface. The audited pricing page did not expose a structured tariff API or a selection-state URL. [Original URL, 2026-12-10][GO-ENTRY] [Resolved tariff and Markdown representation, 2026-12-10][GO]
- **Delivery.** Weight **2,301,609 / 2,301,447**. The stacked page and nav drawer fit 390 px. A bottom cookie bar takes up part of the text viewport on first load. The skip button follows cookie controls in initial Tab order. Axe found a duplicate-landmark issue and one mobile contrast node after initialization-time injection bypassed the page's inline-script restriction for the local audit. [Gemini API pricing, 2026-12-10][GO]

### LLM Price Check · public token-cost calculator

- **Q1/Q2/Q3.** Search on the comparison and calculator views did not yield Sonnet 4.5 in the captured catalog. For Q2 the calculator takes input, output and call count and creates per-call and total estimates in the same table. Raw token, word and character inputs make the volume easier to enter. The probe returned **$2.70 for GPT-4o mini** on the fixed workload. Rows include priced options with context below 10,000, so a Total sort alone cannot establish the cheapest *usable* model. This calculator is quicker to scan for a simple estimate. Token Economy gives a more recent named-model answer, dated tariff history and score-floor controls. No dated tariff period was visible for Q3. [Comparison, 2026-12-10][LC-H] [Calculator, 2026-12-10][LC]
- **Trust and reuse.** Provider links accompany the rows and identify official sources. The tested view mixes old model/endpoint rows with no visible checked-on date. Changing inputs left the Calculator URL unchanged. No export or tariff API was offered in the inspected views. [Comparison, 2026-12-10][LC-H] [Calculator, 2026-12-10][LC]
- **Delivery.** Calculator weight **679,459 / 317,258**, comparison **707,097 desktop**. Inputs fit the mobile screen. The intro, sponsor and table require vertical travel, and the result grid is wide. Axe reported missing document language and 89 mobile contrast nodes. [Calculator, 2026-12-10][LC] [Comparison, 2026-12-10][LC-H]

## Scores

Scores are ordinal. **1** means absent or substantially blocked on the inspected surface, **2** partial or high-friction, **3** usable with material caveats, **4** strong with a concrete gap, **5** direct and well evidenced for this study.

- **Answer speed** averages the three displayed journey scores, rounded to the nearest integer. Per-journey anchors are 5 for a direct, usable answer reached through the expected controls, 4 for a clear answer after another section/filter or with a caveat, 3 for an answer with substantial discovery, 2 for a usable proxy/manual derivation or authenticated request, and 1 for unavailable. A precise historical answer can score 4 if its coverage is limited. The three individual scores stay visible because the average can hide a strong specialist.
- **Coverage** weighs breadth and depth of priced text models/rates plus benchmark data. **Freshness and sourcing** weighs timestamp scope, primary provenance and verification traceability. **Comparison** rewards aligning multiple choices with configurable metrics. **Cost modelling** rewards the user's own volume and billing assumptions. **Shareability** rewards reopening selected state. **Open data** rewards machine-readable, anonymously accessible data and exports. **Mobile** rewards readable content and controls at 390 px. **Accessibility** weighs the observed axe, keyboard and landmark findings. A 5 would require both a clean sampled audit and a complete keyboard path.
- **Performance** scores the larger captured byte total of the two widths on the named entry view, using decimal thresholds: <500k = 5, 500k–<1M = 4, 1M–<2M = 3, 2M–<3M = 2, ≥3M or failed rendering = 1. For the multi-page Token Economy baseline, use the heaviest of the four core journey pages. For LLM Stats use the pricing index, and for OpenAI use the developer tariff page. Local and public transfer conditions differ as noted above.

| Site | Answer speed · Q1/Q2/Q3 | Data coverage | Freshness and sourcing | Comparison tools | Cost modelling | Shareability | Open data | Mobile | Accessibility | Performance |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Token Economy** | **5** · 5/5/4. Rate search; monthly ranking; select model, metric and Table for a single observed period. [Models][TE-M] [Calc][TE-C] [History][TE-H] | **3** · 44 models, 42 priced, three providers and local plus public evidence. [Main catalogue][TE-BASE] [Models][TE-M] | **4** · effective/checked/source per period; header 17 Nov, target row last checked 29 Sep. [Periods][TE-H] | **4** · up to four models, chart/table, score version and effort. [Models][TE-M] | **5** · monthly mix, cache/tier breakdown and benchmark floor. [Calculator][TE-C] | **4** · Models and calculator restore inputs/state; history selection stays local. [Models][TE-M] [Calc][TE-C] [History][TE-H] | **5** · anonymous JSON plus Models CSV/JSON and History CSV. [Models][TE-M] [Catalogue][TE-D] [History][TE-H] | **4** · tested core tasks at 390 px; calculator requires scrolling from inputs to results. [Core screenshots](website-benchmark-2026-12/calculator-390.png) | **4** · first-Tab skip, one main; shared link label mismatch and duplicate chart stop. [Audit above](#quick-accessibility-check) | **4** · core maximum 988,922 B on Models. [Inventory](#token-economy-inventory) |
| **Artificial Analysis** | **2** · 4/2/1. Model rates; fixed benchmark cost; no list periods on inspected views. [Detail, 10 Dec][AA-M] [Comparison, 10 Dec][AA] | **5** · 787 entries indicated in model comparison; quality, speed, pricing, context. [Detail, 10 Dec][AA-M] | **3** · provider prices and documented method, “Updated” rather than row check date. [Method, 10 Dec][AA-S] [Comparison, 10 Dec][AA] | **5** · model/endpoint comparisons and several cost-quality chart views. [Detail, 10 Dec][AA-M] [Comparison, 10 Dec][AA] | **2** · blended prices and cost per standard benchmark task. [Method, 10 Dec][AA-S] | **3** · stable model page; shared filtered workload state unobserved. [Detail, 10 Dec][AA-M] | **3** · free data API with account and key. [API, 10 Dec][AA-D] | **4** · stacked summaries and menu at 390 px, no document overflow. [Comparison, 10 Dec][AA] | **2** · 18 unnamed buttons and 87 contrast nodes desktop. [Comparison, 10 Dec][AA] | **3** · max 1,664,011 B on comparison entry. [Comparison, 10 Dec][AA] |
| **OpenRouter** | **4** · 5/2/4. Rate near model title; available price filters, manual mix; Listed chart answers marketplace scope. [Directory, 10 Dec][OR] [Detail, 10 Dec][OR-M] | **5** · 474 API records and multiple endpoints/prices per model. [JSON, 10 Dec][OR-D] [Detail, 10 Dec][OR-M] | **4** · provider/route identity, release/date ranges, effective vs listed; row check date unobserved. [Detail, 10 Dec][OR-M] | **5** · model compare URLs, modality/price filters and provider comparisons. [Compare, 10 Dec][OR-C] [Directory, 10 Dec][OR] | **2** · price filters plus actual marketplace cost, absent workload input on reviewed views. [Directory, 10 Dec][OR] [Detail, 10 Dec][OR-M] | **4** · model and compare-selection URLs; Listed/All left pricing URL unchanged. [Detail, 10 Dec][OR-M] [Compare URL, 10 Dec][OR-CM] | **4** · anonymous catalogue JSON, no chart export observed. [JSON, 10 Dec][OR-D] [Detail, 10 Dec][OR-M] | **4** · searchable stacked cards, no document overflow, first-load cookie panel. [Directory, 10 Dec][OR] | **3** · first-Tab skip; two unnamed entry buttons, chart detail focus issues. [Directory, 10 Dec][OR] [Detail, 10 Dec][OR-M] | **2** · max 2,168,661 B on directory. [Directory, 10 Dec][OR] |
| **LLM Stats** | **3** · 5/2/2. Model rate in summary; fixed blend/turns; keyed pricing history. [Model, 10 Dec][LS-M] [Pricing, 10 Dec][LS-P] [API, 10 Dec][LS-D] | **5** · 430 tracked and 196 priced in the captured index, plus benchmark coverage. [Pricing, 10 Dec][LS-P] [Leaderboard, 10 Dec][LS] | **4** · checked-at UTC and refresh cadence; official source links. [Pricing, 10 Dec][LS-P] [Model, 10 Dec][LS-M] | **5** · ranked benchmarks and URL-based side-by-side model comparison. [Leaderboard, 10 Dec][LS] [Compare URL, 10 Dec][LS-C] | **2** · observed cost per turn and a fixed blend. [Pricing, 10 Dec][LS-P] [Model, 10 Dec][LS-M] | **4** · model/section and pair-selection URLs. [Model, 10 Dec][LS-M] [Compare URL, 10 Dec][LS-C] | **3** · keyed REST/MCP, plan limits and paid bulk snapshots. [API, 10 Dec][LS-D] | **3** · contained layout; cost-per-turn panel precedes mobile pricing results. [Pricing, 10 Dec][LS-P] | **2** · 228 mobile price-index contrast nodes and duplicate mains. [Pricing, 10 Dec][LS-P] | **3** · max 1,973,328 B on pricing index. [Pricing, 10 Dec][LS-P] |
| **Anthropic** | **2** · 4/2/1. Dense provider table has rate; manual estimate in scope; no timeline. [Tariffs, 10 Dec][AN-M] | **3** · Claude-only, with separate cache windows, cloud pricing and tools. [Pricing, 10 Dec][AN] | **4** · official and channel-specific links; no row check date observed. [Pricing, 10 Dec][AN] | **3** · aligned model rows and separate batch table. [Pricing, 10 Dec][AN] | **2** · sufficient factors for manual standard/batch/caching estimates. [Pricing, 10 Dec][AN] | **3** · labelled section anchor and copy page. [Model pricing, 10 Dec][AN-M] | **1** · HTML rates; no structured tariff feed or CSV linked there. [Pricing, 10 Dec][AN] | **3** · contained table and initial cookie overlay at 390 px. [Pricing, 10 Dec][AN] | **3** · two mobile scroll areas flagged; consent first in tab order. [Pricing, 10 Dec][AN] | **3** · max 1,999,776 B on pricing docs. [Pricing, 10 Dec][AN] |
| **OpenAI** | **1** · 1/2/1. Target outside scope; rates for manual estimate; no dated tariff series. [Pricing, 10 Dec][OA] | **3** · OpenAI-only, with several processing rates and modalities. [Pricing, 10 Dec][OA] | **4** · official billing conditions; no row check date observed. [Pricing, 10 Dec][OA] | **3** · switch speed/context over aligned tariff rows. [Pricing, 10 Dec][OA] | **2** · text rate arithmetic and separate image-only estimator. [Pricing, 10 Dec][OA] | **3** · section anchors and Copy Page, no workload state. [Pricing, 10 Dec][OA] | **1** · no structured tariff feed or CSV offered on price surface. [Pricing, 10 Dec][OA] | **4** · compact rate controls and contained table. [Pricing, 10 Dec][OA] | **3** · five mobile scroll regions flagged and two empty headers. [Pricing, 10 Dec][OA] | **4** · max 883,763 B on developer pricing. [Pricing, 10 Dec][OA] |
| **Google** | **1** · 1/2/1. Target outside scope; rates for manual estimate; no dated tariff series. [Pricing, 10 Dec][GO] | **3** · Google-only, deep tier, modality, batch and grounding tariffs. [Pricing, 10 Dec][GO] | **4** · official detailed billing rules, linked release notes; no row date observed. [Pricing, 10 Dec][GO] | **2** · per-model tier tables, requires movement between sections. [Pricing, 10 Dec][GO] | **2** · threshold and usage rules for manual estimates. [Pricing, 10 Dec][GO] | **3** · model anchors and page copy, no workload state. [Pricing, 10 Dec][GO] | **2** · anonymous Markdown representation and HTML; no structured rate export found. [Pricing, 10 Dec][GO] | **3** · no overflow, stacked tables and first-load cookie footer. [Pricing, 10 Dec][GO] | **3** · skip button after consent controls, one mobile contrast node and landmark issue. [Pricing, 10 Dec][GO] | **2** · max 2,301,609 B on pricing docs. [Pricing, 10 Dec][GO] |
| **LLM Price Check** | **2** · 1/4/1. Target absent; matching workload form with legacy rows and manual eligibility check; no history. [Calculator, 10 Dec][LC] | **2** · multiple providers, captured rows include legacy releases and miss target. [Comparison, 10 Dec][LC-H] | **2** · outbound provider links; no row date observed. [Calculator, 10 Dec][LC] | **3** · sortable provider/context/input/output/per-call/total columns. [Calculator, 10 Dec][LC] | **4** · input, output and call count with token/word/character units; manual eligibility. [Calculator, 10 Dec][LC] | **2** · calculator URL stable; changing values leaves it unchanged. [Calculator, 10 Dec][LC] | **1** · no export or rate API shown on inspected surfaces. [Comparison, 10 Dec][LC-H] [Calculator, 10 Dec][LC] | **3** · inputs fit, results below sponsor and in a wide grid. [Calculator, 10 Dec][LC] | **2** · missing document language, 89 mobile contrast nodes. [Calculator, 10 Dec][LC] | **4** · max 679,459 B on calculator. [Calculator, 10 Dec][LC] |

All public citations in the score table refer to **10 December 2026**.

## Ranked improvements

Priority favors completing a core question, avoiding an incorrect spend or availability decision, and reaching a verifiable result in a small follow-up. Larger coverage changes come later. Effort bands are **S** for a contained change on existing data, **M** for cross-page state or a new treatment of existing data, and **L** for catalogue/evidence expansion across owners or providers.

### 1. Put the named model tariff at a durable URL · card to be created · TOP 3

**User problem.** A visitor looking up a model gets a filterable row. Its title, price, effective dates and sources are split between the row and its expanded evidence. **Expected effect.** One bookmarked answer can serve a lookup, a later verification and a handoff to calculator/history. **Effort.** M. **Pages.** Home, Models, model tariff view.

**Goal**

Give every catalogue model a directly linkable tariff summary accessible from model search.

**Why**

The Sonnet example took search plus expansion to establish the pricing basis. The marketplace model page and benchmark profile expose the price pair immediately and support direct links. [OpenRouter model, 2026-12-10][OR-M] [LLM Stats profile, 2026-12-10][LS-M]

**Do**

Use existing catalogue IDs and dated price periods to present a prominent input/output pair, units, effective and checked dates, availability and source, with cache/tier detail and History/Calculator links. Link to it from model results and use an existing home entry point. Explain aliases, unsupported status and absence of a published rate as separate cases.

**Not in this card**

New tariff collection, calculator redesign or a rewrite of the benchmark-detail page.

**Acceptance**

From Home, a visitor can navigate to and search Models and open the direct Sonnet 4.5 result. A fresh 390 px or 1280 px visit to its URL shows $3/$15 per 1M under the current fixture, plus effective/checked dates and a provider citation. Unpriced models render an explicit state. Existing model explorer query links still reopen.

### 2. Show what was verified, when, and for which billing scope · card to be created · TOP 3

**User problem.** A 17 November catalogue stamp sits beside older row checks and newer generated data. Routing Policy also displays a September framing date even though its policy JSON says 8 December. **Expected effect.** A visitor can tell whether a number was rechecked, merely regenerated, or belongs to a different evidence period. **Effort.** M. **Pages.** Home, Models, Calculator, Price History, Routing Policy.

**Goal**

Make the freshness and authority of each decision figure clear next to the figure.

**Why**

Token Economy already has row-level provenance. Another pricing index makes the dataset check time and cadence visible up front. First-party and marketplace pages also illustrate why billing channel, dated evidence and rate need distinct labels. [Pricing index, 2026-12-10][LS-P] [Claude pricing, 2026-12-10][AN] [OpenRouter pricing detail, 2026-12-10][OR-M]

**Do**

Display catalogue verification, row verification, effective interval and policy/benchmark observation under distinct labels. Link the exact evidence and show the tariff scope. Derive dates from the data already loaded. Define how a missing or aged row check is indicated. Correct Routing Policy's displayed revision when the policy JSON changes.

**Not in this card**

Reverify prices, add scheduled fetching, manufacture a freshness SLA, or roll out shared header styling across docs.

**Acceptance**

With the audited fixture, Models and Price History distinguish 17 November catalogue verification from the Sonnet 29 September row check. Routing Policy displays its 8 December policy revision alongside any dated September example. Recent generation alone never changes a verification label. Missing values and dates render explicitly without guessing.

### 3. Rank usable models alongside the lowest tariff estimates · card to be created · TOP 3

**User problem.** The Q2 chart surfaced a $2 tie but did not make model access, context fit and tariff assumptions obvious next to the ranking. **Expected effect.** A visitor can find the least expensive usable model and understand why another row is cheaper or excluded. **Effort.** M. **Pages.** Calculator, Models links.

**Goal**

Make the cheapest eligible model or tie the first answer to a saved workload.

**Why**

A calculator can multiply accurately yet rank an endpoint with too small a context for the request. Marketplace listings make endpoint constraints visible while browsing. [LLM Price Check calculator, 2026-12-10][LC] [OpenRouter Models, 2026-12-10][OR]

**Do**

Keep tariff estimates visible and distinguish eligibility by known context, selection status and any user-selected capability floor. Show an unambiguous reason for exclusions or unknown metadata. Summarize volume, cache treatment, prompt size, assumption scope and all equally priced winners above the results. Reuse the current tariff calculator and URL state.

**Not in this card**

Availability probing, provider-specific subscription costs or new benchmark ingestion.

**Acceptance**

Opening the saved 1,000-call fixture at both widths shows an eligibility-aware summary, preserves raw estimates and identifies ties among equally eligible rows. A too-small or unknown context and an unsupported or unpriced row each show an explicit status. Reopened inputs and tariff arithmetic match existing fixtures.

### 4. Make price periods and exact history selections shareable · card to be created

**User problem.** History filters are lost when sharing the URL. A release marker and one flat observed period can be misread as two rate observations or full coverage. **Expected effect.** Reviewers reopen the same dated view, with the time span, changes and gaps visible. **Effort.** M. **Pages.** Price History, model history links.

**Goal**

Make Q3 reproducible from a URL and clarify what the selected history actually covers.

**Why**

The observed Q3 path requires reselecting model, metric and Table. Date chips and a clear price-basis switch make history easier to read on a marketplace model page. [OpenRouter pricing detail, 2026-12-10][OR-M]

**Do**

Restore model/provider, input/output metric and chart/table state from a share URL. Add a plain-text summary of the observed date range, rate periods, changes and coverage gaps. Keep release markers separate from tariff events. Align export with the selected period table.

**Not in this card**

Import third-party histories or infer a tariff in a gap.

**Acceptance**

A price-history link opens directly to the Sonnet table, preserves the selected input/output metric across reload, and gives the recorded start and through dates. A fixture with two dated periods distinguishes a change from a release. Invalid query values fall back to a useful default.

### 5. Fix shared navigation names and keyboard stops in the research charts · card to be created

**User problem.** The same accessible-name mismatch occurs on all 25 routes. The price chart repeats a tab stop with the same label, and the Cost Frontier page has heading and landmark findings. **Expected effect.** Keyboard and voice navigation use predictable labels and stop once at each independent citation. **Effort.** S. **Pages.** Shared navigation, Price History, Cost Frontier.

**Goal**

Resolve the reproducible navigation/chart accessibility findings from this audit.

**Why**

Axe found the shared ecosystem link on both widths. The sample also showed duplicate evidence stops and contrast cases that need human review.

**Do**

Align the accessible name with visible link text, consolidate duplicate focus targets and fix the identified Cost Frontier heading/landmark structure. Manually check the focus and contrast of the audited elements with the existing browser tooling.

**Not in this card**

An assertion of full WCAG compliance or a bulk redesign of all data visualization.

**Acceptance**

At both widths Tab starts at Skip to content and Enter focuses main. Axe no longer reports the three audited rule types on the cited routes after the relevant fixes. Keyboard users can reach each distinct price citation and exit the chart without duplicate stops. Record any contrast requiring additional manual follow-up with the element and theme.

### 6. Load the price lookup before large benchmark detail · card to be created

**User problem.** A price-only visit to Models loads four data feeds and is 988,922 bytes cold including data. **Expected effect.** Faster lookup and less mobile data, with detailed measured evidence still reachable. **Effort.** M. **Pages.** Models, benchmark detail if needed.

**Goal**

Show searchable prices and availability with materially less cold transfer.

**Why**

The existing website budgets pass while separating out data. This audit includes JSON, so the cost of a default lookup becomes visible.

**Do**

Identify price/availability data needed for initial search and separate it from data first needed for evidence expansion and detailed benchmark comparison. Add staged loading and a usable failure path for optional details. Measure a cold Models visit including JSON at both widths with production-prefix serving.

**Not in this card**

Removing evidence, introducing a service backend, or reworking catalogue content.

**Acceptance**

A price-only journey reaches a searchable, sortable tariff result with at least 30% fewer bytes under the same local cold-load measurement. Existing shared URLs can still open benchmark and compare state, and a failed optional detail feed leaves already-loaded tariffs useful.

### 7. Let visitors enter the workload in the units they have · card to be created

**User problem.** People with monthly token totals or per-call usage have to translate them into the task-oriented form. **Expected effect.** A simple workload gets a result with fewer conversions, while exact token scenarios remain reproducible. **Effort.** M. **Pages.** Calculator.

**Goal**

Support direct monthly token totals and per-call estimates as equivalent input paths.

**Why**

The competing calculator puts input, output and call count together and also accepts approximate word and character inputs. The chart and cost floor in Token Economy are stronger once a compatible workload is entered. [LLM Price Check calculator, 2026-12-10][LC]

**Do**

Add a monthly totals mode alongside per-call/tasks mode. Canonicalize totals and make tier-qualifying request size explicit. Prefer exact token counts. If approximate word or character mode is feasible, label the conversion assumption and round-trip the original values and units.

**Not in this card**

Tokenizer integrations, locale-specific word-count models or training/inference estimates for new modalities.

**Acceptance**

The 10M-input/2M-output totals and the 1,000-call fixture yield identical estimates with the same explicit tier size. Switching modes does not silently change a shared calculation. The active unit and any approximation are visible at 390 px.

### 8. Publish a single pricing and evidence download index · card to be created

**User problem.** Useful JSON and CSV exist but are split across four entry points, with different meanings of snapshot dates. **Expected effect.** A reader or analyst can discover the correct machine-readable data and understand its scope without opening several interactive pages. **Effort.** S. **Pages.** API, Models, Price History.

**Goal**

Make the existing open exports easy to find and interpret.

**Why**

Price History and Models already publish artifacts without a key. Other reviewed services make programmatic access easy to discover with a public route or purpose-built API documentation. [OpenRouter models JSON, 2026-12-10][OR-D] [LLM Stats developer access, 2026-12-10][LS-D]

**Do**

Create an index for current tariffs, dated periods, benchmark evidence and CSV/JSON exports. State units, coverage, date semantics, generation/provenance links, where schema versions are available, and which downloads reflect interactive filters. Link it from the related pages.

**Not in this card**

New REST endpoints, authentication, new schemas or changes to export formats.

**Acceptance**

Each documented path or download works, and an analyst can find the dated Sonnet price data and benchmark snapshot without interacting with a chart. The index distinguishes catalogue date, row verification, effective date and artifact generation date.

### 9. Give benchmark comparisons a compact evidence summary · card to be created

**User problem.** On a narrow screen, comparing models requires moving between benchmark selectors, results and detailed evidence. Missing observations and differences in effort or harness are easy to miss. **Expected effect.** People can judge whether two numbers are comparable before choosing the lower-priced option. **Effort.** M. **Pages.** Models compare, benchmark detail, Home chart/table.

**Goal**

Present the comparison basis alongside the price and score pair at 390 px and desktop.

**Why**

Benchmark profile sections make context, speed, cost and score immediately scannable. Token Economy can add a compact basis summary while keeping its evidence qualifications. [Artificial Analysis model, 2026-12-10][AA-M] [LLM Stats model, 2026-12-10][LS-M]

**Do**

For selected models surface benchmark/version, effort, date, scope, cost unit and a missing-evidence state in the compact comparison view. Reuse existing sources, labels and chart/table data. Keep price and benchmark-date meanings distinct.

**Not in this card**

Redefining benchmark scores, normalizing incomparable harnesses into one score, or replacing the main chart.

**Acceptance**

At both widths a two-model comparison preserves the selected models and benchmark on reopening its URL. The score unit, tested effort/version and source are discoverable alongside the results. A model without an observation cannot appear as zero or “cheapest sufficient.”

### 10. Pilot broader catalogue coverage without changing routing scope · card to be created

**User problem.** A useful lookup across three providers can still miss a named model the visitor saw elsewhere. **Expected effect.** A repeatable source-backed intake for the highest-value missing text models, with clear lookup-only coverage. **Effort.** L. **Pages.** Models, Price History, Calculator.

**Goal**

Extend price lookup coverage to a small, evidence-backed set of public text models.

**Why**

The audited Token Economy checkout has 42 priced models. The marketplace JSON and the LLM Stats pricing index show the range of cross-provider catalogues a visitor may expect to search. Broader lookup also raises the need to keep catalogue coverage and routing eligibility distinct. [OpenRouter catalogue, 2026-12-10][OR-D] [LLM Stats pricing, 2026-12-10][LS-P]

**Do**

Select a pilot cohort from two currently uncovered providers using public standard tariff evidence and stable model IDs. Record coverage, separate eligible from lookup-only entries, and ingest only scoped tariffs with citeable dates and units. Document the maintenance cost and what qualifies for the next cohort.

**Not in this card**

Matching the size of any other catalogue, adding modalities or changing the default routing policy.

**Acceptance**

A predefined pilot list has reproducible source-to-row checks. Each supported model resolves to a rate or explicit absence, new history starts at evidence-backed dates, and no lookup-only entry becomes a route candidate automatically.

[TE]: https://agent-orchestrator.dev/token-economy/
[TE-BASE]: https://github.com/agent-orc/token-economy/blob/7a00314251918d0b47843a9f725b50d0b31e79ba/website/data/price-history.json
[TE-M]: https://agent-orchestrator.dev/token-economy/models/?q=Claude+Sonnet+4.5&open=claude-sonnet-4-5
[TE-C]: https://agent-orchestrator.dev/token-economy/calculator/?preset=custom&tasks=1000&input=10000&output=2000&cached=0&prompt=10000
[TE-H]: https://agent-orchestrator.dev/token-economy/price-history/
[TE-D]: https://agent-orchestrator.dev/token-economy/data/price-history.json
[AA]: https://artificialanalysis.ai/models
[AA-M]: https://artificialanalysis.ai/models/claude-4-5-sonnet
[AA-S]: https://artificialanalysis.ai/methodology
[AA-D]: https://artificialanalysis.ai/api-reference
[OR]: https://openrouter.ai/models
[OR-M]: https://openrouter.ai/anthropic/claude-sonnet-4.5#pricing
[OR-C]: https://openrouter.ai/compare
[OR-CM]: https://openrouter.ai/compare/anthropic/claude-sonnet-4.5
[OR-P]: https://openrouter.ai/pricing
[OR-D]: https://openrouter.ai/api/v1/models
[LS]: https://llm-stats.com/
[LS-P]: https://llm-stats.com/ai-model-pricing-comparison
[LS-M]: https://llm-stats.com/models/claude-sonnet-4-5-20250929
[LS-C]: https://llm-stats.com/models/compare/claude-sonnet-4-5-20250929-vs-gemini-2.5-pro
[LS-D]: https://llm-stats.com/developer
[AN]: https://platform.claude.com/docs/en/about-claude/pricing
[AN-M]: https://platform.claude.com/docs/en/about-claude/pricing#model-pricing
[OA]: https://developers.openai.com/api/docs/pricing
[OA-I]: https://developers.openai.com/api/docs/guides/image-cost-calculator
[OA-ENTRY]: https://openai.com/api/pricing/
[GO]: https://aistudio.google.com/docs/pricing
[GO-ENTRY]: https://ai.google.dev/gemini-api/docs/pricing
[GO-R]: https://aistudio.google.com/docs/changelog
[LC]: https://llmpricecheck.com/calculator/
[LC-H]: https://llmpricecheck.com/
