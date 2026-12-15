---
tags: [token-economy, docs, evidence, quality, guideline]
taggingStatus: tagged
---

# Voice review of the website and NuGet page

Reviewed all 26 published HTML pages and the root README against Token Economy commit `74e9e4b9881e433ebabf229037bc68d74f8e1445`. The review used the English rules in Voice catalogue 0.2.2 at commit [c4db5f22c5142bc7f69f7e4e4fd760d3bb307768](https://github.com/agent-orc/voice-lint/tree/c4db5f22c5142bc7f69f7e4e4fd760d3bb307768/packages/writing-rules).

## Review method and coverage

Voice was cloned outside the project. Its lockfile is at the workspace root, so the build used `npm ci -w @voice/writing-rules` there and `npm --prefix packages/writing-rules run build`. The package README and TOOLS.md describe the scanner’s eight lexical rules and the separate contextual review.

For each document, `composeWritingReviewPrompt` used the audience “developers and engineering leads choosing models” and the goal “find the cheapest model that does the job”. The table identifies the profile by the document’s main use. The contextual pass also applied the catalogue’s guidance on precise headings, invented labels and evidence for claims.

| Profile | Pages reviewed |
| --- | --- |
| `public-docs` | [README.md](../../README.md), [404.html](../../website/404.html), [calculator/index.html](../../website/calculator/index.html), [cap-forecast/architecture.html](../../website/cap-forecast/architecture.html), [cap-forecast/data-plan.html](../../website/cap-forecast/data-plan.html), [cap-forecast/forecast-v1.html](../../website/cap-forecast/forecast-v1.html), [cap-forecast/index.html](../../website/cap-forecast/index.html), [cap-forecast/problem.html](../../website/cap-forecast/problem.html), [cap-forecast/slices.html](../../website/cap-forecast/slices.html), [code-review/index.html](../../website/code-review/index.html), [context-cost/index.html](../../website/context-cost/index.html), [finder/index.html](../../website/finder/index.html), [index.html](../../website/index.html), [library.html](../../website/library.html), [task-complexity/index.html](../../website/task-complexity/index.html) |
| `technical-reference` | [api/index.html](../../website/api/index.html), [benchmarks/index.html](../../website/benchmarks/index.html), [cost-frontier/index.html](../../website/cost-frontier/index.html), [evidence/agent-studio-usage/index.html](../../website/evidence/agent-studio-usage/index.html), [human-friendly-language/index.html](../../website/human-friendly-language/index.html), [model-benchmarks/index.html](../../website/model-benchmarks/index.html), [models/benchmark-detail.html](../../website/models/benchmark-detail.html), [models/index.html](../../website/models/index.html), [price-history/index.html](../../website/price-history/index.html), [provider-quota-dashboard/index.html](../../website/provider-quota-dashboard/index.html), [routing-policy/index.html](../../website/routing-policy/index.html), [task-class-routing/index.html](../../website/task-class-routing/index.html) |

The extraction combined the locally served pages’ rendered text with their HTML text, including closed disclosures, navigation, loading states, no-script and redirect fallbacks, table headers, and accessible labels. The README was rendered from Markdown with tables and code. To include text behind filters, tabs, errors and downloads, the scan also covered string and template literals in inline and external scripts, strings in the checked-in JSON feeds and finder policy, and the published C# examples. The data scan includes source notes even when the default view does not show them. The canonical navigation include was scanned once in addition to the copies on the pages.

Each text unit went through `findWritingSignals(text, {language: 'en', maxSignals: 500})` with all lexical rules enabled, before and after the edit. Neither scan truncated any results. The delivery archive `voice-review-evidence.zip` contains the extracted text, composed prompts, scanner matches and review scripts. Repeated matches in a rendered page and its source refer to the same decision below.

## Lexical decisions

Five distinct passages matched before editing. Four remain. Each row quotes the matching phrase in context.

| Decision | Page and location | Rule and quote | Reason |
| --- | --- | --- | --- |
| Change | README, typed model IDs | `word-choice` · “for seamless use with existing callers” | State the direction of implicit conversion and which callers can use it. The final README has no lexical matches. |
| Keep | Controlled benchmarks, comparison with established suites, “What does not” column | `claims-evidence` · “A general document-understanding benchmark or support guarantee.” | The column lists what the local fixture cannot establish. This is the one match also returned in the rendered table. |
| Keep | Context cost, OpenAI prompt caching, `context-cost.json#/evidence/1/conditions` | `claims-evidence` · “not a measured eviction guarantee” | The forecast’s expiry assumption must remain distinct from observed provider behavior. |
| Keep | Context cost, Claude compaction billing, `context-cost.json#/evidence/2/conditions` | `claims-evidence` · “No universal quality guarantee.” | The source describes billing. It makes no promise about quality after compaction. |
| Keep | Price history, Claude Haiku 4.5, `price-history.json#/models/16/note` | `claims-evidence` · “a passed minimum guarantee, not retirement” | The dated vendor commitment sets the earliest retirement date. The note preserves the distinction between that date and an actual retirement. |

## Editorial decisions

Each row identifies an original passage and the reason for changing it. The links open the revised copy. The README’s typed-ID row also appears in the lexical decisions above.

### [README.md](../../README.md)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `reader-goal` | Token economics for LLM coding agents | Lead with the two decisions a developer can make with the package. |
| Change | `concrete-subject` | Getting that wrong is not a rounding error | Explain how the wrong rate affects a cost report and why the run date matters. |
| Change | `reader-goal` | Direct code-review capability has its own benchmark category | Give readers the measures they can compare. |
| Change | `reader-goal` | which model buys the most for the tokens I have left? | Tie both decisions to the same rates and explain the missing-price result. |
| Change | `current-state` | GO-blocked delivery slices | Distinguish a proposal from available functionality. |
| Change | `concrete-subject` | partial, drifting model-label table | Identify which rate the library uses and where the reader gets its model label. |
| Change | `task-relevance` | The filesystem contract is intentionally used over the task-server API | Explain the operational consequence of reading the files. |
| Change | `invented-labels` | ranked cheaper-and-at-least-as-good candidates | Spell out the score and cost criteria behind the compound label. |
| Change | `word-choice` | for seamless use with existing callers | Replace the scanner’s “seamless” with the exact conversion and its direction. |
| Change | `concrete-subject` | spend correctness margin | Name the routing decisions and the constraint they share. |
| Change | `concrete-subject` | is a real part of this repository, not a mirror | Identify where maintainers edit the published documentation. |
| Change | `task-relevance` | so the published charts and benchmark tables cannot drift from the library | Keep the generator and CI check together in the revised source paragraph. |
| Change | `invented-labels` | a closed wait/override disposition | Follow the admission decision from its inputs to the result the host receives. |
| Change | `concrete-subject` | an explicit wait/override decision | List the distinct routing outcomes in terms the host can act on. |
| Change | `concrete-subject` | hard-case corpus runs across every catalog model | Identify what each model attempts and how to interpret a failure. |
| Change | `concrete-subject` | the declared token mix is costed through | Identify the two cost sources and preserve the stale-evidence threshold. |
| Change | `concrete-subject` | the process and protocol layer that actually launches the coding-agent CLIs | Give each project its own sentence and identify which one supplies the usage data. |

### [api/index.html](../../website/api/index.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `concrete-subject` | a fixed execution time | Identify the timestamp used to look up the price. |
| Change | `concrete-subject` | an object describing a named model’s compatibility | Identify the decision the return fields support. |
| Change | `concrete-subject` | Selectable is permission. Provisional is evidence maturity. | Explain the two independent status labels. |
| Change | `concrete-subject` | A model can be allowed while its task or reasoning-level claims still need validation. | Show how both labels can apply to one model. |

### [benchmarks/index.html](../../website/benchmarks/index.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `word-choice` | Two study shapes | Use the same term for the methods and their comparison. |
| Change | `concrete-subject` | A controlled A/B setup is used when | Let readers choose a study by what they want to test. |
| Change | `word-choice` | How the shapes map to established suites | Name what the table compares. |
| Change | `word-choice` | Local study shape | Match the table header to the study descriptions. |
| Change | `format-fit` | What the numbers claim—and what they do not | Describe the scope of the evidence directly. |
| Change | `calibrated-uncertainty` | make a failed infrastructure attempt into evidence that a model lacks a capability | Keep the limits on generalisation, infrastructure failures, and routing distinct. |

### [cap-forecast/architecture.html](../../website/cap-forecast/architecture.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `meta-framing` | One pure forecasting core. One operational owner. One public explanation. | Use the question answered by the responsibility diagram. |
| Change | `current-state` | A second operator gate still exists | Name the approval and publishing decisions discussed in the plan. |

### [cap-forecast/data-plan.html](../../website/cap-forecast/data-plan.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `concrete-subject` | only when the pair is identifiable | Name the condition that makes a pair usable. |
| Change | `invented-labels` | a calibration-grade fresh and settled raw pair | Distinguish available observations from the readings the proposed calibration needs. |
| Change | `format-fit` | Eligibility is stricter than “two timestamps” | Identify the decision the eligibility criteria support. |
| Change | `meta-framing` | Token semantics matter | Start with the accounting rule the adapter must follow. |

### [cap-forecast/forecast-v1.html](../../website/cap-forecast/forecast-v1.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `reader-goal` | Start with a cohort heuristic we can explain and falsify. | Name the proposed method and its input. |
| Change | `word-choice` | genuinely similar | The cohort criteria define similarity. |
| Change | `meta-framing` | The result is more than a number. | Name the information available beside each forecast. |

### [cap-forecast/index.html](../../website/cap-forecast/index.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `meta-framing` | The plan in five focused pages | Keep the count that helps readers navigate the plan. |
| Change | `meta-framing` | Start with the semantic trap | Describe the reading order using the subjects of the linked pages. |
| Change | `concrete-subject` | The reviewable source of truth | Identify what the link opens. |

### [cap-forecast/problem.html](../../website/cap-forecast/problem.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `concrete-subject` | The percentage is observable. The denominator is not. | Identify the observed quantity in familiar terms. |
| Change | `word-choice` | Why the naive formula fails | Remove the judgment about the formula and identify the missing inputs. |
| Change | `meta-framing` | Scientific consequence | Name the window type that limits the inference. |
| Change | `reader-goal` | UI rules that protect meaning | Tell readers what the display rules apply to. |

### [cap-forecast/slices.html](../../website/cap-forecast/slices.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `meta-framing` | Six small cards, ordered to learn before deciding. | Preserve the count and proposed status while identifying the work. |
| Change | `concrete-subject` | shadow-test, expose the card | Translate shadow testing and the card display into concrete steps. |
| Change | `current-state` | Dependencies that GO does not erase | Describe what readers will find in the section. |

### [code-review/index.html](../../website/code-review/index.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `reader-goal` | Use a small set of explicit metrics | Name the task that the metric definitions support. |

### [context-cost/index.html](../../website/context-cost/index.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `reader-goal` | Your context has a running cost. | Identify the choice the calculator supports. |
| Change | `word-choice` | what compaction buys | Name the three scenarios and make clear that the costs are estimates. |

### [cost-frontier/dial.js](../../website/cost-frontier/dial.js)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `reader-goal` | One slider. | Give the control an action and explain the unit of cost. |
| Change | `concrete-subject` | The bill follows the dial. | Explain how a dial change affects the estimate. |
| Change | `concrete-subject` | Its own evidence class, F. | Define the evidence label beside the fleet results. |

### [cost-frontier/frontier.js](../../website/cost-frontier/frontier.js)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `claims-evidence` | Figures in the text are the lab's claims | Identify who supplied the figures and preserve the qualification. |

### [evidence/agent-studio-usage/index.html](../../website/evidence/agent-studio-usage/index.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `reader-goal` | Token and list-price aggregates | Tell readers which quantities they can compare in the snapshot. |

### [finder/index.html](../../website/finder/index.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `concrete-subject` | Each task uses one board | Define the comparison group and when the threshold is set. |

### [human-friendly-language/index.html](../../website/human-friendly-language/index.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `meta-framing` | Clear words. Measured quality. | Name the languages and task covered by the measurements. |
| Change | `concrete-subject` | Latest row of the strongest evidence status | Explain which result appears when several measurements exist. |

### [index.html](../../website/index.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `reader-goal` | The cost of capability | Name both axes of the homepage comparison. |
| Change | `reader-goal` | what AI models can do with what each task costs | Tell readers which measurements support their decision. |

### [library.html](../../website/library.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `process-history` | The new audit | Remove the relative date while keeping the sample and source. |
| Change | `reader-goal` | Code review is a capability of its own | Identify what the linked studies let readers do. |

### [models/benchmark-detail.html](../../website/models/benchmark-detail.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `concrete-subject` | meet the reference point estimate on the selected score and cheaper | State both selection conditions as tests. |

### [price-history/index.html](../../website/price-history/index.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `word-choice` | a point of benchmark capability | Name the unit and distinguish the estimate from actual spend. |
| Change | `concrete-subject` | What the same request bought | Identify the quantities a reader can compare on the timeline. |

### [provider-quota-dashboard/index.html](../../website/provider-quota-dashboard/index.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `claims-evidence` | kept honest when evidence is incomplete | Replace the claim of honesty with what a reader can inspect. |

### [task-class-routing/index.html](../../website/task-class-routing/index.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `invented-labels` | Human-calibrate the defect checklist | Identify who calibrates the checklist and what gets randomized. |

### [task-complexity/index.html](../../website/task-complexity/index.html)

| Decision | Voice rule | Original wording | Reason |
| --- | --- | --- | --- |
| Change | `claims-evidence` | This is a transparent heuristic | Describe what the similarity calculation measures. |

### Deliberate editorial keeps

| Decision | Page and wording | Reason |
| --- | --- | --- |
| Keep | 404, “Page not found”, and the homepage link | The visitor gets the error and a way to continue. |
| Keep | Calculator and Model benchmarks redirects, “The calculator has moved” and “Open the Models explorer” | Both fallbacks identify the destination for a reader using an old URL. |
| Keep | Shared navigation, “Model finder”, “Price history”, “API” | These are the names readers see at the destinations. |
| Keep | Models explorer, “Scores use the best reported setting on each board. Measured spend uses that same setting.” | The second sentence ties the cost to the selected score. The original short explanation also passed the mobile layout check. |
| Keep | Routing policy, “GPT-6.2 Sol is the fleet default” | The dated policy distinguishes the default from models available for explicit escalation. |
| Keep | Homepage and Atlas, “Cheapest sufficient” | The method defines the cutoff beside the picks. Changing the term would make the chart legend and the pick harder to match. |
| Keep | Task studies, “Policy baseline”, “Controlled pilot” and “Controlled evidence” | These labels correspond to different kinds of evidence. A policy recommendation can exist without a measured outcome. |
| Keep | Language matrix, dashes for missing comparable measurements | The adjacent explanation prevents a missing measurement from reading as a score of zero. |
| Keep | Forecast examples, “Illustrative values only” and “Uncalibrated” | The examples show proposed output. Both labels matter when someone compares a forecast with available quota. |
| Keep | API and README code, field names, status names, sample output and commands | Developers need the spelling, types and units expected by the examples and their callers. |
| Keep | Generated chart and table data, vendor quotations, study names, dated evidence and model settings | The data and attributed text identify the measurements readers can reproduce. The review covers these strings without editing the records. |

## Claims to verify

These wording decisions preserve the published claims. Factual corrections need separate evidence.

| Decision | Page and final quote | What to verify |
| --- | --- | --- |
| Keep | README, “A hard-coded price gives the wrong cost for every historical run.” | Check the scope of “every”. A run whose effective rate equals the hard-coded rate is a possible exception. |
| Keep | Benchmark Atlas, “Every number links to its source.” | Check the coverage of that promise for derived figures, summaries and interactive views as well as benchmark points. |
| Keep | Atlas mission results, “List prices misled you often, as they do most buyers.” | A mission score does not supply a population estimate for buyers. Identify the source for “most buyers”. |
| Keep | Cap forecast, proposed slices, “Studio package consumption remains blocked until the operator completes the one-time publishing step” | The architecture page says “TokenEconomy 0.2.0 is published on nuget.org.” Confirm whether the historical gate still applies to any package the proposal needs. |
| Keep | Controlled benchmarks, “the library may recommend from evidence, but it does not route work” (now “The library can use the results to recommend models. It does not route work.”) | Confirm whether “the library” refers specifically to the benchmark component. The API guide also documents `ModelRouter.Route`. |
| Keep | Context cost, “Each follow-up reads the session history again.” | Confirm the intended scope across providers, especially when a provider reuses a cached prefix. |

## Preservation check

The diff script read the baseline from Git and compared the ordered tokens in each tracked file under `website/` and in `README.md`. The numeric comparison includes digits in expressions, code, identifiers, dates and prices. The separate checks also compare written calendar dates, catalog display names and IDs, absolute URLs, HTML attributes, Markdown destinations and code examples. Comparing in file order retains repeated values. Binary assets were compared byte for byte.

The comparison script produced the following counts against `74e9e4b9881e433ebabf229037bc68d74f8e1445`.

```text
112 tracked files checked, including 25 byte-identical binaries
numeric tokens: 54446 baseline occurrences, 0 files differ
dates: 4434 baseline occurrences, 0 files differ
absolute URLs: 2471 baseline occurrences, 0 files differ
catalog model names and IDs: 3530 baseline occurrences, 0 files differ
HTML / Markdown link targets: 1195 baseline occurrences, 0 files differ
Markdown fenced examples: 14 baseline occurrences, 0 files differ
HTML tags and attribute lists: 10960 baseline occurrences, 0 files differ
HTML code examples: 36 baseline occurrences, 0 files differ
```

## Verification

The Release solution build passed with zero warnings and errors. A local package contained the reviewed README byte for byte. The test project passed all 32 tests matching `FullyQualifiedName~Website` and all six matching `FullyQualifiedName~.Architecture.|Category=Guard`. Style lint passed with `dotnet format style --verify-no-changes --severity error`.

All checks in `scripts/check-website.mjs` passed across the initial run and the focused retry. The initial mobile Models run recorded a cumulative layout shift of 0.1705 against a limit of 0.05. After restoring the original Models method text, the same check recorded 0.0240 at 390 px. The context cost, language, dial and Atlas layout checks then completed. The website check definitions and thresholds are unchanged.
