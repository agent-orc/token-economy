---
tags: [decision, observation, ui-ux, quality, docs]
taggingStatus: tagged
---

# Model selection review, 16 December 2026

The [15 December Atlas refresh](../research/atlas-refresh-2026-12-15.md) is the data baseline. The [earlier tools review](tools-review-2026-12.md) covers the surrounding site. The figures below describe the checked-in snapshot. Individual observations can be older. The [evidence base](../operations/evidence-base/index.html) records the broader collection plan.

## Decisions a visitor can make

| Observation | Change |
| --- | --- |
| The highlighted Vision result said “No data” beside a high score with no price and a cheap model below target. | Show the passing scores first when prices are missing. State the reason and identify the closest priced miss separately. |
| Winner, strongest and cheapest could repeat one model or use different eligibility rules. | Show up to three distinct qualifying models. Highlight the first, the margin above target and the additional cost of alternatives. Make exclusions inspectable. |
| Difficulty hid the numerical threshold. An assumed 100 tasks produced a monthly bill before the visitor supplied volume. | Start with task and quality. Leave price limit and monthly volume empty until supplied. Preserve filters in shared URLs. |
| Visitors could see the result without understanding how to reproduce it. | Link the finder, model comparison, Atlas, source rows and library guide. Export the selected evidence and C# example even when costs are missing. |
| The model list mixed tier, CLI availability and benchmark coverage. | Provide independent Frontier, Selectable and score filters. Show a short table with expandable details. The snapshot has 16 Frontier entries among 42 models. Four also pass Selectable. |
| A restricted model could appear as an Atlas pick. | Check catalogue restrictions as well as Atlas restrictions. The Atlas evaluates priced settings. The finder also counts current score-only evidence when setting the target. |
| The fixed-request chart could suggest that an existing model had become more expensive. | Lead with a dated table of models, scores, rates and changes. Keep the chart optional. |
| Research mixed empirical studies, historical usage, library examples and prototype dashboards. | Lead with coverage by task, direct sources, limitations, review studies and writing samples. Place cost and routing guides under Guides. Keep earlier examples addressable outside the research menu. |

## Ranking and library use

The [policy](../../website/finder/policy.json) maps each task to one board. The [selection code](../../website/finder/selection.mjs) sets the threshold before access or price filters. Economical requires 80% of the best observed score, Balanced requires 90%, and Near best allows a gap of three board points. These are selection rules. Their meaning varies by score scale, especially on preference boards.

1. Keep current model observations and exclude restricted candidates from recommendations. Test-only entries carry a label and cannot qualify through a CLI filter.
2. Apply the quality floor and any price cap. Sort qualifying priced settings by unrounded cost, higher score, then evidence ID. Retain each model's cheapest qualifying setting.
3. Show up to three distinct models. Rank remaining qualifiers with unknown cost separately by score. An unknown cost cannot establish affordability. Never lower the threshold to fill a slot.
4. For binary outcomes, divide spend per attempt by the observed success fraction. For ExtractBench Pro, first multiply the per-page price by 26.22 pages per document. Keep published task costs and partial credit in their original units. Keep estimated costs and historical accepted-task spending separate.

The [library guide](../../website/library.html#cheapest-sufficient) links to the choice of the cheapest model meeting a target. The C# example applies the policy to exported JSON. The existing `ModelPriceCatalog.ComputeCost` prices a separate sample request. Benchmark success rates and actual token consumption are additional inputs. A native selection API and automated cross-language parity checks remain possible follow-up work.

## Coverage by task

Counts are per task at Balanced, Any API, with no price limit. A model with multiple passing settings counts once. The second count covers additional passing models with no qualifying price. The [Atlas](../../website/data/cost-frontier.json), [effort data](../../website/data/effort-dial.json), [catalogue](../../website/data/model-efficiency-matrix.json) and [routing policy](../../website/data/routing-policy.json) feed the [coverage page](../../website/index.html#coverage).

| Task | Evidence | Priced | Score only |
| --- | --- | ---: | ---: |
| Research, Knowledge work | GDPval-AA v2.1 | 6 | 0 |
| Mechanical work, Feature work | Terminal-Bench 4.1 | 5 | 0 |
| Code review | Coding Agent Index v2.1 | 5 | 0 |
| Reasoning | ARC-AGI-2 | 5 | 0 |
| Review decision | Intelligence Index v5.0.2 | 4 | 0 |
| Hard engineering | DeepSWE | 2 | 0 |
| Computer use | OSWorld 2.1 offline, partial credit | 1 | 1 |
| Summary, Classification and extraction | ExtractBench Pro, perfect documents | 1 | 0 |
| Orchestrator chat, Writing and language | Text Arena | 0 | 20 |
| UI visual quality | WebDev Arena | 0 | 7 |
| Creative work | AA-3D | 0 | 5 |
| Security | CyberGym | 0 | 4 |
| Vision | Chartography, no tools | 0 | 3 |

Seven tasks support a priced top three. One has two choices, three have one, and six have none. Three qualifying priced settings on the computer-use board all belong to Claude Opus 5.5.

### Vision

The target is 67.59% across 19 observations. GPT-6.2 Sol scores 75.1%, Gemini 4 Neon 73.5% and Gemini 4 Argon 71.6%. The latter two are test-only in routing. All three lack matching task prices. Fable 5.2 is restricted. The closest priced result is Claude Opus 5.5 at 64.4% and approximately $0.7655 per solved task. Its $0.0372 setting scores 57%. Chart reading covers one part of visual understanding.

### Feature work

The threshold is 61.362%. GPT-6.2 Sol at maximum effort reaches 61.52% for about $1.72 per solved task. GPT-6.2 Astra reaches 62.12% for $6.87. The extra 0.60 percentage points cost about four times as much. GPT-6.3 Astra reaches 68.18% for $7.35 and is test-only in routing. The rounded display values do not determine rank.

### Historical prices

The [historical series](../../website/data/price-history.json) prices 100,000 fresh input tokens and 20,000 output tokens with caching off. The Terminal-Bench 2.1 leader in the Artificial Analysis series changed from Claude Opus 5 on 24 July ($1, 89%) to Claude Fable 5.1 on 1 September ($2, 91.4%). The request doubled in price when the leader changed. Actual benchmark spend is unknown in this series. A future series could track the cheapest model satisfying a fixed quality floor on one stable board.

## Evidence still needed

| Priority | Candidate sources | Admission criteria |
| --- | --- | --- |
| Vision | [Chartography](https://surgehq.ai/benchmarks/chartography), [ChartQAPro](https://aclanthology.org/2025.findings-acl.978/), [OCRBench v2](https://arxiv.org/abs/2501.00321) | Obtain spend for the same no-tools runs. Keep the agentic Chartography v1.1 harness separate. Evaluate document reading and chart reasoning independently. |
| Computer use and engineering | [OSWorld](https://osworld-v2.xlang.ai/), [DeepSWE](https://deepswe.datacurve.ai/) | Match version, subset, harness, date and cost basis. Separate full desktop runs from the offline subset. |
| Extraction and summaries | [ExtractBench Pro](https://github.com/run-llama/ExtractBench/blob/main/leaderboard-pro.csv) | Separate specialist services from routable models. Check page prices and perfect-document rates. Extraction accuracy leaves summary clarity unmeasured. |
| Research | [BrowseComp](https://openai.com/index/browsecomp/), [DeepResearch Bench](https://deepresearch-bench.github.io/) | GDPval measures deliverable quality. Evaluate retrieval, report quality and citation support separately, including tool spend. |
| Review and writing | [Review evidence](../../website/data/code-review.json), [language evidence](../../website/data/language-capabilities.json) | Keep direct review precision and recall separate from composite coding scores. Publish dated examples and limitations of preference scores. |

For each addition record the source, retrieval and observation dates, model ID, access status, exact setting, evaluation unit, score, and compatible cost evidence. Preserve provider statements and estimates as such. Avoid combining different board versions or treating a list price as run spend. No new paid measurements or model prices were introduced in this revision.

The cap forecast now describes a dated fictional example. The provider quota page documents the integration and its inputs. Both remain accessible by their previous URLs. Neither page reads a visitor's account. Historical usage snapshots remain available for provenance.

## Browser evidence

| View | Desktop | Mobile |
| --- | --- | --- |
| Original Vision | [1280](decision-review-2026-12-16/finder1280.png) | [390](decision-review-2026-12-16/finder390.png) |
| Revised Vision | [1280](decision-review-2026-12-16/review-chart-reading1280.png) | [390](decision-review-2026-12-16/review-chart-reading390.png) |
| Feature work | [1280](decision-review-2026-12-16/review-terminal1280.png) | [390](decision-review-2026-12-16/review-terminal390.png) |

Additional captures cover [models](decision-review-2026-12-16/review-models1280.png), [coverage](decision-review-2026-12-16/review-research1280.png) and [historical prices](decision-review-2026-12-16/history2.png).

Browser checks covered all 51 task and target combinations, distinct results, budget validation, volume, URL restoration, model filters, row details, evidence export, navigation, responsive layouts and selected dark views. Full remote CI and compilation of the C# example remain unverified.
