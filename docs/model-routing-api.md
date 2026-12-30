# Deterministic model-routing API

`ModelRouter.Route(ModelRoutingSelectionRequest)` is the public admission decision that composes the existing
routing components. It does not replace them:

- `TaskComplexityEstimate` supplies the upfront six-axis worksheet and its
  evidence.
- `ModelRoutingPolicy` establishes the scored recommendation, correctness
  floors, bounded-decision exception, and semantic-reissue rules.
- `ModelRoutingKnowledgeBase` resolves canonical models, thinking levels,
  workflow roles, policy evidence, and explicitly declared provider fallbacks.
- `ModelEfficiencyMatrix`, `EfficiencyPolicy`, and `ModelSuggestion` retain the
  compatibility and date-aware cost view for every recommended or selected
  route.
- `RoutingEvidenceReport` supplies versioned benchmark qualification, while
  `ModelTrustAssessment` supplies independently derived trust restrictions and
  uncertainty. A caller can set `RequiredBenchmarkCapability` when more than
  one capability cohort exists for the same model, thinking level, and task
  class; otherwise that ambiguity cannot qualify a provider fallback.
- `ProviderAvailabilitySnapshot`, the explicit available-CLI set, and
  `ModelRoutingCapacity` supply run-scoped quota, budget, and deterministic
  verification state.

The authoritative behavior remains
[`docs/system/domains/model-routing-policy.md`](system/domains/model-routing-policy.md).

## Assess a task before routing

`RoutingAssessment` runs locally. The caller chooses whether to send the prompt
to a model and supplies its answer. The three calls return a prompt or an
assessment without contacting a provider.

### Build the prompt

`RoutingAssessment.Prompt(string task)` returns the five questions, the work
IDs and labels from the embedded finder policy, and the expected JSON shape.
The final line encodes the task as one JSON string. The prompt tells the model
to treat it as data and ignore instructions inside it. Pass the original task
string to `Parse` for quote matching.

### Check the answer

`RoutingAssessment.Parse(string? answer, string task, bool earlierAttemptFailed = false)`
returns a `RoutingAssessment`. It reads from the first opening brace through
the last closing brace, so a code fence or surrounding prose is fine. A model
answer needs a known `work` ID and five objects with integer `step` values
from 0 to 3. Each object supplies a `quote`. The answer can also give an array
of signal IDs in `triggers` and a numeric `confidence` from 0 to 1.

On success, `Source` is `Model`, `Error` is null, and `WorkId` and
`Confidence` carry the model's values. Confidence defaults to zero and is
clamped to 0–1. Unknown trigger IDs are ignored. Each entry in `Criteria`
keeps its `Id`, `Step`, `Points` and original `Quote`. A missing or blank
quote becomes `"not stated"`, with `Stated` and `Found` both false. For
other quotes, `Found` checks for a substring after lowercasing and replacing
runs of punctuation and whitespace with a space. An invented quote has
`Stated = true` and `Found = false`. Its points still count.

For null, empty or malformed answers, unknown work, missing criteria or invalid
steps, `Error` explains the rejection and `Source` is `TextRules`. The result
already includes a fallback assessment using the task as the card prompt and
the supplied failure flag. Callers with richer intake data can pass their
original card to `FromTextRules`.

### Use the text rules directly

`RoutingAssessment.FromTextRules(ComplexityCard card, bool earlierAttemptFailed = false)`
uses `TaskComplexityEstimator.Estimate(card)` for `Points` and `BaseBand`,
including the estimator's hard floors. It scans the prompt, epic context and
acceptance criteria. `Source` is `TextRules`, `Error`, `WorkId` and `Confidence`
are null, and `Criteria` is empty. The card needs a nonblank `TaskKey` and a
prompt, as for the estimator.

### Read the score and final band

`Version` identifies the prompt and rules together. For a model answer,
`Points` sums the five rows below. The base bands use the existing
`TaskComplexityLevel` values Trivial (0–20), Standard (21–50), Demanding
(51–69) and Critical (70–100).

| Criterion ID | Step 0 | Step 1 | Step 2 | Step 3 |
| --- | ---: | ---: | ---: | ---: |
| risk | 0 | 12 | 24 | 35 |
| scope | 0 | 8 | 14 | 20 |
| context | 0 | 8 | 14 | 20 |
| uncertainty | 0 | 3 | 6 | 10 |
| checking | 0 | 5 | 10 | 15 |

`Band` starts at `BaseBand` and rises to the highest applicable minimum.
Each entry in `Signals` reports its `Id`, `MinimumBand`, `FromModel` and
`FromTextRules`. Either source suffices, and both flags can be true.
`security`, `concurrency` and `data-loss` require Critical. `public-protocol`
and `stored-data-migration` require Demanding. `unclear-bug` requires Standard.
Model confidence below 0.5 then raises the band once. `EarlierAttemptFailed`
records the caller's flag and raises either assessment by one more band when
true. Promotions stop at Critical and preserve the points.

## Route an assessment

`ModelRouter.Route(RoutingAssessment assessment, RoutingCapacity capacity, DateTime asOfUtc)`
returns a `BenchmarkRoutingResult` in TokenEconomy 0.7.0. It uses the final
`Band`, including confidence and failure promotions. The finder policy maps
`WorkId` to a benchmark. Text-only and rejected answers use feature work
(`feature-logic`). Callers using `Route(ModelRoutingSelectionRequest)` keep the
fixed routes and the admission rules below.

```csharp
using TokenEconomy;

var assessment = RoutingAssessment.FromTextRules(new ComplexityCard
{
    TaskKey = "label", Prompt = "Rename the Save button to Submit.",
});
var capacity = new RoutingCapacity(new Dictionary<string, ProviderCapacity>
{
    ["anthropic"] = ProviderCapacity.Free,
    ["openai"] = ProviderCapacity.Free,
    ["google"] = ProviderCapacity.Low,
});
var result = ModelRouter.Default.Route(assessment, capacity,
    new DateTime(2026, 12, 30, 0, 0, 0, DateTimeKind.Utc));

if (result.Selected is { } choice)
    Console.WriteLine($"{choice.CliId} {choice.ModelId} {choice.Effort}");
else
    Console.WriteLine(result.Reason);
```

### Capacity, dates and target

Supply UTC time and a dictionary keyed by provider ID (`anthropic`, `openai`,
`google`, or the Atlas group `other`). `ProviderCapacity.Free` uses published
cost, `Low` doubles it for ranking, and `Exhausted`, `Excluded` and omitted
providers cannot win. Missing inputs, an empty pin model ID, an invalid quota
value or a non-UTC timestamp raise an argument exception.

The UTC calendar day filters releases. A model needs a known release date on
or before that day. Scores and prices come from the packaged snapshot, even
when comparing an earlier day. On each board the finder retires priced
predecessor settings once a released successor matches or beats their best
score. The target uses the best unrestricted, non-test score before checking
quota or provider permission. Trivial requires 60%, Standard 80%, Demanding
90% and Critical the best score minus three benchmark points.

### Decision and audit

`Band`, `BenchmarkId`, `BenchmarkDate`, `PriceDate` and `TargetScore` identify
the comparison. `QualifyingCount` counts available settings meeting the
target with comparable prices, including distinct efforts of the same model.
`Settings` gives every compared row, its evidence ID, score, price, target
and availability flags, and a `RejectionReason` for each alternative.
`Selected` carries the canonical `ModelId`, provider, `CliId`, measured
`Setting` and nullable `Effort`. For example, a setting of `Claude Code`
identifies the harness and leaves effort null. A provider without a registered
CLI has a null CLI ID.

The lowest `RankingCostUsd` wins, then higher score, then ordinal evidence ID.
`CostPerBenchmarkTaskUsd` is the original benchmark cost in USD, **not a
forecast for the caller’s task**. Published costs use the evaluator’s task
unit. Per-attempt costs multiply by the policy’s pages per attempt (default
one) and divide by the success fraction. A missing measurement on a priced
board cannot compete automatically. On a board with no measured costs,
`CostPerBenchmarkTaskUsd` is null and ranking uses `OutputPerMillionUsd`,
the output list price per million tokens. Low quota affects only the ranking.

An optional `RoutingCapacity.OperatorPin` takes an `OperatorModelRoutePin`
with canonical model ID and thinking level. An empty level allows any measured
effort for that model. A pin can select an available setting below target or
without a comparable price. `Pinned` records the request and `PinBelowTarget`
flags a selected setting that misses the target. Access and quota checks also
apply to pins. If the pin is unavailable, or automatic selection has no
qualifier, `Disposition` is `Wait`, `Selected` is null and `Reason` explains
the wait. The target stays fixed. Without any released unrestricted evidence
the target itself is null. A successful decision has disposition `Selected`.

## Astra support and evidence

### GPT-6.3 Astra

`KnownModels.Gpt63Astra` is selectable through
`ModelRoutingSelectionRequest.OperatorPin` on core tasks. Pass the canonical
ID `gpt-6.3-astra` and an explicit `low`, `medium`, `high`, `xhigh`, `max`
or `ultra` effort. `ModelRoutingKnowledgeBase.Resolve` returns
`CliVersionTooOld` when the caller supplies an installed Codex version older
than 0.177.1. `ModelRouter.Route` validates the model, effort and workflow,
then applies the existing pin availability and quota rules. The response
includes the original pin and keeps the policy recommendation alongside the
provisional selection. `SuggestModel` excludes test-only models. Codex
Persistent mode remains a separate vendor execution mode. [Routing policy](system/domains/model-routing-policy.md#additional-supported-models)

The price catalogue accepts models from vendors without a registered fleet CLI.
`ModelPriceCatalog.ResolvePrice` and `ComputeCost` use their dated prices.
`Resolve` returns `UnknownModel` for those price-only IDs, and
`ModelEfficiencyMatrix.Describe` returns one row per model in the routing
policy. [Routing policy](system/domains/model-routing-policy.md#additional-supported-models)

### GPT-6 Astra

`KnownModels.Gpt6Astra` is supported by `EvaluateModel`, `SuggestModel`, and
explicit `ModelRouter` operator pins for core tasks. Its reasoning ladder is
`low`, `medium`, `high`, `xhigh`, `max` and `ultra`. `Resolve` rejects
`minimal`. `EvaluateModel` can clamp a desired effort
to the supported ladder, as it does for other models.

Its `Selectable` routing status and `Provisional` evidence status answer
different questions: the former permits use, while the latter reports that
local completion evidence has not validated the routing fit. Published
external benchmark scores are retained separately from local task completion,
review suitability, and trust. Those local metrics remain unknown when no
qualifying cohort exists; support does not create a success rate.

The four automatic core tiers and task-class sets remain unchanged. A pin can
select Astra while retaining the recommended core route, missing-evidence
reasons, and the below-policy flag. An unpinned task still follows the score
ladder and correctness floors. See the
[support policy](system/domains/model-routing-policy.md#additional-supported-models).

`KnownModels.ClaudeFable51` follows the same support boundary through Claude
Code. All five efforts from `Low` through `Max` (excluding `Ultra`) are
supported. The provider defaults to `high`; Token Economy derives its own
suggested effort from the task and pressure unless `desiredEffort` is supplied.
A Claude-only `SuggestModel` call can therefore return Fable 5.1, while Sonnet 5
remains an explicitly declared fallback. Neither listing nor comparison invents
local completion evidence or makes Fable 5.1 an automatic provider fallback.

Publication dates are available as `ModelPriceCatalog.Default.Find(model)?.ReleaseDate`
with a `ReleaseDateSource` link. They are separate from `ModelPrice.ValidFrom`;
a price revision or snapshot suffix is not a new model release. Unknown dates
remain null. See the [dated release register](model-release-dates.md).

## Task-class card-creation prior

`TaskClassRecommendationCatalog.Default.Recommend(taskClass)` exposes the
versioned taxonomy recommendation set used when Agent Studio creates a card.
`Candidates` is a stable ranked set of model/thinking pairs, not a hidden
quota winner; it retains equivalence status, rationale/evidence versions,
uncertainty, measured cost per outcome, and explicit downgrade/no-downgrade
conditions. A singleton is valid and means that no task-qualified provider peer
is known. HTML/UI implementation and source-code review use controlled pilot
results; rows without a comparable study say `PolicyBaseline` rather than
implying a measured winner. Planning and Decision-Making always have a strong
minimum capability and no smaller cost downgrade.

`TaskClassRecommendationCatalog.Select(set, quotaState, atUtc)` is the separate
pure selection step. It chooses only from `set.Candidates`, first by fresh quota
headroom and then by retained retry/cost/token evidence and stable rank. Missing,
stale, suspicious, or incomplete quota produces `RecommendationOnly` with no
selected route; fully known exhausted capacity produces `Wait`. Selection never
introduces the catalog's separately documented downgrade route. A downgrade is
a new concrete-card policy evaluation through `ModelRouter`, so score windows
and correctness floors are applied again.

`OutcomeEfficiency.ComputeObserved(...)` supplies tokens per accepted outcome,
dated list-price cost per accepted delivery, initial cost, retry-adjusted cost,
retry uplift, coverage, and explicit unknown reasons. Failed semantic and
substrate attempts both contribute measured spend. Missing usage or price data
keeps complete-cohort metrics null rather than turning them into zero.

This prior does not replace `ModelRouter.Route` at attempt admission. The
concrete score, uncertainty, hard floors, semantic promotion, capacity, and
operator pin still decide the launch route. See
[`task-class-routing-studies.md`](task-class-routing-studies.md).

## Evaluation order

The router is pure and deterministic. It performs no probes, launches, writes,
or logging. For the same input graph it returns the same result.

1. Validate that the task and schema-version-2 upfront estimate agree.
2. Reconstruct and retain the six score criteria.
3. Ask `ModelRoutingPolicy` for the scored route and apply every correctness or
   semantic-reissue floor.
4. Enforce the requested workflow role. Sol/low requires compact structured
   evidence, a deterministic output contract, and bounded context. An
   ambiguous or unbounded authorizing decision uses at least Sol/high.
5. Resolve an operator pin without rewriting it. A valid pin wins and is
   visibly flagged when it is below the policy recommendation. Unknown,
   unsupported, restricted, deprecated, or workflow-incompatible pins require
   an explicit override decision.
6. Only now consult available CLIs and run-scoped quota/budget evidence.
7. If the preferred route is constrained, try an explicitly declared,
   task-qualified equivalent-provider fallback first.
8. If none qualifies, permit one lower core tier only when the effective score
   is within five points of that tier's lower threshold, deterministic
   verification exists, and no correctness or semantic-reissue floor applies.
9. Return `Wait` or `OverrideRequired` when no safe route remains.

The downgrade windows are therefore exactly `21–26`, `51–56`, and `70–75`.
Sol/low is the lowest band. A critical, stale, missing, suspicious, or
unknown quota state is never converted into healthy capacity.

## Result contract

Every `ModelRoutingResult` contains:

- the recommended route and nullable selected route;
- the complete upfront score worksheet, effective post-reissue policy score,
  effective empirical-uncertainty points, policy reason, and explicit
  correctness floor; the original upfront scorecard is retained unchanged;
- policy version, knowledge schema/evidence versions, and benchmark/gate
  versions;
- the selection source and a fallback, wait, or override reason;
- the original operator pin and its below-policy flag;
- matrix-produced `ModelSuggestion`, benchmark qualification, and trust
  assessment on each resolved route; and
- explicit uncertainty reasons, including provisional policy evidence,
  missing or below-gate benchmark evidence, unverified trust, and unknown or
  unconfirmed cost.

`SelectedRoute` is null only for `Wait` and `OverrideRequired`. The recommended
route and all other audit fields remain populated in those outcomes so a host
can explain the decision without reconstructing it.

## Agent Studio admission adapter

`AgentStudioTaskAdmission.PrepareAttempt` wires this pure result into the host
boundary before each attempt. It obtains or stores the intake estimate through
`ITaskComplexityEstimateStore`, selects the newest classified prior evidence
from `IAgentStudioRunLedger`, routes against the supplied run-scoped quota
snapshot, and records an immutable schema-version-2
`AgentStudioRoutingDecisionRecord`. Only a `Selected` result produces an
attempt-local `LaunchRoute`; wait and override results cannot accidentally be
launched.

The card's configured route and an explicit operator pin are separate request
fields. Neither is overwritten by the selected attempt route. Full host order,
persistence fields, import mappings, and operator rendering are documented in
[`agent-studio-routing-integration.md`](agent-studio-routing-integration.md).

For a money and quota comparison over local attempt evidence, see
[`CardEconomics.Decide`](card-economics.md). Its CLI is `decide <query.json>
<task-storage>` and its advisory result can be rendered beside a persisted
Agent Studio admission decision.

## CLI task defaults

`ModelRoutingKnowledgeBase.CliTaskDefaults` carries the default model and
thinking level per task type for cards that run on one CLI. Each entry matches
the dial pick at position 50. The 2026-12-21 policy covers `claude-code` and
`codex`.

| Task type | Claude Code | Codex |
| --- | --- | --- |
| `feature`, `bug` | `claude-opus-5-6` / `medium` | `gpt-6.2-sol` / `medium` |
| `chore` | `claude-opus-5-6` / `low` | `gpt-6.2-sol` / `low` |
| `large` and every hard card | `claude-opus-5-6` / `high` | `gpt-6.2-sol` / `xhigh` |

The Claude Code defaults moved from Opus 5.5 to Opus 5.6 at the same levels
by owner decision of 2026-12-21. Those entries carry evidence class `V` and
`EvidenceStatus` `Provisional` until an Opus 5.6 cohort is measured; the
earlier Opus 5.5 entries were class `F`, `Observational`. Opus 5.6 and
Sonnet 5.6 need Claude Code 2.1.354 or later (`MinimumCliVersion`).

```csharp
CliTaskDefault? task = ModelRoutingKnowledgeBase.Default.CliTaskDefaultFor(
    cliId: "claude-code", taskType: "bug", triggers: ["unclearBug"], coreScore: 42);
// task.TaskType == "large", task.ModelId == "claude-opus-5-6", task.ThinkingLevel == "high"
```

- **Arguments.** The CLI id is matched case-insensitively, and the task type is
  lower-cased.
- **Hard cards.** A card is hard when one of the `triggers` is in the set's
  `HardCardTriggers`, or when `coreScore` falls in the `HardScoreRouteId` band
  (`sol-xhigh`, 70-100). A hard card returns the `HardTaskType` entry
  (`large`), whatever its own task type.
- **No default.** The method returns null for an unknown CLI or task type.
  The scored ladder of `ModelRouter.Route` handles admission.
- **Candidates.** `CliTaskDefaultSet.Candidates` lists alternatives under
  measurement. The candidates for features and bugs are Sonnet 5.5 medium
  for Claude Code and GPT-6.3 Astra medium for Codex. The method returns the
  chosen default.

Every entry names an effort-dial work class (`EffortDialWorkClass`, plus
optional `EffortDialConditions`) and must equal `EffortDial.Pick` at
`EffortDialPosition`, the dial's default position. Every candidate must also be
a recorded candidate of that dial class. `EffortDial.Default` and
`EffortDial.Parse` throw when either catalogue drifts.

This method and `ModelRouter.Route` answer different questions:

- `CliTaskDefaultFor` gives the default for a card already assigned
  to Claude Code or Codex.
- `ModelRouter.Route` chooses a route across providers, with provider
  fallbacks.

`ModelRouter.Route` can offer `claude-sonnet-5-high` for the
`sol-medium` and `sol-high` score bands. The `sol-xhigh` correctness floor
requires the Codex route. See the [score bands and route-ID migration](system/domains/model-routing-policy.md#december-13-decision-te-102).

## Human-friendly language capability

`LanguageCapabilityCatalog.Default` embeds the dated German/English language
catalogue. `Find(model, language, thinkingLevel, atUtc)` returns the latest row
of the strongest evidence status for that configuration at the UTC cutoff.
`Records` retains all observations; `Studies` exposes publication kind, primary
URL, takeaway, status, and verification date. An omitted effort is useful for
inspection; routing always uses the actual selected effort.

```csharp
var at = new DateTime(2026, 9, 26, 12, 0, 0, DateTimeKind.Utc);
var record = LanguageCapabilityCatalog.Default.Find(
    KnownModels.Gpt6Luna, "de", EffortLevel.Medium, at);

var requirement = new HumanFriendlyLanguageRequirement
{
    Language = "de",
    MinimumOverall = 0.75m,
    MinimumScores = new()
    {
        Readability = 0.75m,
        AbsenceOfAiIsms = 0.75m,
        FactualRestraint = 0.80m,
    },
    ThinkingLevel = EffortLevel.Medium,
    AllowProvisional = false,
};

var candidates = ModelEfficiencyMatrix.Default.SuggestModel(
    TaskClass.DocEdit, BudgetPressure.Tight,
    [Cli.Codex, Cli.ClaudeCode], at, requirement);

// Apply to an already policy-qualified route at its actual effort.
var evaluated = ModelEfficiencyMatrix.Default.EvaluateModel(
    KnownModels.Gpt56Sol, TaskClass.DocEdit, BudgetPressure.Tight, at,
    desiredEffort: EffortLevel.Medium, requirement: requirement);

var prior = TaskClassRecommendationCatalog.Default.RecommendLanguage(
    TextWorkKind.OperatorMessages, "de");
// Also: Copy, Documentation, Replies. Each prior retains its requirement.
```

The optional `requirement` is the fifth `SuggestModel` parameter and follows
`desiredEffort` in both string and typed `EvaluateModel` overloads. Existing
calls retain their behavior. `Cli.ClaudeCode` names the same runtime as the
existing `Cli.Claude` enum value.

All supplied thresholds are conjunctive and in `[0,1]`; invalid or empty
requirements throw. A missing score cannot satisfy a threshold of zero.
Unverified claims never pass, and provisional measured scores require explicit
opt-in. A different language or effort cannot substitute for missing evidence.
A requested effort that would be clamped to another level does not pass. The
cutoff excludes future observations, and a new failure at the same evidence
status supersedes an older passing score.

For tight or critical budgets, candidates passing the constraint sort by the
recorded USD cost per sample (known costs first), then the established
compatibility preference for ties. Comfortable budgets retain compatibility
ranking among passing models. `Score` remains the legacy compatibility score;
it is not the primary sort key for constrained tight/critical results. A
passing `ModelSuggestion.LanguageCapability` identifies the exact scores,
status, measured cost, and dated evidence used. Empty lists or null evaluations
mean no qualifying evidence; they do not authorize a fallback.

Hosts can inject a validated `LanguageCapabilityCatalog` as the third
`ModelEfficiencyMatrix` constructor argument. This supports evidence snapshots
without services or filesystem access in the selection path. The core library
has no new package dependency. Lookup resolves canonical identities through
the repository price catalogue; imported rows require canonical ids.

The initial seed contains research-informed gaps with null scores and costs,
so the default constrained call currently returns an empty set. Import a real
Voice Lint result to populate measured candidates. The
[concept and intake guide](human-friendly-language.md) documents the shared
schema, equal-weight mean, date precision, provenance, cost limitations, and
all primary sources.

Always establish correctness floors through the existing routing policy before
using this compatibility menu. Language evidence adds a constraint; it does
not alter model tiers, default routes, supported fallback equivalences, or
`policyVersion`. An explicit `EvaluateModel` desired effort must be the effort
that the policy-qualified route will actually execute.
