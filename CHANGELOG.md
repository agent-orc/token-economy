# Changelog

All notable changes to TokenEconomy are recorded here (Keep a Changelog,
SemVer; pre-1.0 the public API may still shift).

## [Unreleased]

## [0.7.0] - 2026-12-30

### Added

- [Benchmark routing](docs/model-routing-api.md#route-an-assessment) selects the cheapest setting that meets a band’s target under provider quotas. Decisions include dated evidence, alternative settings, pin warnings and a wait reason when no setting qualifies (TE-144).
- Added [RoutingAssessment](docs/model-routing-api.md#assess-a-task-before-routing) to build a prompt, check quotes and score five answers locally. Unusable answers fall back to the existing text estimator with a reason (TE-143).
- Added Claude Opus 5.6 and Claude Sonnet 5.6 (released 2026-12-21, at the 5.5 prices) to the price catalogue, `KnownModels`, the release dates, the dated price snapshot and the migrations, with Claude Code 2.1.354 as minimum version (TE-124). The [December 21 refresh](docs/model-catalogue-refresh-2026-12-21.md) records the vendor sources.

### Fixed

- `ModelBenchmarkMatrix` and the website generator cost the declared token assumption as one request whose prompt is input plus cache tokens, so prompt-size tariffs (GPT-6 Astra, Sol, Luna) get a cost per task and a blended price again; the new `ModelBenchmarkCell.PriceTier` / `priceTier` names the tier used. `FindCandidates` calls a model cheaper only by cost per task, never by a lower price per token alone (TE-130).
- `ProviderQuotaDashboardBuilder.Build` places runs in the trailing and quota windows by `ExecutedAtUtc`, and `ModelRunViews` groups by execution day, so a later card update no longer pulls an old run into the current window (TE-130).

### Changed

- The finder now ranks Mechanical work, Feature work and Hard engineering on the AA Coding Agent Index v2.1 using published cost per task (TE-142).
- Routing policy 2026-12-21 and the effort dial use Opus 5.6 and Sonnet 5.6 wherever they used Opus 5.5 or Sonnet 5.5, at the same effort levels, by owner decision of 2026-12-21 (TE-124). The evidence is provisional: the Opus 5.5 fleet cohort stays under Opus 5.5, and effort-dial rung ids change from `*.claude.opus-5-5-*` and `*.claude.sonnet-5-5-*` to `*-5-6-*`. Claude migration proposals now target the 5.6 models.
- The homepage loads its fleet estimate and change list from the new generated `website/data/homepage-updates.json`, a projection of the price history, routing policy and effort dial, instead of the full files. Its JSON drops from 361,805 to about 17,000 bytes; the public files keep their names and content (TE-124).

### Website

- Explore, Compare and the model pages show the right cost per solved task on pass-rate benchmarks instead of `$0` or `NaN×`, and the finder cost bars have their real lengths again (TE-139). `solvedCost` counts a missing or `null` page count as one page. `scripts/test-homepage.mjs` checks every priced setting against the finder rules and opens every model page and Compare on every board.
- The code examples on the homepage, the library guide, the API guide, the code-review page and in the README use Claude Opus 5.6, Sonnet 5.6, GPT-6.2 Sol and GPT-6.3 Astra, and their result comments match a run against the source (TE-131). They state that they need TokenEconomy 0.6.0, the `<Version>` now declared in `Directory.Build.props`. The code-review examples keep Fable 5.1 and say so, because it is the newest Claude model with code-review results. `scripts/check-example-models.mjs`, part of `scripts/check-website.mjs`, fails an example that names a model with a newer version in the same family unless it is marked `// Historical:`, and a stated package version that differs from the build. `scripts/run-code-examples.mjs` compiles and runs every example.
- Added the published Claude Opus 5.6 and Sonnet 5.6 results to ARC-AGI-2, the AA Coding Agent Index v2.1, GDPval-AA, OSWorld 2.1 offline, Chartography and ExploitBench, plus a new AA Intelligence Index v5.1 board and Anthropic's own Terminal-Bench 4.1 runs, with source, retrieval date and cost per task where published (TE-125). Opus 5.5 and Sonnet 5.5 leave only the boards where their successor has a row; the model finder now applies the same per-board rule instead of dropping every predecessor. [Sources, finder changes and boards without a result](docs/research/claude-5-6-refresh-2026-12.md).
- Keep the highest-scoring and cheapest sufficient model labels visible on every homepage cost frontier board, with shorter names when space is tight (TE-110).
- Stabilized the scrollbar gutter across the site and reserved the full homepage shortlist height before data loads (TE-108).
- Reserved the homepage benchmark layout and reduced its JSON transfer with a dedicated three-board data file (TE-107).

## [0.5.0] - 2026-12-15

### Added

- Added GPT-6.3 Astra to the price catalogue and `KnownModels` with a test-only Codex pin, plus direct API tariffs for GLM-5.4 and MiMo-V2.6 Pro and Flash (TE-106). The [December 15 refresh](docs/model-catalogue-refresh-2026-12-15.md) records the vendor checks and Claude lifecycle changes.
- Added Gemini 4 Neon, Gemini 3.6 Flash, Gemini 3.5 Flash-Lite and Gemini 3.1 Pro Preview to the price catalogue and `KnownModels` (TE-100). Neon has a provisional, test-only Antigravity pin. The [December 13 refresh](docs/model-catalogue-refresh-2026-12-13.md) records Google’s endpoint redirects, the January 12 Gemini 4 cache-write tariffs, benchmark evidence and the new website projections.

### Fixed

- Fixed missing cheapest-sufficient and highest-scoring model labels in the homepage cost frontier chart at phone widths (TE-99).

### Changed

- Implemented the 13 December owner decision to use GPT-6.2 Sol for Codex defaults and GPT-6.2 Astra for explicit hard and creative escalation (TE-102, routing policy 2026-12-16). GPT-6.3 Astra remains a recorded candidate. GPT-5 models are superseded in the library price catalogue and removed from routing, recommendations and public website data. The dated tariffs still cost historical runs. See the [routing policy](docs/system/domains/model-routing-policy.md#december-13-decision-te-102) for the score bands and route-ID migration.
- Price snapshots 2026-12-13 and 2026-12-15 are marked as shipped in 0.5.0.

### Website

- Replaced the workload calculator with a [task-based model finder](https://agent-orchestrator.dev/token-economy/finder/): pick a task type and a rough difficulty, and the finder names the cheapest model that meets the quality bar on external benchmarks (TE-105). Existing calculator links open its monthly bill detail.
- Refreshed the Cost Frontier Atlas on 15 December 2026 with published scores and task costs, including GPT-6.3 Astra and the current Gemini models, and kept predecessor results on older boards where the successor has no score (TE-101). [Source and coverage notes](docs/research/atlas-refresh-2026-12-15.md).
- The Atlas and the model tools rank pass-rate boards by cost per solved task instead of price alone, the Atlas is featured from the homepage, and its controls sit above the plot (TE-103). Code examples now have syntax highlighting.
- Rewrote the website and README texts with the Voice writing rules (TE-104).

## [0.4.0] - 2026-12-13

### Added

- Refreshed the model catalogue on 17 November 2026 (TE-82): added Claude Fable 5.2, Claude Mythos 5.2, GPT-6.2 Sol, GPT-6.2 Astra, GPT-6 Cyber and Gemini 4 Hydrogen to `KnownModels` and the dated price catalogue, with Codex credit rates, Terminal-Bench 4.1 cost per trial and subscription accounting. New inventory stays restricted in routing until fleet compatibility is observed; Mythos 5.2 and GPT-6 Cyber also require vendor approval. Default routes, priors and fallbacks are unchanged. Sources: `docs/model-catalogue-refresh-2026-11-17.md`.
- Added Claude Code task defaults to the routing policy (TE-89, policy version 2026-12-08). The new `cliTaskDefaults` section and `ModelRoutingKnowledgeBase.CliTaskDefaultFor(cliId, taskType, triggers, coreScore)` give the defaults: Opus 5.5 medium for feature and bug cards, Opus 5.5 low for chores, and Opus 5.5 high for large and hard cards. A card is hard when it has a hard-card trigger or a core score of 70 or more. These answers supersede the Sonnet 5.5 medium and Haiku 5.5 low answers Agent Studio served under 2026-12-01. The effort-dial loader now throws when a policy default differs from `Pick` at the default position, or when a policy candidate is missing from the dial. Sonnet 5.5 medium is recorded in both catalogues as a trial candidate, and the policy defines its measurement plan.
- Added the effort dial and the 17 Nov research to the Cost Frontier page (TE-84): the Quality dial tab is now one 'frugal to strong' slider that shows, per kind of work and CLI, what would run and the expected cost per accepted task, with the cheapest sufficient and strongest settings, creative work with AA-3D (intervals, the excluded-before-vote limitation, missing rows) and WebDev Arena, an example month, cost drivers, quoted subscription statements and the anonymised fleet cohort (class F). A new Effort ladders tab compares Opus, Sonnet and Haiku 5.5, GPT-6.1 Sol, Terra and Luna by reasoning level on Terminal-Bench 4.1, ARC-AGI-2 and the Intelligence Index, with every cheaper-model-at-a-higher-level verdict. `tools/EffortDialSiteData` projects `website/data/effort-dial.json` from `EffortDial.Default`; `WebsiteEffortDialDataTests` and `scripts/test-cost-frontier-dial.mjs` keep it equal to the library and enforce the page rules.
- The Atlas adds Terminal-Bench 4.1 (TE-82 rows) and the current Fable 5.2, GPT-6.2 Sol and Astra and Gemini 4 Hydrogen. Claude Fable 5.1 and GPT-6 Astra are marked superseded in a lifecycle-only 2026-11-27 price snapshot (no rate changed); their rows stay in the catalogue and leave the page. ExploitBench and MMMU are parked because only one current model has a row.
- Added the 'frugal to strong' effort dial (TE-83): `EffortDial` with `Pick`, `PicksAt`, `ExpectedCostsAt`, `Escalate`, `CostOf` and `Parse`, backed by the schema-validated `catalog/effort-dial.json`. Ten work classes (mechanical, feature logic, UI judged on visual quality, hard, review aspect, review decision, research, summary, orchestrator chat, creative) each have ordered Claude and Codex ladders with evidence references, slider bands, unconditional and conditional floors (`code-change`, `correctness-critical`, `security-relevant`), escalation-only rungs and recorded candidates. The default position reproduces the 17 Nov owner decision (medium for normal cards, high for hard cards, Opus 5.5 low for review aspects).
- Added expected cost per rung as a list-price range from fleet or benchmark anchors, with a cache-read-share reprice (gpt-6.1-sol high: 0.63x gpt-6-sol), Codex Standard credits from the official rate card, a Claude list-price proxy flag and a slot for a measured weekly-limit weight. Classes without an anchor report `Unknown`, never zero.
- Added evidence class **F (measured in our fleet)** via `EvidenceClasses`; benchmark rows accept it only with an own-run context and a case count. Seeded the anonymised 28-day Agent Studio coding cohort (20 Oct to 17 Nov 2026) and its cache-read observations.
- Added `BenchmarkCapabilityClass.CreativeBuild`, `BenchmarkEvidenceCatalog.Creative` and `FindResult`, with 76 rows from AA-3D, WebDev Arena, Arena 3D and Design Arena retrieved 2026-11-27, mapped to the owner's creative rubric (originality, design, game feel, technical execution). The rows are kept out of the coding catalogue, so website projections are unchanged.

### Changed

- Re-verified the price catalogue against vendor pricing pages on 2026-12-10 (TE-96, current snapshot 2026-12-10). 41 of 44 listings were confirmed, and 11 new price periods were recorded; earlier periods are preserved. GPT-5.6 Sol rises to $5/$30 per million input/output tokens from 1 December. GPT-6 Rosalind falls to $10/$50. GPT-6 Sol, Luna and Astra, GPT-5.6 Luna and Terra, and GPT-5.5 and GPT-5.5 Pro gain their long-context tariffs above 272K prompt tokens. Gemini 4 Carbon (from 1 December) and GPT-6 Cyber get their first verified prices.
- Price snapshots 2026-10-27 to 2026-11-02 are marked as shipped in 0.3.9, and 2026-11-17 to 2026-12-10 as shipped in 0.4.0.

### Website

- Rebuilt the public site on one design system (TE-90, TE-94, TE-97): a new homepage with the cost frontier chart (TE-95), a models explorer (TE-91), a workload cost calculator (TE-92), an interactive price history (TE-93), one shared page header and content width, and a freshness line on every page. TE-98 recorded a benchmark against leading LLM price and benchmark sites in `docs/research/website-benchmark-2026-12.md`.
- The headless test browser now emulates page focus, so the keyboard checks also pass in full headless Chrome on CI.

## [0.3.9] - 2026-11-02

### Added

- Verified GPT-6.1 Terra, restricted GPT-6 Rosalind, GPT-5.6 Cyber, Rosalind Research/Discovery, and Claude Mythos 5/5.1; restricted listings cannot enter recommendations. Added separate one-hour and twelve-hour cache-write tariffs with explicit retention selection.
- Added `ModelPrice.CacheWriteOneHourPerMTok`, `ModelPrice.CacheWriteTwelveHourPerMTok`, `ModelPrice.CacheWriteSupported`, and `TokenUsage.CacheWriteRetention`. An unavailable requested retention returns `PriceStatus.UnsupportedCacheRetention` with no total.

### Corrected

- Corrected Claude Sonnet 5.5 cache reads from $0.20 to $0.10 per million tokens for the original 2026-09-28 tariff. This is a transcription correction, so Studio and Quality Studio recalculate historical cache-read cost at the corrected rate. Removed Gemini 4 Carbon's unverified API price. No other existing base input/output/read rate changed.

### Changed

- Added October 20 OpenAI twelve-hour cache writes (2.5x input), Terra short/long context rates, and separately documented Fast/Ultrafast and regional uplift. Marked GPT-6 Sol as available but off the flagship list; 6.1 Sol and Terra are selectable provisional pins with a conservative Codex 0.166.0 floor. Sonnet 4.5 migration now proposes Sonnet 5.5 and is not automatic. Recorded the October 28 eligible Pro/Business API credit benefit separately from Codex quotas.
- Removed `minimal` from GPT-6.1 Sol's supported Codex effort ladder; the provider lists `low` through `max`, and no successful CLI `minimal` execution is documented.

- Rechecked the Haiku 5.5, Gemini 4 Argon, and Gemini 3.8 Flash tariffs, cache rates, release dates, and routing limits against primary vendor documentation on 2026-10-27; refreshed current price provenance and the generated website price history (TE-62 review delivery).

## [0.3.8] - 2026-10-21

### Added

- Added a sourced subscription catalogue, a per-login OpenAI plan and model mapping API, plan-change warnings, and dated quota/token observation logs (TE-63).
- Added Claude Haiku 5.5, Gemini 4 Argon and Gemini 3.8 Flash to the sourced, dated price catalog, `KnownModels`, release dates, routing knowledge, website data and price snapshot. Gemini Standard prices include their announced December 2026 and January 2027 changes. Missing cache-write tariffs remain unknown.
- Added whole-request prompt-size tiers and explicit ambiguity for costs without a per-request prompt length. Haiku 5.5 uses the 100K threshold, and GPT-6.1 Sol now uses its documented 272K threshold.
- Added a proposal-only Haiku 4.5 → 5.5 migration. Haiku 5.5 is an explicit bounded classification/auto-tagging/fixture pin, with Sonnet low retained as the coding economy floor. Gemini models are test-only pins without default routes, automatic migrations or fallbacks; their orchestration access path remains unresolved.
- Made Claude Sonnet 5.5 selectable for explicit pins after the operator verified Claude Code 2.1.305. Added documented CLI version gates for Sonnet 5.5 (2.1.284) and Haiku 5.5 (2.1.293), preserving correctness floors, default routes, and existing pins.

### Documentation

- Documented the Antigravity CLI provider and the test-only Gemini 4 Argon and Gemini 3.8 Flash pins in the routing policy next to the Sonnet/Haiku 5.5 entries. The 2026-10-16 price snapshot is first shipped in 0.3.8.
- Added the TE-61 concept Dossier for a versioned CLI integration domain and citable source register, including schema proposals, source conflicts, migration plan, and implementation card cut.

## [0.3.7] - 2026-10-09

### Added

- Added GPT-6.1 Sol with a September 29 release date, OpenAI-sourced short-context prices ($2/$0.10/$2.50/$10 per MTok), a dated snapshot, and generated catalogue views. The provider also prints a long-context tariff ($4/$0.20/$5/$15), recorded as a note.
- Added a proposal-only GPT-6 Sol → GPT-6.1 Sol migration and selectable, provisional routing support for explicit pins. Source `max` and `ultra` pins require an explicit `xhigh` downgrade. No route, task-class prior, or fallback changed.

## [0.3.6] - 2026-09-29

### Changed

- Refreshed the model catalogue against vendor price pages, model and CLI
  documentation retrieved 2026-09-29 (TE-59). Every current rate is unchanged
  and re-verified except GPT-5 Codex, which is no longer on the OpenAI rate
  card. Corrected Codex ladders from the Codex CLI model catalogue and runner
  probes: GPT-6 Sol and GPT-5.6 Sol/Terra are `low`–`max` plus `ultra`, GPT-6
  Luna and GPT-5.6 Luna `low`–`max`, GPT-5.5 `low`–`xhigh`; `minimal` is
  rejected by these models. Claude Opus 5, 4.8 and 4.7 gain `xhigh`, Sonnet 4.6
  loses it, and Haiku 4.5's levels are marked nominal. The GPT-6 Sol/Luna
  successor migrations become ladder-compatible but stay proposal-only. Routes,
  score bands, floors and fallbacks are unchanged. Added lifecycle warnings:
  GPT-5.4 Mini is rejected by Codex with ChatGPT sign-in (HTTP 400 on the
  runner) and GPT-5.5 leaves Codex on 2026-10-14. The website matrix is now
  dated 2026-09-29.
- Made the public benchmark matrix open on the September 25 Intelligence Index
  v4.3.2 Sol/Luna comparison while preserving older versions as selectable
  history. Added a policy-to-catalogue assertion for Astra's `ultra` support
  and a regression test for the current benchmark default (TE-57 review fix).
- Rebased Luna/medium and Sol/medium+xhigh core routes on GPT-6 in policy
  2026-09-25; retained Terra and all score/floor/reissue rules. New-card class
  priors prefer GPT-6, with priced GPT-5.6 operator alternatives and separately
  attributed historical outcomes. Added the public policy view and refreshed
  generated routing, benchmark and recommendation data (TE-57).
- Corrected September 25 Codex reasoning support and runner availability from
  operator evidence. GPT-6 Sol/Luna source ultra pins require an explicit xhigh
  downgrade; both migrations stay proposal-only. Retained Claude 5 overrides
  and documented Opus 5.5's dated price advantage (TE-57).
- Added dated OpenAI DeepSWE and Artificial Analysis v4.3.2 Sol/Luna evidence,
  retaining provisional local routing status, plus an 80-card confirmation
  protocol. External API max scores do not establish CLI max support (TE-57).

### Added

- Added Claude Sonnet 5.5 (released 2026-09-28, $2 / $0.20 / $2.50 / $10 per
  MTok) to the price catalogue, `KnownModels`, release dates and routing
  knowledge as `unsupported` until the runner's Claude Code reaches v2.1.284.
  Added dated, hash-pinned price snapshots under
  `src/TokenEconomy/catalog/price-snapshots/`: 2026-09-24 (as shipped in 0.3.5)
  and 2026-09-29, which is the embedded catalogue. See
  `docs/model-catalogue-refresh-2026-09-29.md` for the diff and sources (TE-59).
- Added the human-friendly language catalogue and schemas, German/English
  research seeds with five verified primary studies, typed language thresholds
  for model suggestion/evaluation, and measured sample-cost ranking with stable
  ties. Added eight text-work priors, a validating append-only Voice Lint import
  command with source mirrors, a generated website matrix and cost/quality
  view, intake/API documentation, and catalogue/import/routing/browser tests
  (TE-56). Unmeasured scores and costs remain unknown; correctness tiers and
  machine policy are unchanged.

- Added advisory card-economics decisions and dated Agent Studio cohort import,
  with corrected Codex cache accounting, model-level cost observations,
  organisation refusal evidence, and explicit subscription-attribution unknowns (TE-53).

## [0.3.5] - 2026-09-24

Changes tagged as 0.3.1 through 0.3.5 were not split into per-version sections;
they accumulate below.

### Added

- Added Claude Opus 5.5, GPT-6 Sol, and GPT-6 Luna to the dated price catalog,
  generated `KnownModels`, release-date documentation, proposal-only migration
  catalog, and provisional routing knowledge. The additions retain the existing
  default tiers, task-class recommendations, provider fallbacks, and bare
  GPT-5.6 `sol`/`luna` aliases; no exact-model benchmark rows were added because
  no dated identical-case public evidence was available (TE-55).

- Added a pure context-session cost forecast, dated evidence and three workload presets,
  plus a responsive long-context explorer with live catalogue repricing, cache expiry,
  compaction, restart comparisons and CSV/JSON exports (TE-54).

- Added the Agent Studio repository preparation definition: `.agent-studio/project.yml`
  (schema version 1, dotnet-only stack, pinned SDK via `global.json`, build/test/lint
  commands, the routine test suite, declared cache paths, capabilities, and non-secret
  environment), a POSIX `.agent-studio/prepare` that runs `dotnet restore`, and a
  `.agent-studio/prepare.ps1` Windows entry point that runs the POSIX script under Git
  Bash for hosts where the gate starts PowerShell with a cleared environment (TE-52).

- Added a dedicated controlled-benchmarks website page with newcomer-focused
  method, scope, suite mapping, generated result tables, column legend,
  publication commands, and provenance; the index now keeps a generated
  three-sentence teaser, and the external benchmark matrix cross-links the
  local studies (TE-51).

- Added schema-backed, append-only benchmark type and model/effort result
  catalogs, plus the pure `ModelBenchmarkMatrix` API for single or weighted
  benchmark scores, dated prices, published task metrics, declared-assumption
  cost, score per dollar, reference deltas, 90-day freshness, and ranked
  at-least-as-good/cheaper candidate recommendations. Seeded verified Artificial
  Analysis, DeepSWE, Terminal-Bench, SWE-bench Verified, and repository-owned
  controlled-setup definitions and evidence; added the generated public matrix,
  evidence page, repeatable refresh script, source recipe, and refresh log
  (TE-46).
- Added GPT-6 Astra to the dated price catalog and `KnownModels`, and appended
  GPT-5.6 Sol's September promotional price without rewriting its earlier
  history. Astra remains explicitly unsupported by routing policy version
  2026-07-24; external benchmark evidence does not silently change correctness
  floors (TE-46).

- Added the schema-backed `model-migrations.v1.json` catalog for Agent Studio's
  `latestInFamily` strategy. It records Claude Opus 4.5-4.8 to Opus 5, Claude
  Sonnet 4.5/4.6 to Sonnet 5, GPT-5.5 to GPT-5.6 Sol, Haiku and Mini retention,
  and proposal-only GPT-6 Astra, with cost classes, reasoning-ladder and
  context compatibility, repository evidence, safe-auto gates, and the five
  Agent Studio task-class route sets plus quota-aware alternatives (TE-45).

### Changed

- Replaced the library website's Agent Studio usage-dashboard section with one
  checked, dated `ComputeCost` example from a real document run. The complete
  by-model, document-class, card-task-class, reissue-count, and session-turn
  aggregates now live on a dedicated Agent Studio evidence subpage; their
  generated source snapshots remain unchanged (TE-48).
- The public token-efficiency matrix now resolves cost at its current data
  date, shows input, output, and effective cached-input list prices with their
  valid-from date, and explains capability, cost, effort, selection, and task-fit
  terms. Website generation now rejects a priced catalog model whose published
  cost class is unknown; two unlinked operator mockups explore compact
  model-first and task-class-first presentations (TE-47).
- The public model benchmark matrix now supports linkable benchmark, reference,
  effort, and optional comparison selections; recomputes evidence-backed deltas
  and cheaper candidates in the browser; marks Codex/Claude model families;
  highlights selected cells; and folds evidence and provenance details into a
  less cluttered responsive table (TE-49).
- Replaced the public website's eleven-link top bar with shared Library,
  Evidence, and Project dropdowns; added keyboard and no-JavaScript fallbacks,
  a narrow-screen accordion, and automated navigation-drift and local-link
  checks across every static page (TE-50).

- Claude Sonnet 4.6 now carries its confirmed dated-snapshot alias
  (`claude-sonnet-4-6-20260301`), matching the id recording CLIs actually
  report; previously only the bare `claude-sonnet-4-6` id resolved, so a
  recorded run under the dated id fell through to `UnknownModel` even though
  the model was fully priced. Claude Opus 5, Claude Sonnet 5, and Claude
  Sonnet 4.6 now cite a dated official Anthropic pricing source (URL +
  retrieval date), the same evidentiary bar as the GPT-5.5 family (TE-41). No
  dated-snapshot alias is registered yet for Claude Opus 5 or Claude Sonnet 5
  — none has been observed failing resolution — but the catalog entries now
  document where to add one if that changes (TE-44). The routing policy's
  `claude-sonnet-4-6` alias list and the generated
  `docs/model-routing-knowledge.md` report now mirror the new alias.
- Every catalog listing now carries a `DisplayName` (e.g. `"Claude Sonnet 5"`,
  `"GPT-5.6 Sol"`), so a consumer can render a friendly model label straight
  from `ModelPriceCatalog.Default.Find(model)` instead of maintaining its own
  partial, drifting naming table (TE-44).

- Added a versioned 14-class task taxonomy and public
  `TaskClassRecommendationCatalog` for Agent Studio card creation, including
  ranked equivalent model/thinking sets, separate quota-aware selection,
  strong-ideal Planning and Decision-Making semantics, rationale/evidence
  versions, outcome cost, and policy-safe downgrade boundaries. Added
  retry-aware tokens/cost-per-accepted-outcome calculations. Published controlled HTML/UI and
  source-code-review pilots, retained QS observational context separately, and
  added the English task-class studies website with the remaining slice plan.

### Changed

- GPT-5.5 recorded usage now resolves case- and dot/dash-insensitively to
  confirmed standard API list-price history instead of remaining unknown.
  GPT-5.5 Pro and the limited-preview GPT-5.5 Cyber variant are also cataloged
  with official launch dates, callable aliases, source URLs, and explicit
  short-context/cache-write caveats.
- The public website now leads with typed `SuggestModel` usage and a generated
  `ModelEfficiencyMatrix.Describe` table, explains the six canonical complexity
  criteria and dated chart provenance, highlights code without dependencies,
  and exposes visible `file://` data fallbacks. The project-status and quota-cap
  plan sections were removed, and the footer now links to the family hub and
  central imprint/privacy page.
- Coding A/B benchmarks now dispatch `claude-*` variants through Claude Code,
  and the palindrome repair setup compares the policy's Sonnet 5/high fallback
  with Terra/medium and Sol/medium over three repetitions each.
- Document-to-text reports now separate CLI/host infrastructure failures from
  completed capability misses. The website publishes those rows as not
  attempted, annotates current routing lifecycle state, and flags the retired
  Claude Opus 4.1 evidence. Its Codex route also consumes the host clean home
  unchanged and avoids an unsupported nested sandbox on externally isolated
  benchmark workers.

### Added

- Four curated hard coding benchmark fixtures covering an off-by-one boundary,
  Unicode normalization under a Turkish locale, a two-file wire-contract bug,
  and an underspecified repair prompt. Each published setup runs three
  repetitions across Sol, Terra, and Claude Sonnet 5. Reports no longer
  manufacture a winner when every attempt fails.

- Strongly typed model identifiers through `ModelId` and the generated
  `KnownModels` constants, with forwarding overloads across pricing and
  efficiency APIs. A byte-identical generation test keeps the checked-in
  constants synchronized with every canonical price-catalog entry while the
  existing string and alias interoperability surface remains unchanged.

- Confirmed standard API list-price histories for GPT-5.6 Sol, Terra, and Luna,
  including the 2026-07-30 Terra and Luna reductions, plus GPT-5.4 mini pricing.
  Every entry carries official OpenAI source URLs and retrieval dates, and a
  regression test now costs a representative GPT-5.6 Sol run.

- A versioned Quality Studio review-evidence stream for the `review` task
  class: strict drop schema, append-only per-run importer, model/thinking/CLI/
  aspect cohorts, confirmed-versus-dismissed finding metrics, provenance, and
  conservative observational confidence gates. The generated routing knowledge
  and efficiency matrix expose per-model review quality and evidence strength;
  fixtures and sparse data remain `insufficientEvidence` and cannot produce a
  `SuggestModel` candidate.

## [0.3.0] - 2026-08-09

### Changed

- Removed the unavailable Glasswing-only model from the pricing and routing
  catalogs and from all derived website and routing-evidence projections. Raw
  benchmark results remain unchanged as append-only historical evidence.

### Added

- An Agent Studio task-admission adapter that persists intake estimates, routes
  before every attempt with run-scoped quota evidence, consumes the newest
  classified reissue outcome, and records a complete immutable launch/wait
  decision without rewriting card configuration. The expanded task-storage
  import contract and accessible operator fragment retain recommendation,
  selection, score, floor, source, policy/provisional state, quota fallback,
  pin warning, and wait reason. An end-to-end fixture covers initial routing,
  equivalent-provider quota fallback, semantic promotion, terminal ingestion,
  and deterministic replay.

- Durable Agent Studio routing decisions, append-only attempt observations, and
  versioned outcome classifications joined by stable IDs. Imports and model-run
  views now retain actual model/thinking level, policy version, tokens,
  duration, cost status, review result, and reissue reason. Semantic and
  substantive C/D outcomes update evidence and promote the next core attempt;
  infrastructure, stale-base, broken-host, cancellation, quota, and delivery
  failures do not. Replay tests protect historical decisions while regenerated
  schema-version-2 evidence incorporates later outcomes.

- A public deterministic `ModelRouter.Route` API that composes the existing
  complexity worksheet, versioned routing policy and knowledge, efficiency
  matrix suggestions, benchmark qualification, trust evidence, workflow
  capabilities, available CLIs, provider quota/budget state, and operator pins.
  Results retain recommended and selected routes, the score worksheet and
  correctness floor, all evidence versions, source/reason, pin warnings, and
  uncertainty. Equivalent-provider fallback precedes the tightly bounded
  one-tier quota downgrade; no capacity or cost state can cross a hard or
  semantic-reissue floor.

- An auditable upfront routing worksheet in `TaskComplexityEstimator` aligned
  with the canonical weighted criteria, score boundaries, and hard floors. It
  preserves token/duration/reissue point forecasts, adds evidence-backed ranges
  and missing-history coverage, imports expected (never eventual) scope, and
  supports leakage-safe explicit held-out backtests.
- A routing-grade provider availability snapshot alongside the retained
  historical quota dashboard. It reports provider/CLI availability, separate
  named quota windows with observed usage/headroom and reset, freshness and
  conservative warning states, decision-time price coverage, and explicitly
  inferred rate projections. Imported run views now retain CLI identity and
  unresolved cost counts; stale, missing, suspicious, unavailable, unknown,
  and unpriced evidence cannot appear healthy or as zero cost. The contract
  intentionally does not select a model.

- A deterministic routing-evidence pipeline that canonicalizes model aliases,
  keeps controlled benchmarks separate from Agent Studio observations, retains
  attempt-level mixed routes and explicit unknowns, and emits versioned cohorts
  with quality/reissue/resource coverage, provenance, observation dates, and
  confidence-gated qualifications. Observational cohorts never claim controlled
  validation, and source task files plus benchmark raw results stay append-only.

- **`claude-opus-5` onboarded** into the seeded pricing catalog and the
  efficiency matrix (TE-19). Priced at the confirmed Opus rate card
  ($5.00 / $25.00 per MTok, cache-read $0.50, 5-minute cache-write $6.25),
  profiled `Frontier` with the same `Low`/`Medium`/`High` effort ladder as the
  rest of the Opus family, and declared first in that tier so it is now the
  strongest coding default for heavy design. Consumers that read
  `ModelPriceCatalog.Default` / `ModelEfficiencyMatrix.Default` pick it up with
  no change of their own; cost class stays derived from the catalog.
- Token-usage charts on the website, rendered from a new generated
  `website/data/token-usage.json`: tokens per model, per document class, per card
  task class, per measured reissue count, and one measured session over time.
  Dollar figures are list prices resolved from the dated catalog at each run's own
  timestamp, and `WebsiteTokenUsageDataTests` re-costs the committed artifact
  through `ModelPriceCatalog.ComputeCost` so the site cannot drift from the
  library (TE-20).
- The embedded, schema-versioned native media capability catalog for Codex,
  Antigravity, and Claude Code, with exact-model then CLI-host pull lookup.
- The English media capability matrix, dated official evidence, and retained
  Codex image-generation benchmark (N=4). The reported 3–5× Codex cost factor is
  preserved as an unverified claim because the image tool exposed no comparable
  token or credit meter.
- An all-model document-to-text benchmark vertical with a versioned PDF,
  Word/RTF, SpreadsheetML and flat-ODF presentation hard-case corpus,
  deterministic visible/hidden-content oracles, append-only raw extraction
  evidence, and conservative per-model/per-document-type capability records.
- An end-to-end benchmark methodology covering controlled setups and capability
  corpora, deterministic fixtures and oracles, CLI execution, immutable result
  sidecars, statistical interpretation, and checked website publication.

## [0.2.0] - 2026-07-21

First release published to nuget.org.

### Added

- **Token-efficiency matrix + `SuggestModel` API** — the Selection axis of
  token-budget load management ("what do I get for my tokens?"), beside the
  pricing catalog and built on it (TE-2).
  - `ModelEfficiencyMatrix.Default` profiles **every** model in
    `ModelPriceCatalog.Default`: capability tier (`Frontier` / `Balanced` /
    `Light`), supported reasoning-effort levels, and a routing `CapabilityTier`.
    Ids, aliases and vendor all come from the catalog, so nothing is duplicated.
  - **Cost class is derived, not restated.** `CostClassOf(model, atUtc)` costs a
    fixed reference workload through the pricing catalog and buckets the result
    into `Economy` / `Standard` / `Premium`; an unpriced model is `Unknown`,
    never a guessed band. Because the derivation goes through price *history*,
    cost class tracks price changes over time.
  - **`SuggestModel(taskClass, budgetPressure, availableClis, atUtc)`** →
    candidates ranked best-first, each with a `Score`, a suggested effort, and a
    one-line English `Rationale` for the orchestrator's decision event and the
    load-distribution view. Capability fit leads; budget pressure tips the balance
    toward cheaper models (a downshift) without ever letting an underpowered
    model outrank a capable one. Only models whose CLI is in `availableClis` are
    ranked — a dry/absent CLI drops out with no launch attempt — and restricted
    (Glasswing-only) and deprecated models are never suggested. An empty result
    means "wait", never a bad launch.
  - `Describe(atUtc)` renders the matrix as inspectable `ModelEfficiencyRow`s
    (tier, cost class, effort levels, suitability for every task class).
  - Pure functions in `EfficiencyPolicy` (suitability grid, cost buckets,
    suggested effort) — the *knowledge*; the *policy* of when to downshift /
    throttle / wait stays in the admission algorithm, by design.

## 0.1.0 - 2026-07-10

The extraction milestone. Never published to nuget.org — 0.2.0 was the first
public release.

### Added

- **Pricing catalog + cost API**, extracted from `CodingAgentRunner.Pricing`
  (coding-agent-runner 0.5.0) into this standalone package under the
  `TokenEconomy` namespace (TE-1).
  - `ModelPriceCatalog` with `ResolvePrice(model, atUtc)`,
    `ComputeCost(model, usage, atUtc)`, `Find(model)`, and a `Listings` "list
    endpoint". `ModelPriceCatalog.Default` is the seeded catalog; you can also
    build one from your own `ModelListing` set.
  - **Prices have history.** Each model carries a list of `ModelPrice` entries
    keyed by `ValidFrom` (inclusive, UTC); a run's cost is computed with the
    price valid *at the run's timestamp*, so historic entries are kept, not
    overwritten — e.g. Claude Sonnet 5 seeds its introductory rate now and its
    standard rate from 2026-09-01.
  - **Unknown and unpriced models are explicit, never a silent `$0`.** An
    unknown id resolves to `PriceStatus.UnknownModel`; a known-but-unpriced
    model to `PriceStatus.NoPriceForDate`. In both cases `CostBreakdown.Total`
    is `null`.
  - `TokenUsage(Input, Output, CacheRead, CacheWrite)` input and a
    per-component `CostBreakdown` (`InputCost` / `OutputCost` / `CacheReadCost`
    / `CacheWriteCost` + nullable `Total`). Model ids and aliases resolve case-
    and dot/dash-insensitively (`claude-opus-4.8`, `gpt-5-6`, dated snapshots).
- **Seed data** for the Claude 4.x/5 families (confirmed input/output rates,
  with Anthropic's documented cache multipliers: cache-read 0.1x input,
  5-minute-TTL cache-write 1.25x input) and the OpenAI gpt-5.x families (known
  models with no published rate yet). Unconfirmed numbers are flagged
  `Unconfirmed` or left unpriced rather than invented.
- Dependency-free core targeting `net10.0`; ships XML docs and a symbol package.

[Unreleased]: https://github.com/agent-orc/token-economy/compare/v0.7.0...HEAD
[0.7.0]: https://github.com/agent-orc/token-economy/compare/v0.5.0...v0.7.0
[0.4.0]: https://github.com/agent-orc/token-economy/compare/v0.3.9...v0.4.0
[0.3.8]: https://github.com/agent-orc/token-economy/compare/v0.3.7...v0.3.8
[0.3.7]: https://github.com/agent-orc/token-economy/compare/v0.3.6...v0.3.7
[0.3.6]: https://github.com/agent-orc/token-economy/compare/v0.3.5...v0.3.6
[0.3.5]: https://github.com/agent-orc/token-economy/compare/v0.3.0...v0.3.5
[0.3.0]: https://github.com/agent-orc/token-economy/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/agent-orc/token-economy/releases/tag/v0.2.0
