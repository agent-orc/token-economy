---
tags: [token-economy, execution-and-runner, decision, evidence]
taggingStatus: tagged
---

# Model catalogue refresh, 21 December 2026 (TE-124)

Anthropic released Claude Opus 5.6 and Claude Sonnet 5.6 on 21 December 2026. The owner decided the same day that they replace Opus 5.5 and Sonnet 5.5 as defaults. This refresh adds both models to the price catalogue, the release dates, the migrations and `KnownModels`. It also moves the Claude defaults of the routing policy and the effort dial to 5.6 at unchanged effort levels. No local measurement of the 5.6 models exists yet, so every default that names them is provisional and rests on the owner decision. Benchmark rows follow in TE-125.

Every source below was retrieved on **2026-12-21**. [V] marks a vendor statement and [F] a fleet observation. Prices are in USD per million tokens.

## Tariffs [V]

| | Claude Opus 5.6 | Claude Sonnet 5.6 |
| --- | --- | --- |
| Model id | `claude-opus-5-6` | `claude-sonnet-5-6` |
| Released | 2026-12-21 | 2026-12-21 |
| Input / cache read / output | 4 / 0.20 / 20 | 2 / 0.10 / 10 |
| Cache write, 5 minutes / 1 hour | 5 / 8 | 2.50 / 4 |
| Batch input / output | 2 / 10 | 1 / 5 |
| Fast mode input / output | 8 / 40, on Claude Models on Google Cloud only | not listed |
| Context / maximum output | 1M / 128K | 1M / 128K |
| Effort levels, provider default | low, medium, high, xhigh, max; medium | low, medium, high, xhigh, max; medium |

Every price equals the 5.5 predecessor. Cache reads on both models use the 0.05x multiplier that the pricing page gives the 5.6 and 5.5 Opus and Sonnet models. The catalogue stores the standard global Claude API rates. It records the batch and one-hour-write rates in the price note, and the fast-mode rate as well because Opus 5.6 fast mode is not offered on the Claude API.

Sources: [pricing](https://platform.claude.com/docs/en/about-claude/pricing), [Opus 5.6 overview](https://platform.claude.com/docs/en/models/opus-5-6/overview), [Sonnet 5.6 overview](https://platform.claude.com/docs/en/models/sonnet-5-6/overview), [effort](https://platform.claude.com/docs/en/build-with-claude/effort), [release notes, December 21](https://platform.claude.com/docs/en/release-notes/overview), [launch post](https://www.anthropic.com/news/claude-opus-5-6).

## Claude Code [V/F]

The [Claude Code changelog](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md) entry 2.1.354 adds both models and makes them the default Opus and Sonnet on most plans and providers. On agent-runner-01, with the runner login, Claude Code 2.1.354 answered with `--model claude-opus-5-6` and with `--model claude-sonnet-5-6`, and `modelUsage` named the requested model. Claude Code 2.1.327 printed `unrecognized_model` for both. The routing policy records 2.1.354 as `minimumCliVersion` for both models.

## Compatibility warnings [V]

- Code written for Opus 5.5 or Sonnet 5.5 can break, for example if it edits a conversation's system prompt, tools or earlier messages. Thinking summaries now arrive after the reasoning ends.
- Sonnet 5.6 always thinks and defaults to `medium`. The release notes tell users who relied on Sonnet 5.5's `high` default to set a level explicitly.
- Anthropic's model overviews now label Opus 5.5 and Sonnet 5.5 *Legacy*. They stay active and priced. The catalogue keeps them `current` until the 5.6 benchmark rows of TE-125 exist, so the Cost Frontier does not lose its Opus and Sonnet rows in the meantime.

## What changed in the catalogues

- **Prices:** two listings, dated snapshot `2026-12-21`. Earlier price periods are unchanged.
- **Migrations:** Opus 5.5 → Opus 5.6 and Sonnet 5.5 → Sonnet 5.6, with evidence kind `none` and `safeAuto: false`. The older Opus and Sonnet proposals point to the 5.6 targets. Haiku 4.5 still targets Haiku 5.5. See [model migrations](model-migrations.md).
- **Routing policy (version 2026-12-21):** the Claude Code defaults for feature, bug, chore and large cards name Opus 5.6 at the earlier effort levels. They carry evidence class V with status `provisional`. The Opus 5.5 fleet cohort [F] stays recorded under Opus 5.5. See the [authority section](system/domains/model-routing-policy.md#claude-code-task-defaults-2026-12-21-te-124).
- **Effort dial:** every rung on Opus 5.5 or Sonnet 5.5 now runs Opus 5.6 or Sonnet 5.6 at the same effort and band. The rungs keep the 5.5 cost anchors and add a reprice factor to the 5.6 list prices, which is 1 while prices are equal. Each moved rung drops one confidence step. Candidates stay on 5.5 because their evidence is for 5.5. See the [effort dial](effort-dial.md).
