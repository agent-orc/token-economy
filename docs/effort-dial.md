---
tags: [token-economy, execution-and-runner, decision, evidence]
taggingStatus: tagged
---

# Effort dial: one slider from frugal to strong (TE-83)

**Owner decision, 17 November 2026.** A single slider steers cost and usage. Its semantics are **frugal to strong**: the slider position directly picks a model and reasoning level for each work class, using that class's ladder. Usage follows from those picks; there is no weekly-budget target. Token Economy owns the ladders, the evidence and the mapping. Agent Studio shows the slider and applies the picks (a separate Studio card).

The 13 December 2026 decision (TE-102) makes GPT-6.2 Sol the Codex baseline.
At position 50 Codex uses low effort for chores, medium for regular features
and known-cause bugs, and xhigh for hard cards. Claude Code uses Opus 5.6 low,
medium, and high for the corresponding classes. Review aspects use Opus 5.6
low at position 50. GPT-6.2 Astra is available through `Escalate` on hard and
creative work. GPT-6.3 Astra is a recorded candidate.

The 21 December 2026 owner decision (TE-124) moves every Claude rung on
Opus 5.5 or Sonnet 5.5 to Opus 5.6 or Sonnet 5.6 at the same effort and band.
No 5.6 measurement exists yet, so those rungs reuse the 5.5 evidence and cost
anchors with a reprice factor to the equal 5.6 list prices, and their
confidence drops one step. The fleet cohort stays recorded under Opus 5.5.
The Sonnet 5.5 and Opus 5.5 candidates stay on 5.5 because their evidence is
for those models.

A rung ID belongs to its catalogue version. On upgrade, select a fresh rung
with `Pick` and keep historical picks and costs tied to the original model.

What is new in the library:

- Data: [`effort-dial.json`](../src/TokenEconomy/catalog/effort-dial.json) and its schema, [`effort-dial.schema.json`](../src/TokenEconomy/catalog/effort-dial.schema.json).
- API: `EffortDial`.
- A new evidence class, **F (measured in our fleet)**.
- A creative benchmark catalogue in the TE-82 schemas, [`creative-benchmark-types.json`](../src/TokenEconomy/catalog/creative-benchmark-types.json) and [`creative-benchmark-results.json`](../src/TokenEconomy/catalog/creative-benchmark-results.json). How it was researched is recorded in [creative-benchmarks-2026-11-27.md](creative-benchmarks-2026-11-27.md).

No website page changed in TE-83. The creative rows live in their own catalogue files, so the generated website projections stayed identical. TE-84 then brought the dial onto the Cost Frontier page; see [On the website](#on-the-website-te-84).

## API

```csharp
var dial = EffortDial.Default;

// dial position + work class + CLI -> rung
DialPick pick = dial.Pick(position: 50, workClassId: "feature-logic", DialCli.Claude);
// pick.Rung.ModelId == "claude-opus-5-6", pick.Rung.Effort == EffortLevel.Medium
// pick.Cost.ListUsdLow/High, pick.Cost.Unit, pick.Cost.QuotaBasis, pick.Cost.Derivation

// conditional floors
dial.Pick(0, "review-aspect", DialCli.Claude, ["security-relevant"]);   // Opus 5.6 medium

// inverse view: what runs at this position for every class, and its expected cost
IReadOnlyList<DialPick> all = dial.PicksAt(75, DialCli.Codex);
IReadOnlyDictionary<string, DialRungCost> costs = dial.ExpectedCostsAt(75, DialCli.Codex);

// after a card failed at a rung: next stronger rung, including escalation-only rungs
DialRung? next = dial.Escalate("hard", DialCli.Claude, "hard.claude.opus-5-6-xhigh"); // Fable 5.2 high (restricted)
```

`Pick` is a pure, deterministic function of the embedded catalogue and works in these steps:

1. **Band.** Each banded rung has a `fromPosition`. The band selects the last rung whose `fromPosition` is less than or equal to the position. The first rung starts at 0, and bands rise strictly. Positions outside 0..100 throw.
2. **Floors.** A class can declare floors: unconditional ones (`condition: null`) and conditional ones that apply only when the caller passes the condition (`code-change`, `correctness-critical`, `security-relevant`). The pick is raised to the highest applicable floor. `DialPick.AppliedFloor` reports when a floor changed the result. A floor never lowers a stronger band.
3. **Routing restrictions.** A rung whose model is not `selectable` in the routing policy (for example Fable 5.2) is skipped downwards. It never goes below the floor, and the skip is reported in `SkippedRestrictedRungIds`. The status is read from `model-routing-policy.json`, never restated.
4. **Escalation-only rungs** (for example Fable 5.2 after Opus has failed) have no band. `Pick` never returns them; only `Escalate` does.

Raising the position never lowers the rung. Position 0 gives the first rung of each ladder, and position 100 gives the last banded rung. `EffortDial.Parse(json)` validates a variant document against the same rules; the tests use it for negative fixtures.

### Load-time rules (the loader throws when one is broken)

- Every rung's model exists in the price catalogue and in the routing policy on the matching CLI, and uses a reasoning level that model supports.
- Light-tier models such as Haiku 5.5 appear only in classes marked `allowLightTier`, which are mechanical and summary.
- Along a ladder, the capability tier never drops. When two consecutive rungs use the same model, the effort rises.
- Every rung cites at least one resolvable evidence entry. Creative rungs cite only creative or fleet evidence, never coding benchmarks, and state all four rubric dimensions.
- Floor rungs are banded and selectable. The first rung of every ladder is selectable.
- Fleet cohorts carry class F, a window and per-row case counts, consistent counts, and no card keys (anonymisation guard).
- Every cost factor resolves to positive bounds with low ≤ high. A reprice is only allowed when output and cache-write prices are proportional to input price on both models.
- Every `cliTaskDefaults` entry of the routing policy equals `Pick` at the dial's default position for its work class and conditions, and every policy candidate is a recorded candidate of that class (TE-89). This check covers Claude Code and Codex.

## Evidence classes

| Class | Meaning |
| --- | --- |
| M | Third-party measurement whose raw data was pulled |
| V | Vendor statement |
| L | Derived from list prices or rate cards |
| P | Press or operator lead not verified at the source |
| **F** | **Measured in our fleet.** Anonymised (no card keys or project names). A measurement window and a case count are required. |

`EvidenceClasses` holds the shared identifiers. `benchmark-results.schema.json` now accepts `F`. The benchmark loader accepts an F row only with an `ownRun` context, a `taskCount` (case count) and `ownRun` confidence.

### Fleet cohort seeded (F)

The cohort covers Agent Studio runs from 20 Oct to 17 Nov 2026 (28 days), coding cards only, priced at list price. A card counts as *pure* when one model and level carry at least 95% of its cost.

| Model / level | Cards | Accepted | First review passed | Median USD per accepted card | Median tokens per accepted card |
| --- | ---: | ---: | ---: | ---: | ---: |
| Opus 5.5 low | 16 | 16 | 16/16 | 1.58 | 3.0 M |
| Opus 5.5 medium | 51 | 42 | 50/51 | 4.57 | 11.9 M |
| Opus 5.5 high | 77 | 75 | 69/76 | 9.65 | 25.5 M |
| gpt-6-sol medium | 92 | 67 | 74/75 | 8.25 | 36.6 M |
| gpt-6-sol high | 219 | 199 | 175/205 | 10.80 | 44.9 M |
| gpt-6-sol xhigh | 16 | 16 | 12/16 | 14.53 | 59.6 M |

Caveats stored with the cohort:

- Levels were not assigned at random: harder cards tended to get higher levels.
- The retry tax was about 2.6% of spend.
- Total 28-day list-price spend was about 12,500 USD, 98% of it coding runs.

Cache reads over the same window:

- gpt-6-sol high: 17.7 B cached-read tokens, about 74% of its list-price cost.
- Opus 5.5 high: 7.1 B cached-read tokens. Its cost share was not reported, so no Opus share is used anywhere.

## Cost model

Each rung's expected cost is a list-price **range** (`ListUsdLow`, `ListUsdHigh`). It is an anchor multiplied by factors, and every input is referenced by ID and derived in code, not restated.

- **Anchors.** An anchor is either a fleet row (unit: **accepted card**) or a benchmark row's published or derived cost per task (unit: **benchmark task**). The benchmark-task unit is used for creative work, which has no fleet cohort.
- **Reprice (the cache lever).** A reprice keeps the token profile and changes the price card:

  `factor = s × (cache-read price ratio) + (1 − s) × (input price ratio)`

  Here *s* is the cache-read share of the anchor's list-price cost.
  - Where *s* is measured (gpt-6-sol high, 74%), the factor is a point: 0.74 × 0.5 + 0.26 × 1 = **0.63**. The earlier GPT-6 Sol median of 10.80 USD is estimated at 6.80 USD using GPT-6.2 Sol's tariff for the same workload.
  - Where *s* is not measured (other gpt-6-sol levels), the range assumes 65 to 85%.
- **Ratios.** A ratio is a cost-per-task ratio between two benchmark rows, or a ratio between two fleet medians. Ratios supply effort steps (for example fleet gpt-6-sol xhigh/high as the lower bound and ARC-AGI-2 Opus xhigh/high as the upper bound) and model steps (for example Terminal-Bench 4.1 Fable/Opus at about 3.5 times).
- **Constants** are allowed only as stated bounds, with a reason. One example: high costs at most the max measurement.
- **Codex** costs are also given in Standard credits: list USD × 25, taken from the official credit rate card in the 17 Nov refresh. The loader checks that the card is uniform across components.
- **Claude** has no vendor-published per-model weight for the weekly limit. List price is used as a **flagged proxy** (`DialQuotaBasis.ClaudeListPriceProxy`), and every Claude rung has a `measuredQuotaWeight` slot for quota percentage points per accepted card, with window, case count and plan. The Studio will report that weight later; when it is set, the basis becomes `ClaudeMeasuredWeight`.
- **Unknown** costs (summary, orchestrator chat) have `Status = Unknown`, null totals and a reason. They are never zero.

Base (short-context) tariffs are used. Requests above a model's long-context threshold cost more, so the ranges understate such sessions.

## Work classes and ladders

The work classes are:

- (a) mechanical rounds
- (b1) feature logic
- (b2) UI work judged on visual quality
- (c) hard bugs, concurrency and architecture
- (d) review aspects
- (e) review grade and decision
- (f) research and reports
- (g) summaries, metadata and classification
- (h) orchestrator chat
- (i) creative work: visual design, UI aesthetics, interactive 3D scenes and games

Class (b) of the brief is split into (b1) and (b2), as the second owner note asked.

### What runs at each position

Generated from `EffortDial.Default.Pick`.

Claude:

| Class | 0 | 25 | 50 (default) | 75 | 100 |
| --- | --- | --- | --- | --- | --- |
| (a) mechanical | Haiku 5.5 medium | Opus 5.6 low | Opus 5.6 low | Opus 5.6 medium | Opus 5.6 medium |
| (b1) feature-logic | Opus 5.6 medium | Opus 5.6 medium | Opus 5.6 medium | Opus 5.6 high | Opus 5.6 high |
| (b2) ui-visual | Opus 5.6 medium | Opus 5.6 medium | Opus 5.6 medium | Opus 5.6 high | Opus 5.6 max |
| (c) hard | Opus 5.6 high | Opus 5.6 high | Opus 5.6 high | Opus 5.6 xhigh | Opus 5.6 xhigh |
| (d) review-aspect | Opus 5.6 low | Opus 5.6 low | Opus 5.6 low | Opus 5.6 low | Opus 5.6 medium |
| (e) review-decision | Opus 5.6 low | Opus 5.6 low | Opus 5.6 low | Opus 5.6 medium | Opus 5.6 medium |
| (f) research | Opus 5.6 medium | Opus 5.6 medium | Opus 5.6 medium | Opus 5.6 high | Opus 5.6 high |
| (g) summary | Haiku 5.5 low | Haiku 5.5 low | Haiku 5.5 medium | Haiku 5.5 medium | Haiku 5.5 medium |
| (h) orchestrator-chat | Opus 5.6 medium | Opus 5.6 medium | Opus 5.6 medium | Opus 5.6 medium | Opus 5.6 medium |
| (i) creative | Sonnet 5.6 high | Sonnet 5.6 high | Sonnet 5.6 high | Sonnet 5.6 max | Opus 5.6 max |

Codex:

| Class | 0 | 25 | 50 (default) | 75 | 100 |
| --- | --- | --- | --- | --- | --- |
| (a) mechanical | GPT-6.2 Sol low | GPT-6.2 Sol low | GPT-6.2 Sol low | GPT-6.2 Sol medium | GPT-6.2 Sol medium |
| (b1) feature-logic | GPT-6.2 Sol medium | GPT-6.2 Sol medium | GPT-6.2 Sol medium | GPT-6.2 Sol high | GPT-6.2 Sol high |
| (b2) ui-visual | GPT-6.2 Sol medium | GPT-6.2 Sol medium | GPT-6.2 Sol medium | GPT-6.2 Sol high | GPT-6.2 Sol max |
| (c) hard | GPT-6.2 Sol high | GPT-6.2 Sol high | GPT-6.2 Sol xhigh | GPT-6.2 Sol xhigh | GPT-6.2 Sol xhigh |
| (d) review-aspect | GPT-6.2 Sol low | GPT-6.2 Sol low | GPT-6.2 Sol low | GPT-6.2 Sol low | GPT-6.2 Sol medium |
| (e) review-decision | GPT-6.2 Sol low | GPT-6.2 Sol low | GPT-6.2 Sol low | GPT-6.2 Sol medium | GPT-6.2 Sol medium |
| (f) research | GPT-6.2 Sol medium | GPT-6.2 Sol medium | GPT-6.2 Sol medium | GPT-6.2 Sol high | GPT-6.2 Sol high |
| (g) summary | GPT-6.2 Sol low | GPT-6.2 Sol low | GPT-6.2 Sol low | GPT-6.2 Sol low | GPT-6.2 Sol low |
| (h) orchestrator-chat | GPT-6.2 Sol low | GPT-6.2 Sol low | GPT-6.2 Sol medium | GPT-6.2 Sol medium | GPT-6.2 Sol medium |
| (i) creative | GPT-6.2 Sol max | GPT-6.2 Sol max | GPT-6.2 Sol max | GPT-6.2 Sol max | GPT-6.2 Sol max |

### Floors

| Class | Condition | Claude floor | Codex floor |
| --- | --- | --- | --- |
| (a) mechanical | `code-change` | Opus 5.6 low (Haiku only for pure docs/config) | none |
| (b1) feature-logic | `correctness-critical` | Opus 5.6 high | GPT-6.2 Sol high |
| (c) hard | always | Opus 5.6 high | GPT-6.2 Sol high |
| (d) review-aspect | `security-relevant` | Opus 5.6 medium | GPT-6.2 Sol medium |
| (e) review-decision | `security-relevant` | Opus 5.6 medium | GPT-6.2 Sol medium |

### Rungs, bands and expected cost

The cost column is list-price USD per accepted card. Rows marked "/task" are per AA-3D task (one agent build of up to 3 h) and are a proxy. Credits are Codex Standard credits.

Claude:

| Class | Rung | Band | Expected cost | Confidence | Main evidence |
| --- | --- | --- | --- | --- | --- |
| (a) | Haiku 5.5 medium (pure docs/config) | 0–19 | 0.10–0.32 | low | ARC-AGI-2, TB 4.1 cost ratios |
| (a) | Opus 5.6 low | 20–74 | 1.58 | medium | Opus 5.5 evidence: F: 16/16 accepted, 16/16 first review |
| (a) | Opus 5.6 medium | 75–100 | 4.57 | medium | Opus 5.5 evidence: F |
| (b1) | Opus 5.6 medium | 0–74 | 4.57 | medium | Opus 5.5 evidence: F: best measured value, 50/51 first review |
| (b1) | Opus 5.6 high | 75–100 | 9.65 | medium | Opus 5.5 evidence: F |
| (b2) | Opus 5.6 medium | 0–59 | 4.57 | low | Opus 5.5 evidence: F (no visual evidence at this effort) |
| (b2) | Opus 5.6 high | 60–84 | 9.65 | low | Opus 5.5 evidence: F, Design Arena web |
| (b2) | Opus 5.6 max | 85–100 | 12.98–43.81 | low | Opus 5.5 evidence: WebDev 1820, Design Arena web |
| (c) | Opus 5.6 high | 0–59 | 9.65 | medium | Opus 5.5 evidence: F |
| (c) | Opus 5.6 xhigh | 60–100 | 12.98–15.87 | low | Opus 5.5 evidence: effort-step ratios |
| (c) | Fable 5.2 high (restricted) | escalation only | 21.47–33.73 | low | TB 4.1 (about 3.5x Opus per trial) |
| (d) | Opus 5.6 low | 0–89 | 1.58 | low | Opus 5.5 evidence: owner decision; F as cost anchor |
| (d) | Opus 5.6 medium | 90–100 | 4.57 | low | Opus 5.5 evidence: F |
| (e) | Opus 5.6 low | 0–74 | 1.58 | low | Opus 5.5 evidence: F as cost anchor |
| (e) | Opus 5.6 medium | 75–100 | 4.57 | low | Opus 5.5 evidence: F |
| (f) | Opus 5.6 medium | 0–74 | 4.57 | low | Opus 5.5 evidence: F |
| (f) | Opus 5.6 high | 75–100 | 9.65 | low | Opus 5.5 evidence: F |
| (g) | Haiku 5.5 low | 0–39 | unknown | low | ARC-AGI-2 shape |
| (g) | Haiku 5.5 medium | 40–100 | unknown | low | ARC-AGI-2 shape |
| (h) | Opus 5.6 medium | 0–100 | unknown | low | Opus 5.5 evidence: F (no chat cohort) |
| (i) | Sonnet 5.6 high | 0–54 | 2.37–12.91 /task | low | Sonnet 5.5 evidence: Arena 3D 1817 ± 16 |
| (i) | Sonnet 5.6 xhigh | 55–74 | 4.68–12.91 /task | low | Sonnet 5.5 evidence: Arena 3D 1868 ± 21, WebDev 1773 |
| (i) | Sonnet 5.6 max | 75–89 | 12.91 /task | low | Sonnet 5.5 evidence: AA-3D 1204 (1176–1232) |
| (i) | Opus 5.6 max | 90–100 | 19.23 /task | low | Opus 5.5 evidence: AA-3D 1202, Arena 3D 1915, WebDev 1820 |
| (i) | Fable 5.2 max (restricted) | escalation only | 25.41 /task | medium | AA-3D 1271 (1246–1297) |

Codex:

| Class | Rung | Band | Expected cost | Credits | Confidence |
| --- | --- | --- | --- | --- | --- |
| (a) | GPT-6.2 Sol low | 0–74 | 1.64–4.09 | 41–102 | medium |
| (a) | GPT-6.2 Sol medium | 75–100 | 4.74–5.57 | 119–139 | medium |
| (b1) | GPT-6.2 Sol medium | 0–74 | 4.74–5.57 | 119–139 | medium |
| (b1) | GPT-6.2 Sol high | 75–100 | 6.80 | 170 | medium |
| (b2) | GPT-6.2 Sol medium | 0–59 | 4.74–5.57 | 119–139 | low |
| (b2) | GPT-6.2 Sol high | 60–84 | 6.80 | 170 | low |
| (b2) | GPT-6.2 Sol max | 85–100 | 12.52–27.07 | 313–677 | medium |
| (c) | GPT-6.2 Sol high | 0–49 | 6.80 | 170 | medium |
| (c) | GPT-6.2 Sol xhigh | 50–100 | 8.35–9.81 | 209–245 | medium |
| (c) | GPT-6.2 Astra high | escalation only | 10.49–27.22 | 262–680 | low |
| (d) | GPT-6.2 Sol low | 0–89 | 1.64–4.09 | 41–102 | low |
| (d) | GPT-6.2 Sol medium | 90–100 | 4.74–5.57 | 119–139 | low |
| (e) | GPT-6.2 Sol low | 0–74 | 1.64–4.09 | 41–102 | low |
| (e) | GPT-6.2 Sol medium | 75–100 | 4.74–5.57 | 119–139 | low |
| (f) | GPT-6.2 Sol medium | 0–74 | 4.74–5.57 | 119–139 | medium |
| (f) | GPT-6.2 Sol high | 75–100 | 6.80 | 170 | medium |
| (g) | GPT-6.2 Sol low | 0–100 | unknown | – | medium |
| (h) | GPT-6.2 Sol low | 0–39 | unknown | – | low |
| (h) | GPT-6.2 Sol medium | 40–100 | unknown | – | low |
| (i) | GPT-6.2 Sol max | 0–100 | 3.43 /task | 86 | low |
| (i) | GPT-6.2 Astra max | escalation only | 13.91 /task | 348 | low |

### Where the ladders differ from the research leads

The research leads were adjusted to the verified evidence:

- **(a) Sonnet 5.5 medium is a candidate, not a rung.** The coding cost evidence conflicts: Terminal-Bench 4.1 puts Sonnet above Opus per trial, while ARC-AGI-2 puts it below. Meanwhile Opus 5.5 low is already measured at 1.58 USD with 16/16 accepted.
- **(b1) Sonnet 5.5 high is a candidate only**, as briefed. Sonnet 5.5 medium is a second candidate. It is the trial arm of the [2026-12-08 routing decision](system/domains/model-routing-policy.md#claude-code-task-defaults-2026-12-08-te-89): about 10 cards per arm against Opus 5.5 medium.
- **(b2) has no visual-quality evidence below max.** WebDev Arena measures Opus 5.5 and GPT-6.2 Sol at max. Lower-effort costs use coding anchors.
- **(c) Fable 5.2 and GPT-6.2 Astra are escalation-only.** `Escalate` reaches Astra after Sol. Fable remains restricted.
- **(g) Codex summaries** use GPT-6.2 Sol low. Expected cost remains unknown pending a summary cohort.
- **(i)** is built from creative evidence only (next section).

## Class (i): creative work

Coding benchmarks (Terminal-Bench, SWE-bench, ARC, the AA coding index) are **not** used as quality evidence here; the loader rejects them. ARC-AGI-2 appears in one place only: as a *cost shape*, bounding Sonnet's high/xhigh cost below its max measurement. It is never a quality signal.

The owner's rubric:

| Dimension | Example for a 3D game |
| --- | --- |
| Originality | Does the game have an interesting idea or mechanic? |
| Design | Do colours, lighting, shapes, animations and user interface fit together? |
| Game feel | Are controls, camera, pace and feedback pleasant? |
| Technical execution | Do collisions, game states, restart and performance work? |

What each source measures (from `creativeRubric.benchmarks`):

| Benchmark | Method | Originality | Design | Game feel | Technical execution | Broken builds before vote | Cost published |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AA-3D v1.0 | human preference, recruited panel | partial | measured | measured | **excluded** (filtered before vote) | excluded | tokens per task |
| WebDev Arena (Code Arena) | human preference, requester votes | none | measured | partial | partial ("both bad" vote) | kept | none |
| Arena 3D | human preference, 3D-labelled battles | partial | measured | partial | partial | kept | none |
| Design Arena 3D Design (HTML) | human preference | partial | measured | none | none | not stated | per generation |
| Design Arena Game Dev (HTML) | human preference | partial | measured | measured | partial | not stated | per generation |
| Design Arena Agentic Game Dev (Three.js) | human preference | partial | measured | measured | partial | not stated | per build |
| Design Arena Website (HTML) | human preference | partial | measured | none | none | not stated | per generation |
| Design Arena Agentic Web Apps | human preference | none | measured | none | partial | not stated | per build |

Each creative rung states what the evidence says per dimension (`DialRung.Dimensions`, status `evidence`, `partial` or `none`). Since 21 December 2026 the rungs run Sonnet 5.6 and Opus 5.6; the evidence below was measured on the 5.5 models:

- **Sonnet 5.5 high (default).**
  - Design: evidence. Arena 3D 1817 ± 16, clearly above what its overall Code Arena level predicts and strongest on games and simulations.
  - Originality and game feel: partial, mixed into preference.
  - Technical execution: **none**.
  - This is the cheapest configuration with direct creative evidence.
- **Sonnet 5.5 xhigh.**
  - Design: Arena 3D 1868 ± 21 and WebDev 1773.
  - Technical execution: none.
- **Sonnet 5.5 max.**
  - Design and game feel: AA-3D 1204 (1176–1232), level with Opus 5.5 max, at about two thirds of the derived cost per task.
  - Technical execution: partial. 46 of 54 tasks have a scene in voting; this is a coverage proxy, not a playable rate.
- **Opus 5.5 max.**
  - Design: AA-3D 1202; Arena 3D 1915 ± 28 and WebDev 1820, ahead of every Sonnet configuration.
  - Game feel: Design Arena's agentic Three.js game board ranks Opus 5.5 high first (1408).
  - Technical execution: partial, 49 of 54.
- **Fable 5.2 max (escalation only, restricted).**
  - Design: AA-3D 1271 (1246–1297), ahead of both. Coverage 54 of 54.

The OpenAI side has these rungs:

- **GPT-6.2 Sol max** is the banded setting. AA-3D records 1259 at a derived 3.43 USD per task.
- **GPT-6.2 Astra max** is an explicit escalation with an AA-3D score of 1318.

Gaps recorded in the data:

- **Sonnet 5.5 high against Opus 5.5 low is thin evidence.** No source has an Opus 5.5 row below max on creative work. The only effort-named Opus row on Design Arena is high, and AA-3D has max rows only. The pair stays unranked and is not inferred.
- **No source publishes a playable rate.** AA-3D removes non-running scenes before voting and does not publish the excluded share, so its Elo is preference among valid results. Technical execution therefore has to come from our own creative cards: the Studio should report a playable rate (runs, restart, collisions, performance) per rung. Arena's Interaction-as-a-Judge method and its `ArenaWebdevCorrectness` data show one way to check this automatically.
- There is no fleet cohort of creative cards, so expected cost is per AA-3D task, not per accepted card.

## Which classes a conclusion applies to

Conclusions are data (`conclusions`), each with `appliesTo`, `provisionalFor` and `doesNotApplyTo`. `ConclusionsFor(classId)` returns the ones that hold for a class.

| Conclusion | Applies to | Provisional for | Does not apply to |
| --- | --- | --- | --- |
| Sonnet 5.5 is not a cheap Opus 5.5 on coding (TB 4.1: 22.22 vs 14.30 USD per trial) | a, b1, c | d, e, f, h | **b2, i** |
| Sonnet and Opus are level on 3D at max (AA-3D 1204 vs 1202), Sonnet about two thirds the cost | i | – | all coding, review, text classes and b2 |
| Opus max ahead of Sonnet on WebDev (about 48 over xhigh, about 105 over high) | b2 | i | coding, review, text classes |
| The cache-read price is the main cost lever (6.2 Sol halves the earlier Sol cached-input tariff) | a, b1, b2, c, d, e, f | h, g | i |
| Haiku and Luna collapse at low and medium on hard reasoning | all (enforced by the loader) | – | – |
| Preference arenas do not measure playability | i, b2 | – | – |

## On the website (TE-84)

The Cost Frontier page shows the dial in its **Quality dial** tab and the effort ladders in an **Effort ladders** tab. TE-84 implemented the brief's working decision: the dial *replaces* the earlier "percent of the best score" slider on that tab, so the page has one control from frugal to strong, not two.

- **Data.** `tools/EffortDialSiteData` writes `website/data/effort-dial.json` from `EffortDial.Default`: the pick at every position 0..100 per class and CLI (as from/to segments), every rung's cost, the resolved evidence with class, date and links, the creative boards, the ladder rows, the fleet cohort, the cost-driver derivation and the subscription statements. Run `dotnet run --project tools/EffortDialSiteData -- website/data/effort-dial.json` after a catalogue change. `WebsiteEffortDialDataTests` fails when the committed file differs from the library.
- **Model prices.** The model rows use the tariff in effect at midnight UTC on the catalogue's latest price verification date, the same date the website's price history uses. Each row's `priceDate` records when that tariff was verified, or when it took effect if it has no verification date.
- **Page rules, enforced.** Only models whose price-catalogue lifecycle is `current` are offered. GPT-6 Sol appears only as the fleet's measured model and as the starting point of the cache-lever derivation. Public text never says route or routing and carries no task keys; `EffortDialSiteData.Clean` rewrites catalogue wording ("card" becomes "task", "restricted in routing" becomes "not yet cleared for our fleet") and throws on anything it cannot publish.
- **Current models.** The Codex dial bands use GPT-6.2 Sol. Astra 6.2 is available for escalation, and Astra 6.3 is recorded as a candidate.
- **Effort ladders.** The boards show Opus, Sonnet and Haiku 5.5, GPT-6.2 Sol, and GPT-6.2 Astra where measured on Terminal-Bench 4.1, ARC-AGI-2, and the Intelligence Index v5. For each higher-priced row, the page compares the cheapest higher-effort row from a lower-priced model in the same lab that reaches its score, or that model's best row when none reaches it.
- **Browser check.** `node scripts/test-cost-frontier-dial.mjs` (part of `scripts/check-website.mjs` and CI) drives the slider and CLI switch, checks the creative and subscription text, the fleet anonymisation and the page rules in every tab, and writes desktop (1440 px) and phone (390 px) screenshots.

## For the Studio card

- Show `Positions.Default` (50) as the neutral point. 0 means frugal and 100 means strong.
- Apply `Pick(position, class, cli, conditions)`. Pass `code-change`, `correctness-critical` and `security-relevant` when they hold.
- Use `Escalate` only after a failed attempt.
- Display `DialPick.Cost` with its `Unit` and `QuotaBasis`. Label Claude list-price costs as a proxy until `measuredQuotaWeight` is filled in.
- Report back for each rung, with window and case count, anonymised (class F):
  - quota percentage points per accepted card for Claude;
  - a creative-card playable rate;
  - fleet cohorts for GPT-6.2 Sol and Astra, Sonnet 5.5, and UI cards with a visual verdict.
