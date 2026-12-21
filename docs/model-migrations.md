# Model migration catalog

Version: 2026-12-21

The versioned machine source is
[`src/TokenEconomy/catalog/model-migrations.v1.json`](../src/TokenEconomy/catalog/model-migrations.v1.json),
validated by its adjacent JSON Schema. Agent Studio can consume that stable
repository path, or the raw URL for the same revision, without translating
model names or maintaining a separate task-class table.

The default strategy is `latestInFamily`. It applies to the attempt-local route
selected by the orchestrator; it does not rewrite the card's configured route.
A valid operator pin retains its original model and receives a proposal
when the catalogue contains one. For retired GPT-5 pins, the host surfaces
the routing refusal and waits for an explicit replacement. Policy 2026-12-16
removes migration targets in the prior GPT baseline and uses GPT-6.2 Sol
for new scored routes. The model change comes from the operator's policy
decision. The migration catalogue makes no automatic equivalence claim
for that transition.

[Authoritative routing policy](system/domains/model-routing-policy.md#december-13-decision-te-102)

## Safe automatic migration

`safeAuto: true` means that the catalog has established all of these facts:

1. `from` and `to` are members of the same declared family and `to` has a
   strictly greater generation order.
2. The target's cost class is the same or lower at `evidenceAsOfDate`. Cost
   classes are derived from the dated Token Economy price catalog; `unknown`
   can never pass this gate.
3. The target thinking ladder is a superset of the source ladder, or the
   source's configured/default thinking level maps compatibly to the target.
4. Repository benchmark or A/B evidence compares both models on identical
   cases and reports `noRegression`. `evidence.kind: "none"`, `inconclusive`,
   or an open material regression blocks automation.
5. The target is available to the selected CLI at launch time and a dated
   price resolves in the consumer's effective price catalog.

The fifth check is deliberately repeated at runtime. Agent Studio installations
whose older `CodingAgentRunner` price seed does not yet know Claude 5 or GPT-5.6
must treat the entry as proposal-only until their effective catalog resolves
the target price. The recorded cost classes do not authorize a silent zero or
bypass the runtime availability snapshot.

`safeAuto` is necessary but not sufficient for launch. The orchestrator first
applies the card's score and correctness floors, then resolves the migration,
then evaluates current CLI availability, quota, and price. Price or quota may
choose only among routes that already clear the floor.

## Proposal-only migration

A migration remains `safeAuto: false` when it is cross-family, moves to a
higher or unknown cost class, has an incompatible reasoning ladder, has no
comparable evidence, carries an open regression, or crosses into a new model
generation without qualification. A same-model retention rule also has
`safeAuto: false`.

Claude 4.x proposals now point to the current Opus 5.5, Sonnet 5.5 and Haiku 5.5 lineup. Earlier four-case no-regression comparisons against Opus 5 or Sonnet 5 do not transfer to the 5.5 targets, so all these rules are proposal-only until the current targets have direct paired evidence. Anthropic explicitly names Sonnet 5.5 as the Sonnet 4.5 snapshot replacement for its 2026-11-30 retirement.

Since 2026-12-21 the Claude Opus and Sonnet proposals point to Opus 5.6 and
Sonnet 5.6, released that day at the 5.5 prices, and two new rules propose
Opus 5.5 → Opus 5.6 and Sonnet 5.5 → Sonnet 5.6. Haiku 4.5 still targets
Haiku 5.5. Every one of these rules has `evidence.kind: "none"` and
`safeAuto: false`: no identical-case comparison exists for the 5.6 targets,
and the Opus 5.5 fleet cohort stays measured under Opus 5.5. The owner
decision of 2026-12-21 changes the routing-policy and effort-dial defaults
for new cards; it does not migrate existing pins. Anthropic warns that code
written for the 5.5 models can break if it edits the system prompt, tools or
earlier messages, and Sonnet 5.6 always thinks with a provider default of
`medium`. Claude Code 2.1.354 is the minimum version for both targets.

### Historical GPT migration evidence

The following comparisons concern the earlier GPT baseline. The current
catalogue applies the 13 December decision above.

GPT-5.6 Sol to GPT-6 Astra is intentionally proposal-only: it crosses a major
generation, changes the ladder, and has no comparable repository no-regression
benchmark. Astra is supported and has dated premium-class pricing; those facts
do not authorize automatic migration. External benchmark scores do not replace
the same-case local evidence required by this gate.

The September 25 policy changes **new-card defaults**, separately from automatic
migration of existing pins. The September 22 successors remain proposal-only:

- Claude Opus 5 → 5.5: $5 / $0.50 / $25 → $4 / $0.20 / $20 per MTok
  input/cache/output; premium-to-premium and ladder-compatible, but no identical
  repository no-regression benchmark. Always-on thinking/tool changes also
  need compatibility checks. Claude Code 2.1.281 is the minimum observed version.
- GPT-5.6 Sol → GPT-6 Sol: $4 / $0.40 / $20 → $2 / $0.20 / $10;
  premium-to-standard. The 2026-09-29 refresh (TE-59) found both ladders at
  `low` through `max` plus `ultra` in the Codex model catalogue, and runner
  probes completed GPT-6 Sol at `max` and `ultra`. The ladders are therefore
  compatible and source `ultra` pins need no downgrade. This corrects the
  2026-09-25 minimal-through-xhigh reading. A controlled medium pilot still
  does not certify xhigh, max or ultra pins.
- GPT-5.6 Luna → GPT-6 Luna: $0.20 / $0.02 / $1.20 → $0.10 / $0.01 / $0.50;
  economy-to-economy (same band, lower rates). Both ladders are `low` through
  `max`; the Codex catalogue advertises no `ultra` for either Luna, so the
  previous GPT-5.6 Luna `ultra` entry was removed (TE-59). Its operator-observed
  runner probe on September 25 supersedes the old unverified availability note.
  Controlled no-regression qualification remains missing.

These are the operator's September 25 CLI facts; API max benchmarks are separate
and cannot add CLI levels. Runtime availability and dated target prices must be
checked on every launch. Bare sol/luna aliases remain GPT-5.6 to preserve pins.
The [policy](system/domains/model-routing-policy.md) retains scores and floors
and defines an 80-card local completion cohort plus paired fixture comparisons.
The TE-57 delivery retains 32 medium hard-case attempts: requested Sol models
and GPT-5.6 Luna passed 6/8 each; requested GPT-6 Luna passed 5/8, with one
output-contract failure. All models failed the underspecified case twice.
None of the 16 retained transport records exposed actual returned model identity,
so this is inconclusive, not a model-specific noRegression finding. Re-run with
identity evidence, larger coverage and xhigh comparisons. No vendor claim
satisfies the noRegression gate.

## Task-class view

The catalogue publishes conditional `recommendedModelSet` entries for
chore, feature, bug, dossier, and mechanical work. Consumers use the
canonical score bands and floors to select GPT-6.2 Sol at low, medium, high,
or xhigh effort. The `quotaAwareAlternative` names Claude Sonnet 5 high for
the declared middle bands. The xhigh correctness floor requires Sol.

The richer task-class catalogue keeps `gpt6Candidates` as a compatibility
field for the current GPT prior. Its `legacyFallbacks` sets are empty.
Library `historicalBaseline` records retain the original measured runs.
The website publishes the current policy and dated rates for its candidates.

## Evidence contract

Evidence references are repository-relative and point to append-only raw
benchmark results. A referenced result must contain both `from` and `to` on the
same fixture/case set. The evidence object records the conclusion used by the
migration gate; consumers should retain the reference in their decision log.
An entry without comparable evidence uses either the legacy exact sentinel
`"none"` or a structured `evidence` object whose `kind` is `"none"` and whose
`reason` states the missing comparison. Neither form can set `safeAuto` to
true.

The current safe entries use the controlled document-to-text corpus. That
evidence proves no regression on those cases, not universal superiority. The
canonical routing score, task-class qualification, trust restrictions, and
hard floors still govern the concrete attempt.
