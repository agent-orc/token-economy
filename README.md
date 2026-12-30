# Token Economy

> Calculate the cost of an LLM coding agent run and choose a model for your
> token budget. The dependency-free .NET core uses one tested catalogue of
> current and historical model prices.

[![NuGet](https://img.shields.io/nuget/v/TokenEconomy.svg?label=NuGet)](https://www.nuget.org/packages/TokenEconomy)
[![NuGet downloads](https://img.shields.io/nuget/dt/TokenEconomy.svg?label=downloads)](https://www.nuget.org/packages/TokenEconomy)
[![CI](https://github.com/agent-orc/token-economy/actions/workflows/ci.yml/badge.svg)](https://github.com/agent-orc/token-economy/actions/workflows/ci.yml)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

```bash
dotnet add package TokenEconomy
```

Package page: [TokenEconomy](https://www.nuget.org/packages/TokenEconomy) ·
[GitHub releases](https://github.com/agent-orc/token-economy/releases)

Input, output, and cache token rates vary by model and date. A hard-coded price
gives the wrong cost for every historical run. Treating a missing
price as `0` hides spending from budget reports. The catalogue records dated
Standard API rates and links to their primary sources, including direct API
prices from vendors outside fleet routing. See
[price history and scope](docs/price-history-research-2026-09-12.md) for
historical corrections, cache semantics, and API cost versus subscription
consumption.

The code-review benchmark category includes 24 sourced measurements across five studies. Compare precision and known-issue coverage under each study’s original review configurations. See the [review research](docs/code-review-research-2026-09-12.md) and [C# guide](https://agent-orchestrator.dev/token-economy/code-review/).

TokenEconomy uses those dated prices for both run costs and model comparisons.
Unknown values remain explicit in the results.

**API guide:** <https://agent-orchestrator.dev/token-economy/api/> — inputs, return types, reasoning effort, scores, and executable C# examples.

**Docs & website:** [Documentation index](docs/index.md) ·
[Model finder](https://agent-orchestrator.dev/token-economy/#finder) · [Explore](https://agent-orchestrator.dev/token-economy/#explore) · [Prices](https://agent-orchestrator.dev/token-economy/#prices) — a static
site built from [`website/`](website/) and deployed by
[`deploy-website.yml`](.github/workflows/deploy-website.yml) (see
[`website/DEPLOY.md`](website/DEPLOY.md)).

**Research plan:** [Forecast each task as a percentage of a five-hour cap](docs/concepts/cap-forecast-per-task.md)
describes what the forecast would measure, its uncertainty, which repository
would own each part, and the proposed implementation steps. The website
[illustrates the plan](website/cap-forecast/index.html). Implementation still
requires operator approval.

**Delegation economy:** [the pattern guide](docs/concepts/delegation-economy.md)
explains how orchestrators assign bounded work to cheaper model tiers and when
to escalate. Prompts and task cards can include the
[standardized context block](contexts/delegation-economy.md) verbatim.
**Task-cutting guide:**
[Dynamic workflows as a task-cutting strategy](docs/analyses/dynamic-workflows-task-cutting.md)
compares one Claude workflow-sized card with small `dependsOn` cards using
Agent Studio token, review, retry, and gate evidence. It includes the current
Claude-only workflow constraint, Codex integration gap, TE-8 routing hook, and
a reusable AI-pattern candidate.

**Prompt-enrichment analysis:**
[Prompt enrichment before an agent run](docs/analyses/prompt-enrichment-preprocessing.md)
quantifies rule, embedding, classifier, and hybrid preprocessing against the
Agent Studio retry baseline. It specifies the auditable
`enrichment-report.json` contract, a Task Server integration boundary, a
selection rubric, and a standalone `ai-patterns` handoff.

## What it does

- **Pricing catalog with history** — the catalog keeps each model’s past rates,
  keyed by `ValidFrom`, without overwriting them. The library uses the rate in effect at the run’s
  timestamp. Use each listing’s canonical `DisplayName` to show the model name
  without maintaining a separate table.
- **Cost API** — `ComputeCost(model, usage, atUtc)` → deterministic
  breakdown + total; unknown models return an explicit unknown, never a
  silent zero.
- **Subscription catalogue** — sourced provider plans, candidate CLI models,
  published quota windows, monthly costs, and headless/third-party use context.
  `SubscriptionCatalogue` resolves a login's plan and model candidates and
  reports plan-change regressions; dated operator quota observations remain
  separate from published facts. See the [domain guide](docs/system/domains/subscription-catalogue.md)
  and its [TE-61 source register](docs/cli-integration-domain/source-register.json).
- **Versioned model-routing policy** — one embedded, schema-backed knowledge
  base resolves model aliases, providers/CLIs, reasoning levels, score tiers,
  correctness floors, workflow exceptions, restrictions, deprecations,
  reissues, and evidence status. The core ladder follows Agent Studio; the local
  policy revision adds explicit Astra, Fable 5.1, Claude Opus 5.5, GPT-6 Sol,
  and GPT-6 Luna support; Claude Sonnet 5.5 is selectable for explicit pins on
  Claude Code v2.1.284 or later, while Haiku 5.5 needs v2.1.293 or later. The versioned policy is
  authoritative; pricing and quota cannot lower its correctness floors. See
  the [generated knowledge view](docs/model-routing-knowledge.md) and
  [authoritative policy](docs/system/domains/model-routing-policy.md).
- **Token-efficiency compatibility matrix** — `SuggestModel(taskClass,
  budgetPressure, availableClis, atUtc)` ranks only policy-selectable core
  models. Use `ModelRoutingPolicy` for correctness decisions and
  `ModelRoutingKnowledgeBase.FallbacksFor(routeId)` for evidence-scoped provider
  fallbacks. Cost class is derived from the pricing catalog, never restated.
- **Agent Studio ingest** — reads each card's durable `task.json` directly and
  upserts model-run metrics by task key + run. It maps model/provider, usage,
  price-at-run-time, final-lane outcome signal, timestamps, project, task type,
  CLI and thinking level; `ModelRunViews` provides daily per-model, CLI, and
  project consumption/outcome views with explicit unresolved-cost counts. Reporting jobs read the files directly and can run while the task server is offline.

- **Provider availability snapshot** — captures provider/CLI probe state,
  independently identified quota windows, observed usage/headroom and reset,
  freshness, conservative warning state, and model-price coverage at one
  decision instant. Imported runs supply only the separately labelled rate and
  exhaustion projection; they never replace observed quota. Unknown, stale,
  suspicious, unavailable, or unpriced inputs cannot render as healthy or as a
  zero cost. The snapshot is routing evidence, not model selection. See the
  [data contract](docs/concepts/provider-availability-snapshot.md) and
  [rendered snapshot](website/provider-quota-dashboard/index.html).

- **Deterministic routing composition** — `ModelRouter.Route` combines an
  upfront estimate, the versioned policy and knowledge base, benchmark and
  trust requirements, workflow capabilities, available CLIs, quota and budget
  for the run, and an optional operator pin. It returns a model and thinking
  level, a decision to wait, or a request for an operator override. Cost and
  quota cannot lower the task’s correctness floor. See the
  [routing API contract](docs/model-routing-api.md).

- **Agent Studio admission loop** — `AgentStudioTaskAdmission.PrepareAttempt`
  stores the intake features and checks the latest classified outcome from
  earlier attempts. Before each attempt, it uses that run’s quota snapshot
  to choose a route, wait, or request an override. It records the full decision
  and returns it for that attempt. This leaves the stored card configuration intact. See the
  [host integration contract](docs/agent-studio-routing-integration.md).
- **Completed-card economics:** compare model/reasoning pairs using local retries,
  dated token costs, review evidence, organisation refusals, and subscription
  quota share through the [decision API and CLI](docs/card-economics.md).
- **Effort dial** — `EffortDial.Default.Pick(position, workClass, cli)` maps one
  'frugal to strong' slider position (0..100) to a model and reasoning level per
  work class from evidence-referenced ladders, applies declared floors, skips
  routing-restricted models, and returns an expected list-price cost range per
  accepted card (Codex also in credits; Claude list price as a flagged proxy).
  `PicksAt` gives the inverse view for every class. See the
  [dial contract](docs/effort-dial.md). The Cost Frontier page shows the dial,
  its evidence and the effort ladders (Quality dial and Effort ladders tabs).

- **Controlled A/B benchmarks** — versioned repository definitions execute the
  same task against model/effort variants in isolated workspaces, retain raw
  append-only measurements, and derive deterministic comparison reports. Start
  with the [end-to-end benchmark methodology](benchmarks/README.md); the
  [protocol background](docs/benchmarks.md) records the established-suite
  influences.
- **External benchmark evidence and price-performance** — schema-backed,
  append-only benchmark definitions and model/effort measurements share one
  typed catalog with controlled setups. `ModelBenchmarkMatrix` returns raw or
  weighted scores, dated token prices, published task metrics, costs under the
  declared assumptions, score per dollar, differences from the reference, and
  evidence age. It ranks candidates that cost less and score at least as well
  as the reference. It recommends; it does not
  route or weaken policy floors. See the [public matrix](website/models/benchmark-detail.html)
  and [refresh recipe](docs/benchmarks-research.md).
- **Human-friendly language capability** — dated German/English evidence for
  six language dimensions, typed overall and per-dimension routing constraints,
  and sample-cost ranking with stable ties. A validated Voice Lint importer
  retains source hashes and history; the [capability guide](docs/human-friendly-language.md)
  and [website matrix](https://agent-orchestrator.dev/token-economy/human-friendly-language/)
  distinguish public research from measured model scores.
- **Study-backed task-class advice** —
  `TaskClassRecommendationCatalog.Default.Recommend(taskClass)` returns the
  ranked equivalent model/thinking set, rationale version, evidence, measured
  cost per outcome, and downgrade boundary used at card creation; a separate
  `Select(set, quotaState, atUtc)` chooses concretely only from fresh quota
  evidence. `OutcomeEfficiency.ComputeObserved` calculates tokens per accepted
  outcome and retry-adjusted dated list-price cost. The published
  [task-class studies](docs/task-class-routing-studies.md) cover the complete
  taxonomy and the first controlled HTML/UI and source-review pilots; the
  concrete card still goes through `ModelRouter` so correctness floors win.
- **Upfront task complexity** — card/repository signals plus measured historical
  neighbours produce a versioned routing score, confidence, token/reissue
  forecast, and audit evidence. A host-supplied mini-model rubric is optional.
  See the [design and backtest contract](docs/concepts/upfront-task-complexity.md).

- **Document-to-text benchmark** — each catalog model attempts the same difficult
  PDF, Word, spreadsheet, and presentation cases. Each capability record links
  to the evidence for that document type. A failed attempt alone cannot
  establish that a model lacks the capability. See the
  [capability-corpus methodology](benchmarks/README.md#anatomy-of-the-document-to-text-corpus).

- **Native media capability catalog** — evidence-dated image, video, music,
  speech, and dictation rows for Codex, Antigravity, and Claude Code are pulled
  from the same embedded catalog convention as pricing. Includes the retained
  N=4 Codex image benchmark and explicit unknown/unverified cost factors. See
  [the capability matrix](docs/media-capabilities.md).

- **Model trust ledger** — records model capability assertions separately from
  durable observed-run, benchmark, or audit evidence. Trust is derived from
  independently verifiable successful artifacts; self-reported claims never
  raise it, and open high-severity incidents restrict the model.

The trust ledger also keeps an explicit observed-run denominator, violations,
and source references, so a per-model/CLI violation rate is `null` rather than
a misleading `0%` when no denominator is retained. See [historical evidence
and rate limits](docs/model-trust-evidence.md).

### Future orchestrator sampling (concept only)

An orchestrator may later use the derived trust level to choose *sampling
frequency*: unverified or provisional model/CLI pairs receive denser audit
sampling, while verified pairs may be sampled less often; any open material
incident restores dense sampling. This is only a measurement concept. It must
not change model selection or override the routing-policy correctness floors,
and a small or missing denominator must never be treated as evidence of safety.

## Install

```bash
dotnet add package TokenEconomy --version 0.7.0
```

The examples below use TokenEconomy 0.7.0, which adds catalogue routing for assessed tasks.

Dependency-free, targets `net10.0`. The API is pre-1.0 and may still shift —
pin a version and watch releases.

## Usage

```csharp
using TokenEconomy;

// The seeded catalog: known Claude 4.x/5.x and OpenAI GPT-5.x/6 models.
var breakdown = ModelPriceCatalog.Default.ComputeCost(
    KnownModels.ClaudeOpus56,
    new TokenUsage(Input: 250_000, Output: 12_000, CacheRead: 40_000),
    DateTime.UtcNow);

if (breakdown.HasPrice)
    Console.WriteLine($"{breakdown.Total} {breakdown.Currency}");   // ≈ 1.25 USD
else
    Console.WriteLine(breakdown.Status);   // UnknownModel or NoPriceForDate — never a silent $0
```

`Total` is `null` for an unknown or unpriced model, never `0` — a missing price
is always explicit. Prices carry history, so a run at an earlier timestamp is
costed with the rate that was valid then.

### Typed model ids

`KnownModels` exposes one `ModelId` constant for every canonical entry in the
default catalog. Pass these values directly to the pricing and efficiency APIs.
Existing callers that expect a `string` can use the implicit conversion from
`ModelId`.

```csharp
var model = KnownModels.ClaudeSonnet56;
var price = ModelPriceCatalog.Default.ResolvePrice(model, DateTime.UtcNow);
var fit = ModelEfficiencyMatrix.Default.SuitabilityOf(model, TaskClass.Feature);

string providerModelId = model;
var customModel = ModelId.Of("provider-model-id");
```

There is deliberately no implicit conversion from `string` to `ModelId`.
Dynamic or custom ids must be explicit with `ModelId.Of(configurationValue)`.
The existing string overloads remain unchanged for external input and preserve
case-insensitive, dot/dash-insensitive, and alias lookup.

The constants are generated from the catalog and checked in. Maintainers can
regenerate them with:

```bash
dotnet run --project tools/KnownModelsGenerator -- src/TokenEconomy/KnownModels.g.cs
```

The test suite renders the file in memory and compares its bytes with the
checked-in output, so a catalog change without regeneration fails CI.

### Benchmark price-performance

```csharp
var assumption = new BenchmarkTokenAssumption(
    InputTokensPerTask: 100_000,
    OutputTokensPerTask: 10_000);
var reference = new BenchmarkCellKey(KnownModels.Gpt62Sol, EffortLevel.High);

var matrix = ModelBenchmarkMatrix.Default.Build(
    "cost-frontier-aa51",
    assumption,
    reference,
    new DateTime(2026, 12, 22, 0, 0, 0, DateTimeKind.Utc));

var candidates = ModelBenchmarkMatrix.Default.FindCandidates(
    reference,
    "cost-frontier-aa51",
    assumption,
    matrix.AsOfUtc);
```

The matrix uses the publisher’s cost per task when available. Otherwise it
prices the declared token mix with `ModelPriceCatalog`. The catalog holds
the token rates. The declared task counts as one request whose prompt is the
input plus cache tokens; for a prompt-size tariff that prompt selects the tier,
and `PriceTier` names it (`standard` or `longPrompt`). The matrix keeps
evidence more than 90 days old and marks it stale.
A candidate is cheaper only when its cost per task is lower than the current
cell's cost per task; a lower price per token alone does not qualify it, and a
cell without a cost per task is never offered as cheaper.
The candidate search excludes retired GPT-5 models and test-only profiles.
Historical benchmark cells remain available through `Build`.

### Choose a setting for an assessed task

Give the router the final assessment, provider quotas and a UTC release cutoff.
The embedded catalogue supplies the scores and prices. A low quota doubles a
setting’s cost for ranking. If every available setting falls short, the caller
gets a wait decision with the original target.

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

`CostPerBenchmarkTaskUsd` describes a task on the named benchmark. It does
not forecast the cost of the caller’s task. See the [routing API](docs/model-routing-api.md#route-an-assessment)
for targets, pins, price units and the audit rows.

### Selecting the correctness route

```csharp
using TokenEconomy;

var decision = ModelRoutingPolicy.Default.RecommendCore(new()
{
    Scorecard = new()
    {
        CorrectnessRisk = 24,
        ExpectedScope = 14,
        ContextDemand = 14,
        TaskTypeAndUncertainty = 6,
        EmpiricalConfidence = 6,
        QuotaAndCostHeadroom = 0,
    },
    CorrectnessTriggers = ["persistentStateMigration"],
});

Console.WriteLine($"{decision.Route.ModelId} @ {decision.Route.ThinkingLevel}");
// gpt-6.2-sol @ high — score 64 is in the Sol/high band (51-69); the migration trigger applies the broadContract floor.
```

The evaluator accepts no price catalog, cost class, or quota snapshot. Quota and
cost headroom contribute only the policy's declared 0-5 intake points; hard
floors are applied afterward. Depending on provider availability, routing may select an explicitly
equivalent fallback, wait, or require an operator override. The correctness
floor applies in every case.

The machine source is
[`src/TokenEconomy/catalog/model-routing-policy.json`](src/TokenEconomy/catalog/model-routing-policy.json)
and is validated against its JSON schema, every price-catalog model for a
registered fleet vendor, the media
catalog's CLI scopes, trust-evidence unknowns, the authoritative Markdown hash,
and the deterministic generated public view. Unknown models or levels,
unsupported combinations, restrictions, deprecations, and provisional evidence
are returned explicitly by `ModelRoutingKnowledgeBase.Resolve`.

As of **2026-09-25**, core Luna/medium uses `gpt-6-luna`, and Sol/medium
and Sol/xhigh use `gpt-6-sol`. Terra/medium retains `gpt-5.6-terra` to preserve
score bands and reissue steps, although it now costs more per output token
than GPT-6 Sol. The operator chose the new-card GPT-6 baseline using dated
prices and vendor claims; local completion cohorts remain provisional.
Score weights, hard floors, and reissue rules are unchanged. Read the
[policy and before/after prices](docs/system/domains/model-routing-policy.md)
and the [public policy view](https://agent-orchestrator.dev/token-economy/routing-policy/).

Every task-class view lists GPT-6 candidates and explicit GPT-5.6 fallbacks,
with dated prices on the website. Historical study outcomes remain separately
attributed; no GPT-6 completion rate or cost per successful card is invented.
Mini/high remains the bounded-pipeline exception. Existing aliases and pins are
preserved, and both GPT-6 migrations remain proposal-only: an `ultra` pin would
require an explicit downgrade to `xhigh`, and local no-regression qualification
is incomplete.

### Migrating versioned model families

Agent Studio can consume the versioned
[`model-migrations.v1.json`](src/TokenEconomy/catalog/model-migrations.v1.json)
catalog directly by repository path or raw URL. Its adjacent JSON Schema fixes
the v1 contract, including generation order, derived cost-class movement,
thinking-ladder compatibility, context change, repository evidence, and the
`safeAuto` decision. The catalog also publishes the post-migration model sets
and quota-aware alternative for `chore`, `feature`, `bug`, `dossier`, and
`mechanical` cards.

The default strategy is `latestInFamily`, but automatic application is gated:
same family, newer generation, same or lower known cost class, compatible
ladder, and comparable no-regression evidence are all required. The consuming
orchestrator must also resolve the target's dated price and current CLI
availability. It applies the migration to the attempt-local route without
rewriting card configuration or overriding an explicit operator pin. See the
[migration rules](docs/model-migrations.md).

## Status

The pricing catalog + cost API were extracted from `CodingAgentRunner.Pricing`
(v0.5.0) into this standalone package (0.1.0); **0.2.0** adds the
token-efficiency matrix + `SuggestModel`. **`TokenEconomy` 0.2.0 is published
on [nuget.org](https://www.nuget.org/packages/TokenEconomy/0.2.0)**; release
operations and the one-time setup fallback are documented in
[docs/PUBLISHING.md](docs/PUBLISHING.md), with the verified TE-1 operator
handoff retained in
[results/TE-1-nuget-first-publish.md](results/TE-1-nuget-first-publish.md).

## Repository layout

| Path | What it holds |
| --- | --- |
| `src/TokenEconomy/` | The published library. `catalog/` holds the embedded price, routing, migration, task-class, and media-capability JSON. |
| `src/TokenEconomy.Benchmarks/` | CLI that executes the A/B and document-to-text benchmark runs. |
| `tests/TokenEconomy.Tests/` | xUnit suite; also the guard that the website data cannot drift from the library. |
| `benchmarks/` | Benchmark setups, fixtures and corpora, plus append-only raw results under `benchmarks/results/`. |
| `docs/` | Concepts, benchmark guide, publishing and repository metadata. |
| `contexts/` | Short, reusable policy blocks for agent and task-card prompts. |
| `results/` | Retained operator and backtest records. |
| `scripts/` | Release, pack, and website-data generation. |
| `tools/` | The complexity-backtest report generator. |
| `website/` | The repository's own static site. |

The static HTML in **`website/`** is the source for the public documentation at
<https://agent-orchestrator.dev/token-economy/>.
To keep the published charts and tables in sync with the library, `scripts/generate-website-data.py` regenerates
`website/data/*.json` from the committed evidence, and CI rejects stale data.
Preview it locally on <http://localhost:4340> with:

```bash
python -m http.server 4340 --directory website
```

See [`website/README.md`](website/README.md) for the content rules and
[`website/DEPLOY.md`](website/DEPLOY.md) for deployment.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for build and test steps and the
project's invariants. Issues and pull requests are welcome. Report security
issues through the private process in [SECURITY.md](SECURITY.md).

## Agent Orchestrator ecosystem

In the Agent Orchestrator family, TokenEconomy calculates run costs and helps
you choose a model for your remaining tokens.
[Agent Studio](https://github.com/agent-orc/agent-studio) turns tasks into
agent runs and supplies the run metrics TokenEconomy imports. The
[Runner](https://github.com/agent-orc/runner) provides the process and protocol
support to launch coding-agent CLIs and report the token usage the library
prices. [Agent Chat](https://github.com/agent-orc/chat) provides the
conversation UI for those runs. See the other projects on the
[Agent Orchestrator website](https://agent-orchestrator.dev/) and in the
[agent-orc GitHub organization](https://github.com/agent-orc).

## License

[Apache-2.0](LICENSE) © 2026 Robert Mischke. See [NOTICE](NOTICE).
