# Model Routing Policy

Version: 2026-12-21

Status: GPT-6.2 fleet baseline, decided 2026-12-13; Claude 5.6 defaults, decided 2026-12-21

Owner: Pipeline and CLI domains

The [assessment overload](../../model-routing-api.md#route-an-assessment)
of `ModelRouter.Route` uses benchmark targets and dated catalogue costs.
The final band requires 60%, 80% or 90% of the best unrestricted, non-test
score, or a gap of at most three points for Critical. Capacity affects the
choice after the target is set. A caller pin below target is marked explicitly.
The fixed routes in `model-routing-policy.json` serve the existing
`Route(ModelRoutingSelectionRequest)` overload. The following policy describes
that admission path.

This page is the authoritative answer to two questions:

1. Which model and thinking level should perform a task or bounded pipeline
   decision?
2. Why is that route proportionate to the task's correctness risk, expected
   scope, context demand, available quota, and observed outcomes?

The policy selects the cheapest tier that clears the required capability floor.
It does not claim that a larger model repairs a vague task, a broken gate, or
missing evidence. Explicit operator pins still win, but the UI or orchestrator
should explain when a pin is below the policy floor.

## December 13 decision (TE-102)

Codex uses `gpt-6.2-sol` across the weighted core score bands. The prior route
IDs map to the current ones as follows. Hosts should obtain new route IDs from
the current policy. Persisted decisions retain their original policy version,
route ID, model and effort.

| Score or role | Previous route ID | Current route ID | Effort |
|---|---|---|---|
| 0–20 | `luna-medium` | `sol-low` | low |
| 21–50 | `terra-medium` | `sol-medium` | medium |
| 51–69 | `sol-medium` | `sol-high` | high |
| 70–100 | `sol-xhigh` | `sol-xhigh` | xhigh |
| Bounded pipeline decision | `mini-high` | `sol-bounded-low` | low |

Unclear bugs require at least `sol-medium`. Public protocols, persistent
migrations, broad subsystem changes and ambiguous authorizing decisions
require at least `sol-high`. Correctness-critical triggers require
`sol-xhigh`. Sonnet 5 high is the provisional provider fallback for
`sol-medium` and `sol-high`. The score thresholds and one-tier semantic
reissue step apply across the four core bands.

`CliTaskDefaultFor("codex", ...)` returns Sol low for chores, medium for
features and known-cause bugs, and xhigh for large or hard cards. These
match `EffortDial.Pick` at position 50. The dial uses Sol across its Codex
bands and allows explicit Astra 6.2 escalation for hard and creative work
with published benchmark evidence. GPT-6.3 Astra is a recorded candidate
available through its test-only pin. Claude Code uses the December 8
defaults below.

GPT-5 models leave routing, task-class alternatives and public site data.
Their canonical IDs, pricing aliases and dated tariffs remain in the
library price catalogue for historical costing. Retired GPT-5 pins require an explicit
operator update. Historical benchmarks and earlier routing decisions retain
their original model attribution. Later sections document earlier decisions
and their evidence.

## Historical September 25 decision and prices

New fleet cards prefer GPT-6 Sol from 2026-09-25. This is an **operator decision
backed by dated prices and vendor claims, not yet by a local completion cohort**.
GPT-6 Luna replaces GPT-5.6 Luna for mechanical work; GPT-6 Sol replaces both
Sol routes. Historical GPT-5.6 outcomes remain attributed to GPT-5.6.

Prices below are standard USD per million input / cached-input / output tokens,
as of 2026-09-25. They describe equal token volumes, not measured cost per card.

| Tier / score | Before | After | Before price | After price | Delta input / cached / output |
|---|---|---|---|---|---|
| `luna-medium`, 0–20 | gpt-5.6-luna / medium | gpt-6-luna / medium | 0.20 / 0.02 / 1.20 | 0.10 / 0.01 / 0.50 | −50% / −50% / −58.33% |
| `terra-medium`, 21–50 | gpt-5.6-terra / medium | gpt-5.6-terra / medium | 2 / 0.20 / 12 | 2 / 0.20 / 12 | 0% / 0% / 0% |
| `sol-medium`, 51–69 | gpt-5.6-sol / medium | gpt-6-sol / medium | 4 / 0.40 / 20 | 2 / 0.20 / 10 | −50% / −50% / −50% |
| `sol-xhigh`, 70–100 | gpt-5.6-sol / xhigh | gpt-6-sol / xhigh | 4 / 0.40 / 20 | 2 / 0.20 / 10 | −50% / −50% / −50% |

**Retain GPT-5.6 Terra as the score-band route for this revision.** GPT-6.1 Terra is available for explicit provisional pins, at $1/$0.05/$5 per million input/cache-read/output tokens. The older model’s June 26 price
remains dated in the catalogue. At its historical June tariff it is no longer a cheaper alternative to GPT-6 Sol:
input/cache rates match and $12 output is 20% above Sol's $10. At a reference
10,000 uncached input plus 1,000 output tokens, Luna changes $0.0032 → $0.0015
(−53.125%), Terra stays $0.032, and either Sol tier changes $0.060 → $0.030
(−50%). This mix is an illustration, not a measured workload.

Retaining Terra preserves four score bands and a substantive one-tier semantic
reissue step while the new class priors prefer Sol for new work. A collapsed
Luna/Sol/Astra ladder would introduce Astra at $10 / $1 / $50, five times Sol's
token rates ($0.150 for that reference mix), without a validated cohort and
with access errors. That is not justified now. Review Terra's removal after
the cohort below; do not describe it as the price sweet spot. Scored tasks may
still use Terra, and its bounded review pilot remains historical evidence.

No score weights, score thresholds, hard-floor triggers, quota boundary, or
reissue counts change. The changed numbers are the dated price comparisons,
policy/evidence dates, and supported CLI levels. Changed Sol route evidence
labels are `provisional`: the correctness floor is still enforced independently
by `hardFloors`, and the old Sol/medium observational evidence does not transfer.
GPT-5.6 Sol's $4 / $0.40 / $20 price is promotional at least through 2026-11-21.
Bare aliases `sol` and `luna` retain their GPT-5.6 identities to avoid silently
rewriting pins; new cards should store canonical GPT-6 ids.

## Routing tiers

| Route | Default use | Do not use for | Evidence and rationale |
|---|---|---|---|
| `gpt-6-luna` / `medium` | Trivial, mechanical, locally specified changes with a small diff and deterministic verification. | Unclear bugs, public contracts, migrations, security, concurrency, distributed state. | Provisional operator prior; no qualifying local completion cohort. Add all ten empirical-uncertainty points until comparable evidence exists. |
| `gpt-5.6-terra` / `medium` | Standard, reversible changes within one subsystem scoring 21–50. | P0, fencing, distributed authority, data loss, broad architecture. | Retained transitional tier; eight historical task records had no known grade or trustworthy terminal cohort. It offers no token-price advantage over GPT-6 Sol. |
| `gpt-6-sol` / `medium` | New-card prior for features, bugs, demanding implementation, research, broad context, and two to three subsystems. | Work triggering the correctness-critical hard floor. | Provisional operator decision backed by prices and external claims. GPT-5.6 Sol's seven favorable historical runs are not GPT-6 measurements. |
| `gpt-6-sol` / `xhigh` | P0, fencing, leases, distributed authority, security boundaries, destructive migrations, data-loss prevention, subtle concurrent state machines. | Routine work solely because quota is available. | Retains the correctness floor; GPT-6 local quality remains provisional. No price or quota rule lowers it. |
| `gpt-5.4-mini` / `high` | Bounded pipeline decisions over compact structured evidence and a deterministic output contract. | Core implementation, unbounded architecture, ambiguous consequential decisions. | Unchanged role exception; move to Sol/medium when authorizing evidence is ambiguous or unbounded. |

Task-class priors are independent of the score ladder: starting new cards on
Sol is an operator preference, not permission for a class hint or legacy
fallback to bypass concrete-card scoring. Every class publishes GPT-6 candidates
first and separately lists GPT-5.6 fallbacks with catalogue-derived dated prices.
Legacy fallback sets are explicit operator alternatives, not automatic
no-regression or provider-equivalence declarations. Bounded graphical judgment
and consistency checks retain Mini/high; their GPT-6 Sol candidate applies to
unbounded or consequential analysis. Historical measured class baselines stay
separately attributed, with unknown GPT-6 outcome rates and costs.

## Model support and vendor overrides

Operator observations of 2026-09-25 superseded the September 24 discovery notes.
The TE-59 capability refresh of 2026-09-29 corrects the Codex ladders without
changing any route, score band, floor or fallback:

- `gpt-6-sol`: `low`, `medium`, `high`, `xhigh`, `max`, `ultra`; CLI default
  `medium`. `gpt-6-luna`: `low`, `medium`, `high`, `xhigh`, `max`; OpenAI states
  Luna has no `ultra`. Source: the Codex model catalogue served to codex-cli
  0.155.0 on 2026-09-29 (also bundled in rust-v0.157.0 to rust-v0.159.0).
  Runner probes that day completed Sol at `max` and `ultra` and Luna at `max`;
  the API rejected `minimal` for both GPT-5.6 Sol and GPT-6 Luna. Policy routes
  still pin `medium` or `xhigh` explicitly. Sol runs on the workstation and
  agent-runner-01 since September 24; Luna passed the runner probe on
  September 25. Level availability is not quality evidence.
- GPT-5.6 Sol and Terra gain `max` and lose `minimal`; GPT-5.6 Luna is
  `low` through `max` (no `ultra`); GPT-5.5 is `low` through `xhigh`.
- `gpt-6-astra`: `low`, `medium`, `high`, `xhigh`, `max`, `ultra`; selectable
  and provisional. Two `access_programs.cyber` HTTP 400s in about eight runs on
  September 18 are an access warning, not a quality failure rate. Keep it an
  explicit evaluation or operator pin, outside the default ladder.
- Source GPT-5.6 Sol `ultra` pins map to GPT-6 Sol `ultra`, and GPT-5.6 Luna
  and GPT-6 Luna share one ladder, so the successor ladders are compatible.
  Both migrations remain proposal-only until all
  [five facts](../../model-migrations.md) hold.
- Availability warning: OpenAI retired `gpt-5.4-mini` from Codex with ChatGPT
  sign-in on 2026-08-31, and a runner probe on a ChatGPT account returned
  HTTP 400. The Mini/high bounded-decision route still resolves for API-key
  Codex; replacing it is an open operator decision.

### Additional supported models

- `gpt-6.3-astra` is a provisional, test-only Codex pin for core tasks. Resolve the full model ID with one of `low`, `medium`, `high`, `xhigh`, `max` or `ultra`. The fleet probe on runner-01 reports Codex CLI 0.177.1 or later, a `medium` CLI default and 272,000-token default context. The version-aware resolver uses 0.177.1 as the conservative floor. A pin still requires an explicit effort. Codex Persistent mode is recorded as a separate execution mode because the policy compares ranked effort levels. [OpenAI Codex model guide](https://developers.openai.com/codex/models), retrieved 2026-12-15.
- `gpt-6.1-sol`: `low`, `medium`, `high`, `xhigh`, `max`; selectable and provisional for explicit pins. The [OpenAI model page](https://developers.openai.com/api/docs/models/gpt-6.1-sol) lists those API levels. The operator ran it on Codex 0.166.0 with ChatGPT Pro on 2026-11-01; 0.155.0 refused it. The resolver uses 0.166.0 as a conservative proven-working floor. Earlier discovery listed `minimal` without a successful execution; it is not accepted as a CLI level. No default route, prior or fallback is added.
- `gpt-6.1-terra`: `low`, `medium`, `high`, `xhigh`, `max` for provisional explicit Codex pins; the [API model page](https://developers.openai.com/api/docs/models/gpt-6.1-terra) also lists `none`, but that is not a confirmed CLI effort. The same operator probe ran Terra on 0.166.0 and saw 0.155.0 refuse it. Its Standard API tariff is half of GPT-5.6 Terra and GPT-6.1 Sol, but vendor quality claims do not establish a coding tier. Keep the 21–50 route on GPT-5.6 Terra until paired medium-effort repository coding and review cases verify returned model ids, correctness, retry/reissue counts, tokens, and cost/latency. A separate matched medium/xhigh cohort is needed before GPT-6 Sol → GPT-6.1 Sol becomes automatic.

API and Codex ladders are different evidence scopes. The
[Sol model page](https://developers.openai.com/api/docs/models/gpt-6-sol) and
[Luna model page](https://developers.openai.com/api/docs/models/gpt-6-luna),
retrieved 2026-09-29, list API `none` through `max` with default `medium`.
External API `max` results must retain that effort label; Codex `max` support
does not turn them into measurements of local `medium`/`xhigh` routes.

The price catalogue also covers direct API models from vendors without a
registered fleet CLI. These listings provide prices and release dates.
`ModelRoutingKnowledgeBase.Resolve` returns `UnknownModel` for their IDs,
and `ModelEfficiencyMatrix.Describe` covers the models in the routing policy.

Anthropic vendor overrides retain `claude-haiku-4-5`, `claude-sonnet-5`, and
`claude-opus-5`. Haiku and Opus are selectable for explicit pins with provisional
fit; Sonnet/high remains the declared provisional fallback for Terra/medium and
Sol/medium only. **No provider equivalence to Sol/xhigh is established.** Cards
that run on Claude Code take the per-task-type defaults of the
[2026-12-08 decision](#claude-code-task-defaults-2026-12-08-te-89). Pins
below the floor must be flagged. Fable 5.1 remains separately selectable and
provisional, without adding an automatic fallback.

Add `claude-opus-5-5` as the priced Opus alternative: Anthropic's
[September 22 changes](https://platform.claude.com/docs/en/models/opus-5-5/whats-new-opus-5-5),
retrieved September 25, document $4 / $20 input/output versus Opus 5's $5 / $25,
a 20% reduction, and cached reads of $0.20 versus $0.50 (60% lower). The catalogue
retains dated prices. Its `low`/`medium`/`high`/`xhigh`/`max` ladder and successful
Claude Code 2.1.281 observation remain provisional; 2.1.270 silently fell back.
Always-on thinking and tool-use changes require compatibility checks. Lower
prices alone do not authorize automatic migration or correctness-floor equivalence.

The 2026-10-21 revision makes `claude-sonnet-5-5` selectable for explicit
evaluation and operator-pinned core tasks. [Claude Code model configuration](https://code.claude.com/docs/en/model-config)
documents v2.1.284 or later for Sonnet 5.5 and v2.1.293 or later for Haiku 5.5.
Both support `low`, `medium`, `high`, `xhigh`, `max`, with `medium` as the CLI default.
The operator reports Claude Code 2.1.305 on TUFI2, agent-runner-01, and all
KORI review containers, with the KORI Dockerfile pinned. On 2026-10-20,
agent-runner-01 answered `claude -p --model claude-sonnet-5-5` and
`--model claude-haiku-5-5` using the runner credential. Earlier v2.1.281
returned `unrecognized_model`; Haiku 5.5 fell back to Haiku 4.5.
The version-aware resolver rejects a known model when the supplied installed
CLI version is below its documented minimum. It does not infer CLI availability
when no installed version is supplied.

The 2026-12-21 revision adds `claude-opus-5-6` and `claude-sonnet-5-6`, both
released that day at the 5.5 prices: $4 / $0.20 / $20 and $2 / $0.10 / $10
input / cache read / output per MTok, 1M context and 128K output
([pricing](https://platform.claude.com/docs/en/about-claude/pricing),
[release notes](https://platform.claude.com/docs/en/release-notes/overview),
retrieved 2026-12-21). Both support `low`, `medium`, `high`, `xhigh`, `max` with
provider default `medium`, and thinking is always on. The minimum Claude Code
version is 2.1.354, the first changelog entry that adds them. On 2026-12-21,
agent-runner-01 answered `claude -p --model claude-opus-5-6` and
`--model claude-sonnet-5-6` with the runner login on 2.1.354, and `modelUsage`
named the requested model; 2.1.327 returned `unrecognized_model`. Both are
selectable and provisional. Anthropic warns that code written for the 5.5
models can break if it edits the system prompt, tools or earlier messages.

Haiku 5.5 is selectable only for operator-pinned bounded classification,
auto-tagging and fixture tasks. Sonnet low remains the coding economy floor.
No default route, correctness floor, provider fallback or automatic migration
changes. The Sonnet 5/high fallback keeps its full model id, so the `sonnet`
alias moving to Sonnet 5.5 does not change it.
Claude Code documents `xhigh` for Opus 5, 4.8 and 4.7 (now listed), no `xhigh`
for Sonnet 4.6 (removed), and no effort at all on Haiku 4.5, whose levels stay
nominal labels.

The same revision registers a third provider, `google`, with the
**Antigravity CLI (`agy`)** as its CLI (`cliId` `antigravity`), alongside
Codex for OpenAI and Claude Code for Anthropic. Two Gemini models are
**test-only pins** (`testOnly: true`): explicit evaluation or operator pins
only, with no default tier, task-class prior, provider fallback, automatic
migration or correctness-floor equivalence.

- `gemini-4-argon`: `low`, `medium`, `high`; selectable, provisional, frontier,
  core task only. Aliases `gemini-4-argon-low`, `-medium` and `-high` are the
  effort-suffixed ids listed by agy 1.4.0 on 2026-10-16; they resolve to the
  same model and do not change its 2026-10-13 publication date.
- `gemini-3.8-flash`: `low`, `medium`, `high`; selectable, provisional,
  balanced, core task only, with the same `-low`/`-medium`/`-high` aliases.
  Antigravity announced it on 2026-09-01; its API tariff starts with the
  2026-09-02 Gemini API GA.

agy also accepts `--effort xhigh` and `max`, but the Gemini model
documentation confirms only `low`/`medium`/`high`, so only those are
supported. The access path for orchestrated runs is unresolved: the
[Antigravity FAQ](https://www.antigravity.google/docs/faq/) supports direct
`agy -p` scripting, but not wrapping agy in third-party coding agents under
consumer plans. Gemini API prices in the catalogue do not establish
Antigravity subscription costs.

The Haiku, Argon and Flash limits above were rechecked on 2026-10-27 against
[Claude Code model configuration](https://code.claude.com/docs/en/model-config),
the [Argon model page](https://ai.google.dev/gemini-api/docs/models/gemini-4-argon),
the [Flash model page](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash),
and Google's [Argon Antigravity announcement](https://antigravity.google/blog/gemini-4-argon-in-google-antigravity).
The announcement dates the Antigravity rollout October 13; the October 16
`agy` listing is a separate operator observation.

## Gemini catalogue refresh, 2026-12-13 (TE-100)

The resolver accepts `gemini-4-neon` for explicit, provisional core-task test
pins at `low`, `medium`, `high`, and `xhigh`. Google documents `high` as
the model's default and a November 18 Antigravity CLI rollout for paid Pro
and Ultra subscribers. The fleet has no local compatibility cohort for Neon.
See the [API guide](https://aistudio.google.com/docs/whats-new-gemini-4-neon)
and [Antigravity rollout](https://antigravity.google/blog/gemini-4-neon-in-google-antigravity/).

Gemini 3.6 Flash, 3.5 Flash-Lite, and 3.1 Pro Preview are API inventory with
restricted routing. Carbon's paid API is generally available and its fleet
routing remains restricted. Google redirects the legacy Gemini 2.5 Pro and
Flash API IDs on December 1 and plans to redirect Argon on December 15.
These are vendor endpoint changes. Token Economy continues to use its explicit
pin, default route, fallback and migration policy. See the [dated catalogue
refresh](../../model-catalogue-refresh-2026-12-13.md).

## External evidence, retrieved 2026-09-25

The [September 22 OpenAI announcement](https://openai.com/index/introducing-gpt-6-sol-and-luna/)
reports roughly half the factual errors for Sol versus its predecessor on an
internal, error-selected conversation evaluation. This is a vendor claim,
not a local coding failure rate. It reports DeepSWE v1.1 scores of 68.8% for
Sol and 66.6% for Luna at API `max`. The
[Artificial Analysis Sol page](https://artificialanalysis.ai/models/gpt-6-sol)
and [Luna page](https://artificialanalysis.ai/models/gpt-6-luna) show Intelligence
Index v4.3.2 scores of 48 and 37, at API `max`, respectively. These live pages
are recorded as September 25 first-observed public snapshots, not invented run
dates. Sample denominators and confidence intervals are unknown.

Dated, sourced rows live in
[benchmark-results.json](../../../src/TokenEconomy/catalog/benchmark-results.json).
Their local-routing `evidenceStatus` is `provisional`; publisher attribution
and external numeric scores remain intact. Do not merge different index versions
or infer local success rates from these results.

## Weighted decision

Score the task at intake from information available before implementation. Use
the expected diff and affected contracts, not the eventual diff. The maximum is
100 points.

| Criterion | Weight | Scoring anchors |
|---|---:|---|
| Correctness risk | 35 | `0`: prose, formatting, or a non-behavioral local edit. `12`: reversible local behavior with a clear test. `24`: persistent state, a public contract, an unclear bug, or a consequential migration. `35`: P0, fencing or lease authority, security boundary, distributed concurrency, or plausible data loss. |
| Expected scope | 20 | `0`: up to about 50 changed lines in one subsystem. `8`: about 51-200 lines or two tightly related components. `14`: about 201-500 lines or three subsystems. `20`: more than 500 lines, four or more subsystems, or a repository-wide migration. Generated files do not count. |
| Context demand | 20 | `0`: exact file and behavior are known. `8`: one adjacent component or contract must be read. `14`: several layers or historical behavior must be reconciled. `20`: broad codebase references, architecture history, and cross-repository or distributed invariants are required. |
| Task type and uncertainty | 10 | `0`: mechanical chore or copy change. `3`: clear refactor or content task. `6`: well-specified bug or feature. `10`: unknown root cause, architecture decision, or requirements that must be derived. Task type is a prior, not a verdict. |
| Empirical confidence | 10 | `0`: a comparable cohort has at least 20 runs, useful grade coverage, at least 70% A/B among known grades, and under 10% reissue. `3`: at least five favorable comparable runs. `6`: sparse or mixed evidence. `10`: no comparable cohort, repeated reissues, or an unfavorable cohort. |
| Quota and cost headroom | 5 | `5`: the preferred provider is comfortably below its caps. `3`: a quota window is nearing its cap. `0`: the preferred route is capped or unavailable. This criterion may move a borderline task down, but never below a hard floor. |

For core task execution, map the total to the ladder:

| Score | Route |
|---:|---|
| `0-20` | Luna / medium |
| `21-50` | Terra / medium |
| `51-69` | Sol / medium |
| `70-100` | Sol / xhigh |

The Mini route is a role exception, not the bottom rung of the core-task
ladder. Select it only when the call is a bounded pipeline decision with
structured evidence and a parseable output contract.

### Hard floors

Apply these after scoring:

- P0, fencing, lease ownership, stale-write rejection, distributed authority,
  security boundaries, and credible data-loss paths require Sol/xhigh.
- A public protocol, persistent-state migration, or change spanning three or
  more runtime subsystems requires at least Sol/medium.
- An unclear bug requires at least Terra/medium even when the expected diff is
  tiny.
- A bounded decision that can itself authorize a destructive, security, or
  lane-affecting action must move from Mini to Sol/medium when its evidence is
  ambiguous or unbounded.
- Quota and cost never lower a hard floor. Prefer an equivalent-capability
  provider fallback, wait for quota, or request an explicit human override.

### Reissue rule

Re-score from the newest evidence. A substantive C/D review or a semantic
reissue sets empirical confidence to `10` and raises the next attempt by at
least one core tier. Do not promote for an environmental failure, stale base,
broken test host, cancellation, quota truncation, or missing delivery path. Fix
that substrate instead.

After two semantic failures at the stronger tier, stop model escalation. Narrow
the task, improve its evidence, or ask for a human decision.

## Human-friendly language constraint

Human-friendly language is a dated constraint on a model, language, and
thinking level, not a capability-tier change. `LanguageCapabilityCatalog`
keeps readability, warmth, directness, absence of AI mannerisms, tone adherence,
and factual restraint separate. A requested overall or per-dimension floor
must be met by evidence for the exact execution configuration.

Apply the concrete task's correctness score and hard floors first. Text work
(copy, documentation, operator messages, and replies) may use the existing
`DocEdit` class prior, but consequential content still inherits the task's
correctness floor. A cheaper language-qualified model cannot lower that floor,
change a declared provider equivalence, or become an automatic fallback.
If no qualified route has sufficient language evidence, wait or obtain evidence.

`SuggestModel` and `EvaluateModel` accept an optional
`HumanFriendlyLanguageRequirement`. Under tight or critical budget pressure,
the constrained compatibility menu ranks passing models by measured sample
cost and keeps the established preference for cost ties. This is a menu for
an already established correctness route, not admission authority. Unknown
scores/costs remain unknown; unverified claims cannot meet a constraint, and
provisional measurements require explicit caller opt-in.

The seed dated 2026-09-25 records methodological public research with unknown
model-specific scores. It makes no claim that any model clears the text prior.
Voice Lint imports supply measured rows with immutable source provenance.
See [the capability and intake contract](../../human-friendly-language.md)
and [the API](../../model-routing-api.md#human-friendly-language-capability).
The language constraint itself changes no machine policy threshold, route, tier,
or fallback. This support revision sets `policyVersion` to 2026-10-04.

## Historical GPT-5.6 benchmark basis

AGT-2243 produced `results/model-benchmark.md` and
`results/model-benchmark.json` from a read-only snapshot on 2026-07-23. The
snapshot found 152 task records across nine projects, included 121 records with
run evidence, and formed 19 model, thinking-level, and task-type cohorts.

The report is observational history, not a controlled benchmark:

- Grade coverage was 33.9%.
- Duration coverage was 91.7%.
- Token coverage was 36.4%.
- A record retains only its final model and thinking level, so attempts cannot
  be split when a card changed route.
- Reissues also reflect task quality, gate defects, stale bases, and historical
  orchestrator behavior.

These are the policy-relevant aggregates:

| Cohort | Runs | Known grade result | Reissue result | Policy reading |
|---|---:|---|---|---|
| Sol/medium, chores and features | 7 | 5 known, all A/B | 0/7 | Supports the historical GPT-5.6 Sol/medium baseline only. |
| Sol/high, chores and features | 6 | 5 known: A2, B2, C1 | 0/6 | Favorable but too small to justify a separate default tier. |
| Sol/xhigh, all task types | 78 | 22 known: A2, B2, C2, D16 | 32/78 | Strong selection bias and pipeline churn. Keep it as a risk floor, not a blanket default. |
| Terra/medium, chores and features | 8 | 0 known | 0/8; records were backlog or progress | Insufficient terminal evidence. Terra remains provisional. |
| Mini/medium, chores and features | 2 | Both B | 0/2 | Too small and the wrong role to validate Mini for core implementation. |
| Claude Sonnet 5/high, features | 4 | 3 known, all A/B | 0/4 | A reasonable equivalent-provider signal when Codex quota is constrained, still with a small sample. |

The single Sol/medium bug record had an unknown grade and was reissued, so it
does not support a bug-quality conclusion. Token coverage is also too low to use
the reported token medians as routing thresholds.

There was no Luna cohort. AGT-2200 had not run and its 2026-07-23 scope update
moved controlled model comparisons to the Token Economy A/B harness. Therefore
the Luna and Terra tiers must remain visibly provisional until fresh, identical
scenario runs exist.

## Five historical cards (original score interpretation)

The score below is the route that would have been chosen at intake from the
card text. The observed route and later outcome are evidence, not inputs
silently used to rewrite the initial estimate.

| Card | Risk | Scope | Context | Type | Empirical | Quota | Initial route | Why |
|---|---:|---:|---:|---:|---:|---:|---|---|
| AGT-2241, remove the chat paperclip control while preserving paste | 0 | 0 | 0 | 0 | 10 | 5 | `15`, Luna/medium | A local mechanical removal with a named regression spec. Luna was unvalidated, so all uncertainty points remain. |
| AGT-2268, copy the task key from detail and board surfaces | 12 | 8 | 8 | 6 | 10 | 5 | `49`, Terra/medium | Reversible UI behavior across two surfaces, clipboard interaction, feedback, and Playwright proof. Its later semantic reissues would promote the next attempt to Sol/medium under the reissue rule. |
| AGT-2249, align pipeline settings rows and expose all step toggles | 12 | 8 | 8 | 6 | 6 | 5 | `45`, Terra/medium | A standard frontend feature in one subsystem with several related components and an explicit visual test. Later semantic reissues would promote it to Sol/medium. |
| AGT-2243, aggregate model history across storage variants | 12 | 14 | 20 | 6 | 10 | 5 | `67`, Sol/medium | The source change is a script, but correctness depends on broad task-schema history, legacy fields, lane semantics, idempotency, and data-quality interpretation. The observed Terra run required reissues and ended grade D, which is consistent with choosing a stronger initial route, not proof of causality. |
| AGT-2182, persist restart-safe RunAttempt and ReviewAttempt fencing | 35 | 20 | 20 | 10 | 10 | 5 | `100`, Sol/xhigh | P0 distributed authority, stale-write rejection, leases, idempotency, restart behavior, and many interacting runtime paths trigger the hard floor independently of quota. |

For every one of these cards, bounded supporting aspect and orchestrator calls
may still use Mini/high. The table selects the core implementation route.

## Quota and provider handling

1. Establish the correctness floor and score before consulting quota.
2. If the preferred model is available, use the scored route.
3. If a quota window is near its cap, first select a benchmark-supported,
   equivalent-capability provider route. Record that fallback in the run.
4. Downgrade one core tier only when the score is within five points of the
   lower threshold, no hard floor applies, and verification is deterministic.
5. If no safe route is available, wait or ask for an explicit override. Never
   silently spend correctness margin.

Quota state is run-scoped. It must not rewrite the card's configured model, and
the decision log must retain the recommended route, selected route, selection
source, score, and reason.

## Follow-up: local cohort and migration confirmation

Before qualifying GPT-6 routing fit, collect **80 completed cards**: 20 each
for mechanical/document edits on Luna/medium, reversible features/UI, bugs and
research on Sol/medium, and correctness-critical/security work on Sol/xhigh.
For the Sol/medium groups retain source-code review and research slices explicitly.
Keep separate per-model, effort and task-class denominators; no blended class
average can certify another class. Twenty per stratum matches the existing
empirical-confidence gate; it is a minimum pilot, not statistical proof.

Run identical repository fixtures in fresh workspaces with GPT-5.6 and GPT-6
Sol/Luna, at the same supported effort, with at least three repetitions of
all four curated hard coding cases (boundary, Unicode/locale, cross-file,
underspecified), then expand to at least five independent scenarios and 20
attempts per candidate/class. Separately compare Sol/xhigh for security and
concurrency; medium-only coding results cannot certify that floor. Retain
setup hashes, actual returned model/effort, CLI version, prompts, raw outputs,
verification logs, timeout/access failures, and dated usage/cost.

Record first-attempt verified completion, final completion, A/B/C/D review
coverage, semantic reissues versus environmental retries, critical defects,
input/cache/output tokens, wall-clock median and p95, and retry-adjusted dollars
per accepted outcome including verification. Unknown usage or grades stay null.
Use blinded review on paired card snapshots; do not pool later escalated attempts
under their final model. Target at least 70% A/B among known grades, under 10%
semantic reissues, and complete deterministic critical checks. Require no new
critical regression and no loss on paired deterministic cases before claiming
`noRegression`; publish uncertainty intervals and any excluded runs.

The TE-57 controlled probe ran four curated cases twice at medium, requesting
GPT-5.6 Sol, GPT-6 Sol, GPT-5.6 Luna and GPT-6 Luna (32 attempts total).
Requested Sol models and GPT-5.6 Luna each passed 6/8; GPT-6 Luna passed 5/8,
including one boundary output-contract failure that passed on repeat. All four
failed the deliberately underspecified case on both passes. These are fixture
outcomes, not completed-card rates. Only the second pass retained final responses
and transport metadata; none of its 16 records exposed actual returned model
identity. Consequently the comparison is **inconclusive**, and cannot establish
model-specific noRegression. The delivery retains raw results, setup hashes,
response metadata and logs separately from catalogue quality claims.

Both migrations remain proposal-only: unknown returned model identity, small
medium-only coverage and the Luna contract failure require investigation;
`ultra` → `xhigh` remains an incompatible silent downgrade regardless of quality.
Re-run with verified model identity, adequate repetitions and xhigh coverage,
then satisfy the five migration facts and runtime checks before promotion.

Review the Terra tier with a paired Terra/medium versus GPT-6 Sol/medium slice;
remove it only with an explicit score-band and reissue-rule revision. Qualify
Astra separately after access reliability is established and its fivefold Sol
price earns a measured benefit. Revisit Opus 5.5 equivalence using identical
cases and current CLI identity checks before promoting its migration.

Restricted GPT-6 Rosalind, GPT-5.6 Cyber, Rosalind Research/Discovery and Claude Mythos 5/5.1 are priced for approved API access but have `restricted` routing status and no recommendation paths. Gemini 4 Carbon has a public paid API tariff and restricted fleet routing. See the [December catalogue refresh](../../model-catalogue-refresh-2026-12-13.md).

## Catalogue correction, 2026-11-17 (TE-82)

`gpt-6.1-terra` has a balanced coding capability label: Terminal-Bench 4.1 measures 53.33%, between Luna (15.15%) and 6.1 Sol (60.91%). These are native-agent results, not a local correctness cohort. Default routes, priors and fallbacks remain unchanged. New Fable/Mythos 5.2, GPT-6.2 Sol/Astra, GPT-6 Cyber and Hydrogen inventory stays restricted pending fleet compatibility. Carbon remains restricted by this card despite a newly published vendor GA claim. See [dated refresh](../../model-catalogue-refresh-2026-11-17.md).

[Codex models](https://learn.chatgpt.com/docs/models), retrieved 2026-11-17, documents Terra minimum 0.159.0. The resolver retains the proven fleet floor 0.166.0; operator hosts have run that version since November 17. [Codex changelog](https://developers.openai.com/codex/changelog) lists 0.168.0/0.169.0 on November 13. These are vendor versus fleet versions, not contradictory minimum claims.

## Claude Code task defaults, 2026-12-21 (TE-124)

**Decision.** On 21 December 2026 the owner decided that Claude Opus 5.6 and
Claude Sonnet 5.6 replace Opus 5.5 and Sonnet 5.5 as defaults. Every task
default in `cliTaskDefaults` (`cliId` `claude-code`) and every effort-dial rung
that named Opus 5.5 or Sonnet 5.5 now names Opus 5.6 or Sonnet 5.6 at the same
effort level and slider band. Haiku 5.5 rungs, the Sonnet 5/high provider
fallback and the Codex defaults are unchanged.

| Task type | Claude Code default | Effort-dial class | Evidence |
|---|---|---|---|
| `feature` | `claude-opus-5-6` / `medium` | `feature-logic` | V, provisional |
| `bug` | `claude-opus-5-6` / `medium` | `feature-logic` | V, provisional; an unclear bug is hard |
| `chore` | `claude-opus-5-6` / `low` | `mechanical` | V, provisional |
| `large` and every hard card | `claude-opus-5-6` / `high` | `hard` | V, provisional |

**Evidence.** No local measurement of the 5.6 models exists yet. The defaults
rest on the owner decision and on vendor statements (class V): Anthropic's
pricing page names Opus 5.6 the model to start with, and Claude Code 2.1.354
makes Opus 5.6 and Sonnet 5.6 its default Opus and Sonnet on most plans
and providers. The effort levels
come from the Opus 5.5 fleet cohort in the next section. That cohort stays
recorded under Opus 5.5 and is not copied to 5.6. The effort dial reuses the
5.5 cost anchors with a reprice factor to the equal 5.6 list prices and
lowers the confidence of each moved rung by one step. Benchmark rows for 5.6
follow in TE-125.

**What stays on 5.5.** The trial candidate `claude-sonnet-5-5-medium-trial`
and the effort-dial candidates keep Sonnet 5.5 and Opus 5.5, because their
evidence was measured on those models. Opus 5.5 and Sonnet 5.5 stay
selectable for explicit pins. The migration catalogue proposes 5.5 → 5.6 but
does not migrate pins automatically.

## Claude Code task defaults, 2026-12-08 (TE-89)

Superseded for the model by the 2026-12-21 decision above; the effort levels
per task type are unchanged.


**Decision.** Cards that run on Claude Code use Opus 5.5. Feature and bug cards
run Opus 5.5 `medium`, chores run Opus 5.5 `low`, and large and hard cards run
Opus 5.5 `high`. The policy JSON records this in `cliTaskDefaults`
(`cliId` `claude-code`). Each entry names the effort-dial class whose pick at
the dial's default position (50) it must equal. The effort-dial loader throws
when the routing policy and `effort-dial.json` disagree, so the two catalogues
can no longer give different answers. Sonnet 5.5 `medium` is a trial candidate
only, for the measurement below.

| Task type | Claude Code default | Effort-dial class | Evidence |
|---|---|---|---|
| `feature` | `claude-opus-5-5` / `medium` | `feature-logic` | F: 51 cards, 50/51 first review passed, 4.57 USD, 11.9 M tokens |
| `bug` | `claude-opus-5-5` / `medium` | `feature-logic` | F: as feature. An unclear bug is hard. |
| `chore` | `claude-opus-5-5` / `low` | `mechanical` | F: 16 cards, 16/16 first review passed, 1.58 USD, 3.0 M tokens |
| `large` and every hard card | `claude-opus-5-5` / `high` | `hard` | F: 77 cards, 69/76 first review passed, 9.65 USD, 25.5 M tokens |

### What was observed

- On 8 December 2026, Agent Studio served policy version 2026-12-01 at
  `GET /api/cli/model-routing/recommendation?cliType=claude`. It returned:
  - feature: `claude-sonnet-5-5` / `medium` (tier `sol-medium`);
  - bug: `claude-sonnet-5-5` / `medium` (floor `terra-medium`);
  - chore: `claude-haiku-5-5` / `low`;
  - large cards: `claude-opus-5-5` / `high` (tier `sol-high`).
  That mapping is not in this repository's policy. Until now the policy had no
  Claude defaults per task type, only the Sonnet 5/high provider fallback.
- The effort dial (TE-83) uses an Agent Studio fleet cohort. The window is the
  28 days to 17 November 2026. The population is coding cards on which one
  model and level carried at least 95% of list-price cost. Figures are medians
  per accepted card:
  - Opus 5.5 low: 16 cards, 16/16 first review passed, 1.58 USD, 3.0 M tokens.
  - Opus 5.5 medium: 51 cards, 50/51 first review passed, 4.57 USD, 11.9 M tokens.
  - Opus 5.5 high: 77 cards, 69/76 first review passed, 9.65 USD, 25.5 M tokens.
  Levels were not assigned at random: harder cards tended to get higher levels.
  The cohort has no Sonnet 5.5 row.
- Terminal-Bench 4.1 (class M, at `max`) costs 22.22 USD per trial for
  Sonnet 5.5 against 14.30 for Opus 5.5, with about twice the output tokens.
  Sonnet's token volume therefore cancels its 50% token discount on coding work.
- WebDev Arena (class M, 23 November snapshot in the creative catalogue) has
  Sonnet 5.5 `high` at 1715 and Opus 5.5 `max` at 1820. The card quoted 1716
  and 1816; the catalogue values are used here.
- Anthropic list prices per million tokens, as input / output / cache read:
  - Opus 5.5: 4 / 20 / 0.20.
  - Sonnet 5.5: 2 / 10 / 0.10.
  The Claude subscription has one weekly limit across models, and no vendor
  publishes a per-model weight (see the [subscription catalogue](subscription-catalogue.md)).
  The token price advantage therefore says nothing measured about
  subscription usage.

### Why Opus everywhere, and where Sonnet remains

Opus 5.5 is the only Claude model with a fleet cohort (class F) on coding
cards. At medium it is the best measured value in the fleet. The only evidence
for Sonnet 5.5 on coding is third-party (class M), and it points the other
way. The 2026-12-01 Haiku 5.5 chore answer is also withdrawn: light-tier
models collapse on hard reasoning at low and medium effort (ARC-AGI-2), and
Opus 5.5 low has 16 of 16 first reviews passed at 1.58 USD. Haiku 5.5 remains
an operator pin for pure docs, configuration and classification, as in the
2026-10-21 revision.

Sonnet remains in three places, each with its evidence class:

1. **The trial candidate `claude-sonnet-5-5-medium-trial`** (feature and bug;
   class M, provisional). It is never selected automatically. The dial lists
   it as a `feature-logic` candidate, and the loader requires both catalogues
   to list it.
2. **The provider fallback `claude-sonnet-5-high`** for Terra/medium and
   Sol/medium. This is unchanged and observational: a small favourable
   historical cohort of four feature cards. It is a Codex-quota fallback, not
   the default for cards that already run on Claude Code, and Codex routes are
   outside this decision.
3. **The effort dial's creative class** (Sonnet 5.5 `high`, class M: AA-3D and
   Arena 3D). Creative cards are judged on design and playability, not on
   coding benchmarks. They are not one of the four task types above.

### How a card is marked hard

A card is hard when at least one of these holds:

- Its core-task score falls in the `sol-xhigh` band (70-100).
- Its intake or the operator tags it with one of these hard-card triggers:
  - `p0`, `fencing`, `leaseOwnership`, `staleWriteRejection`, `distributedAuthority`;
  - `securityBoundary`, `security`, `credibleDataLoss`;
  - `concurrency`, `subtleConcurrentStateMachine`;
  - `broadArchitecturalReconstruction`, `unclearBug`.

These are the correctness-critical hard-floor triggers, plus the unclear-bug
floor and the concurrency, security and architecture tags of the route
vocabulary. The loader accepts only tags from that vocabulary.

A hard card runs the `large` default, Opus 5.5 `high`, whatever its task type.
This matches the dial: the `hard` class has an unconditional Opus 5.5 high
floor, and `feature-logic` has the same floor for `correctness-critical`.
Hosts call this method:

```csharp
ModelRoutingKnowledgeBase.Default.CliTaskDefaultFor("claude-code", taskType, triggers, coreScore)
```

It returns the entry, or null for an unknown CLI or task type; the score
ladder then applies. This default is for cards that already run on Claude
Code. It does not make Opus 5.5 high equivalent to Sol/xhigh for a provider
fallback. Escalation to `xhigh` stays targeted (dial position 60 or higher in
the hard class).

### Measurement plan: Sonnet 5.5 medium against Opus 5.5 medium

The operator routes the trial cards; this policy only defines the trial.

- **Arms.** Arm S is `claude-sonnet-5-5` / `medium`, pinned explicitly on the
  card. Arm O is the default, `claude-opus-5-5` / `medium`. The target is
  10 accepted cards per arm. Stop starting new cards in an arm after 14.
- **Comparable cards.** A card is eligible only if all of these hold:
  - It runs on Claude Code.
  - Its task type is `feature` or `bug`.
  - It is not hard by the rule above.
  - Its acceptance criterion is behaviour, not visual quality or creative
    judgement.
  - Its intake core score is 21-69.
  - Its repository has at least one card in each arm.

  Assign eligible cards alternately, S then O, in intake order within each
  project. Assign before anyone reads the card for difficulty, and do not
  re-pick afterwards. Only cards on which the arm's model and level carry at
  least 95% of list-price cost count, the same purity rule as the fleet
  cohort. Report every other card, but do not count it.
- **Exclusions.** These cards are reported but not counted: environmental
  failure, stale base, broken test host, cancellation, quota truncation,
  missing delivery path. This is the `doNotPromoteOn` list of the reissue
  rule. An operator re-pin during the run is also excluded.
- **Measures per card.** They come from the Agent Studio token ledger
  (`/api/projects/{p}/token-usage/...`), summed over every attempt, retry and
  follow-up round of the card:
  - tokens per accepted card: input, cache read, cache write and output
    separately, and in total;
  - list USD per accepted card, from the catalogue prices above.

  The review settlements give these:
  - first-review pass rate: accepted at first review over cards that reached
    a first review;
  - follow-up rounds: rework rounds after the first review until acceptance;
  - accepted share.

  Record each arm as a class F cohort, with window, case counts and medians,
  and no card keys.
- **Threshold for switching.** Make Sonnet 5.5 medium the feature and bug
  default only if all of these hold:
  - Each arm has at least 10 accepted cards.
  - Sonnet's first-review pass rate is no more than one card in ten below
    Opus's.
  - Sonnet averages no more than 0.2 extra follow-up rounds per card.
  - Sonnet has no correctness-critical defect found after acceptance.
  - Sonnet's median list USD per accepted card is at most 80% of Opus's.

  If a measured Claude quota weight exists by then (the dial's
  `measuredQuotaWeight` slot), compare quota percentage points per accepted
  card instead of list USD. A switch changes `cliTaskDefaults` and the dial's
  `feature-logic` ladder in the same change; the loader rejects either one
  alone.
- **Stop or extend.**
  - Stop the S arm early when 3 of its first 5 counted cards fail first review,
    or when one correctness-critical defect appears.
  - If quality is level but the cost saving is under 20%, keep Opus and extend
    both arms to 20 accepted cards before deciding. Twenty is the
    empirical-confidence pilot size used elsewhere in this policy.
  - Ten cards per arm is a pilot, not statistical proof. Publish the counts
    and excluded cards with the result.

Codex routes, score bands, hard floors, reissue rules and provider fallbacks
are unchanged.
