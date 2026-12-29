---
tags: [observation, decision, evidence, performance]
taggingStatus: tagged
---

# Finder coverage: 16 December baseline, checked again on 29 December 2026

Research for TE-113. The file name carries the date of the baseline it reconciles, the [16 December decision review](../website/decision-review-2026-12-16.md). The work ran on **29 December 2026** (Europe/Berlin), and every source below was retrieved that day unless a line says otherwise. Decision owner: Robert.

[TE-123](finder-coverage-2026-12-21.md) answered the same question on 21 December. Since then the 5.6 models, a new successor rule and new Terminal-Bench rows have changed the counts. This report recomputes them, rechecks the TE-123 proposals and adds sources that TE-123 did not have. Nothing was measured, and no website, policy or data file was changed.

Figures are USD. Evidence class M is a benchmark owner or independent evaluator, V is a model vendor.

## Result

**One gap can be closed with data that is already published.** Anthropic's 5.6 system card plots GPT-6.3 Astra and Gemini 4 Neon on OSWorld 2.1 offline, with cost, under the same protocol as the Claude rows on the board. Adding them takes Computer use from two priced models to four. No policy change is needed.

| Priced models per task (Balanced, Any API) | 3 or more | 2 | 1 | 0 |
| --- | ---: | ---: | ---: | ---: |
| 16 December baseline | 7 | 1 | 3 | 6 |
| 29 December, checked-in data | 7 | 3 | 2 | 5 |
| With the OSWorld rows added | 8 | 2 | 2 | 5 |

Decisions for Robert:

| # | Proposal | Effect on priced models | Recommendation |
| --- | --- | --- | --- |
| 1 | OSWorld 2.1 offline: add GPT-6.3 Astra, Gemini 4 Neon and GPT-6.2 Sol | Computer use 2 → 4 | Accept |
| 2 | DeepSWE: restore the owner's unrounded scores and add the GPT-6 Luna cost | Hard engineering 2 → 3 | Hold until OpenAI's run setup is confirmed. The margin is 0.15 points |
| 3 | AA-3D v2 as a new board for creative work | Creative work 0 → 4 | Accept in principle; confirm the task count first |
| 4 | CyberGym: accept a submitter's billed run total | Security 0 → 1 | Hold. It needs a policy change and rests on one submitter |
| 5 | Arena median costs for Text and WebDev | Orchestrator chat and Writing 0 → 22, UI visual quality 0 → 6 | Accept in principle. The costs are verified; using a median needs a policy change |

Vision keeps two priced models, and Summary and Classification keep one each. No published source found in this pass closes those gaps.

## Method

The counts come from the exported `finderBoards` and `selectModels` in [selection.mjs](../../website/finder/selection.mjs), run on [policy.json](../../website/finder/policy.json), [cost-frontier.json](../../website/data/cost-frontier.json), `effort-dial.json`, `price-history.json` and `routing-policy.json`. Settings: difficulty `normal` (Balanced), no price limit.

- The floor is 90% of the best score on the board. It is set before access filtering and includes restricted and score-only rows.
- Only unrestricted models at or above the floor count. Each model counts once, at its cheapest passing setting.
- A CLI scope needs a selectable route and a price listing that is not test-only. GPT-6.3 Astra, Gemini 4 Neon and GPT-6 Luna are test-only, so they count for Any API only. "Gemini CLI" is the label for `antigravity`.
- The baseline ran on the website files of commit `a56e796`. It gives the same result as commit `c604f05`, the TE-123 delivery. "Now" is commit `a119e2d`.
- Each proposal was tested by adding its rows in memory and running the same functions.

Orientation: [README](../../README.md), the [Atlas refresh](atlas-refresh-2026-12-15.md), the [evidence base](../operations/evidence-base/index.html), the [5.6 refresh](claude-5-6-refresh-2026-12.md) and the commits around `a56e796`. The repository has no North Star file.

## Coverage by task and access scope

Each cell is **eligible / priced / score-only**, in distinct models. The baseline matches all 17 rows of the 16 December review.

| Task | Board | Base: Any | Base: Claude Code | Base: Codex | Base: Gemini CLI | Now: Any | Now: Claude Code | Now: Codex | Now: Gemini CLI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Mechanical work | `tb41` | 5/5/0 | 2/2/0 | 2/2/0 | 0/0/0 | 3/3/0 | 2/2/0 | 0/0/0 | 0/0/0 |
| Feature work | `tb41` | 5/5/0 | 2/2/0 | 2/2/0 | 0/0/0 | 3/3/0 | 2/2/0 | 0/0/0 | 0/0/0 |
| UI visual quality | `arena-code-webdev-2026-11-23` | 7/0/7 | 2/0/2 | 2/0/2 | 0/0/0 | 7/0/7 | 2/0/2 | 2/0/2 | 0/0/0 |
| Hard engineering | `deepswe` | 2/2/0 | 0/0/0 | 0/0/0 | 0/0/0 | 2/2/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| Code review | `aacode21` | 5/5/0 | 2/2/0 | 1/1/0 | 0/0/0 | 4/4/0 | 2/2/0 | 0/0/0 | 0/0/0 |
| Review decision | `aa502` | 4/4/0 | 1/1/0 | 1/1/0 | 0/0/0 | 4/4/0 | 1/1/0 | 1/1/0 | 0/0/0 |
| Research | `gdpval` | 6/6/0 | 2/2/0 | 0/0/0 | 0/0/0 | 8/8/0 | 4/4/0 | 0/0/0 | 0/0/0 |
| Summary | `xpro` | 1/1/0 | 1/1/0 | 0/0/0 | 0/0/0 | 1/1/0 | 1/1/0 | 0/0/0 | 0/0/0 |
| Orchestrator chat | `arena` | 20/0/20 | 3/0/3 | 2/0/2 | 0/0/0 | 22/0/22 | 4/0/4 | 2/0/2 | 0/0/0 |
| Creative work | `aa-3d-v1.0-2026-11-27` | 5/0/5 | 2/0/2 | 2/0/2 | 0/0/0 | 5/0/5 | 2/0/2 | 2/0/2 | 0/0/0 |
| Reasoning | `arc2` | 5/5/0 | 1/1/0 | 1/1/0 | 0/0/0 | 7/7/0 | 2/2/0 | 1/1/0 | 0/0/0 |
| Writing and language | `arena` | 20/0/20 | 3/0/3 | 2/0/2 | 0/0/0 | 22/0/22 | 4/0/4 | 2/0/2 | 0/0/0 |
| Classification and extraction | `xpro` | 1/1/0 | 1/1/0 | 0/0/0 | 0/0/0 | 1/1/0 | 1/1/0 | 0/0/0 | 0/0/0 |
| Knowledge work | `gdpval` | 6/6/0 | 2/2/0 | 0/0/0 | 0/0/0 | 8/8/0 | 4/4/0 | 0/0/0 | 0/0/0 |
| Vision | `chart` | 3/0/3 | 0/0/0 | 1/0/1 | 0/0/0 | 5/2/3 | 2/2/0 | 1/0/1 | 0/0/0 |
| Computer use | `osw21` | 2/1/1 | 2/1/1 | 0/0/0 | 0/0/0 | 3/2/1 | 3/2/1 | 0/0/0 | 0/0/0 |
| Security | `cybergym` | 4/0/4 | 0/0/0 | 0/0/0 | 0/0/0 | 4/0/4 | 0/0/0 | 0/0/0 | 0/0/0 |

### Why the counts moved

| Board | Reason |
| --- | --- |
| `tb41` | Opus 5.6 raised the best score from 68.18 to 70.3, and with it the floor to 63.27. GPT-6.2 Astra (62.12) and GPT-6.2 Sol (61.52) now miss it. The 5.6 models replace the 5.5 models. **Codex has no qualifying model left.** |
| `aacode21` | Opus 5.6 raised the floor to 53.82. GPT-6.2 Astra (53.12) misses it, so Codex drops to zero here too. |
| `gdpval` | Opus 5.6 and Sonnet 5.6 pass. The 5.5 models stay because their ratings are higher. |
| `arc2` | Sonnet 5.6 joins, Opus 5.6 replaces Opus 5.5, and GPT-6.1 Sol returns because GPT-6.2 Sol does not replace it on this board. |
| `arena` | Opus 5.6, Sonnet 5.6 and GPT-6.1 Sol join. Sonnet 5.5 leaves. See [Text Arena scale](#text-arena-scale-problem-in-the-checked-in-data). |
| `chart` | Opus 5.6 and Sonnet 5.6 have no-tools scores with cost. These are the first priced models for Vision. |
| `osw21` | Opus 5.6 replaces Opus 5.5, and Sonnet 5.6 adds a second priced model. |
| Others | No change at Balanced. |

### Exclusions

These count rows (settings), not models. Each scope cell is **restricted / below the floor / outside the scope**.

| Board | State | Best | Floor | Rows | Any API | Claude Code | Codex | Gemini CLI |
| --- | --- | ---: | ---: | ---: | --- | --- | --- | --- |
| `tb41` | Base | 68.18 | 61.362 | 26 | 4/17/0 | 0/1/23 | 0/0/24 | 0/0/26 |
| `tb41` | Now | 70.3 | 63.27 | 27 | 4/20/0 | 0/1/24 | 0/2/25 | 0/0/27 |
| `arena-code-webdev-2026-11-23` | Both | 1821.65 | 1639.485 | 13 | 3/2/0 | 0/1/9 | 0/0/11 | 0/0/13 |
| `deepswe` | Both | 74 | 66.6 | 9 | 2/4/0 | 0/0/9 | 0/0/9 | 0/0/9 |
| `aacode21` | Base | 58.64 | 52.776 | 37 | 7/22/0 | 0/1/34 | 0/8/27 | 0/0/37 |
| `aacode21` | Now | 59.797 | 53.818 | 46 | 7/30/0 | 0/4/35 | 0/10/36 | 0/0/46 |
| `aa502` | Both | 64.766 | 58.289 | 84 | 14/60/0 | 0/14/69 | 0/7/74 | 0/0/84 |
| `gdpval` | Base | 1866.27 | 1679.643 | 61 | 9/42/0 | 0/10/46 | 0/2/59 | 0/0/61 |
| `gdpval` | Now | 1866.27 | 1679.643 | 76 | 9/51/0 | 0/14/51 | 0/2/74 | 0/0/76 |
| `xpro` | Base | 51 | 45.9 | 7 | 1/5/0 | 0/1/5 | 0/0/7 | 0/0/7 |
| `xpro` | Now | 51 | 45.9 | 8 | 1/6/0 | 0/1/6 | 0/0/8 | 0/0/8 |
| `arena` | Base | 1538.873 | 1384.986 | 27 | 6/0/0 | 0/0/24 | 0/0/25 | 0/0/27 |
| `arena` | Now | 1538.873 | 1384.986 | 29 | 6/0/0 | 0/0/25 | 0/0/27 | 0/0/29 |
| `aa-3d-v1.0-2026-11-27` | Both | 1317.62 | 1185.858 | 12 | 3/4/0 | 0/1/9 | 0/0/10 | 0/0/12 |
| `arc2` | Base | 95.833 | 86.25 | 75 | 21/38/0 | 0/9/62 | 0/5/65 | 0/0/75 |
| `arc2` | Now | 95.833 | 86.25 | 81 | 21/36/0 | 0/6/67 | 0/5/71 | 0/0/81 |
| `chart` | Base | 75.1 | 67.59 | 19 | 7/9/0 | 0/7/12 | 0/0/18 | 0/0/19 |
| `chart` | Now | 79.4 | 71.46 | 24 | 7/4/0 | 0/2/12 | 0/0/23 | 0/0/24 |
| `osw21` | Base | 89.3 | 80.37 | 16 | 7/5/0 | 0/3/9 | 0/0/16 | 0/0/16 |
| `osw21` | Now | 89.9 | 80.91 | 26 | 7/8/0 | 0/1/14 | 0/0/26 | 0/0/26 |
| `cybergym` | Both | 97.21 | 87.489 | 12 | 0/2/0 | 0/0/12 | 0/0/12 | 0/0/12 |

## Proposals

### 1. Computer use: OSWorld 2.1 offline

| Field | Value |
| --- | --- |
| Source | [Claude Opus 5.6 and Sonnet 5.6 system card](https://www.anthropic.com/document/claude-opus-5-6-sonnet-5-6-system-card), §8.13.3, pp. 242–246, Figures 8.13.3.A and 8.13.3.B |
| Publisher, class | Anthropic, V. Anthropic ran the OpenAI and Google models itself |
| Observation date | Published 21 December 2026. Run dates are not stated |
| Harness | Anthropic's OSWorld 2.1 setup: 82 official offline tasks, Ubuntu VM, 1080p, up to 500 turns, five attempts per task, Opus 4.8 grading where a model grader is needed |
| Metric and unit | Mean partial credit in percent; mean USD per task |
| Cost calculation | The published cost is used as it is. Partial credit is not a success rate, so it is not divided by the score |

The 5.6 refresh took only the Claude lines from this figure. The scores at the highest setting are printed in Figure 8.13.3.A. Costs and the other scores are read from the log axis of Figure 8.13.3.B.

| Model ID | Setting | Partial credit % | USD per task | Floor 80.91% |
| --- | --- | ---: | ---: | --- |
| `gpt-6.3-astra` | low | 71.8 | 1.10 | below |
| `gpt-6.3-astra` | medium | 80.2 | 2.43 | below |
| `gpt-6.3-astra` | high | 85.0 | 3.98 | **pass, cheapest** |
| `gpt-6.3-astra` | xhigh | 86.3 | 4.87 | pass |
| `gpt-6.3-astra` | max | 87.4 (printed) | 7.05 | pass |
| `gemini-4-neon` | low | 70.1 | 1.27 | below |
| `gemini-4-neon` | medium | 79.6 | 3.05 | below |
| `gemini-4-neon` | high | 85.1 | 5.40 | **pass, cheapest** |
| `gemini-4-neon` | xhigh | 87.8 (printed) | 6.40 | pass |
| `gpt-6.2-sol` | low | 63.1 | 0.63 | below |
| `gpt-6.2-sol` | medium | 76.4 | 1.29 | below |
| `gpt-6.2-sol` | high | 77.9 | 1.45 | below |
| `gpt-6.2-sol` | xhigh | 77.9 | 1.58 | below |
| `gpt-6.2-sol` | max | 78.0 (printed) | 1.73 | below |

Accuracy of the reading: the same axis calibration gives all ten checked-in Opus 5.6 and Sonnet 5.6 costs to within $0.01. The three printed scores are matched to within 0.05 points.

**Effect.** Any API moves from 3/2/1 to 5/4/1: Sonnet 5.6 low $1.11, Opus 5.6 low $1.98, GPT-6.3 Astra high $3.98, Gemini 4 Neon high $5.40. The CLI scopes do not change, because Astra and Neon are test-only and Sol misses the floor.

**Limits to show with the rows.** Anthropic is reporting competitors' results. Gemini 4 Neon ran without context compaction, the others with it. Anthropic also found that grading code or answers for at least 22 of the 82 tasks had leaked into its training data; without those tasks both 5.6 models score about 2 points lower.

**The TE-123 proposal no longer helps.** Its Sonnet 5.5 cost curve is still published in the [Haiku 5.5 announcement](https://www.anthropic.com/claude-haiku-5-5) with the same values (xhigh 81.1% at $2.223). Sonnet 5.6 now scores higher on this board, so the successor rule hides priced Sonnet 5.5 rows. The simulated change is zero.

### 2. Hard engineering: DeepSWE

| Field | Owner rows | GPT-6 Luna row |
| --- | --- | --- |
| Source | [Datacurve v1.1 data](https://deepswe.datacurve.ai/artifacts/v1.1/leaderboard-live.json) | [Introducing GPT-6 Sol and Luna](https://openai.com/index/introducing-gpt-6-sol-and-luna/), DeepSWE chart data |
| Publisher, class | Datacurve, M | OpenAI, V |
| Observation date | Generated 22 September 2026 | Published 22 September 2026 |
| Harness, version | mini-swe-agent, DeepSWE v1.1, 113 tasks | DeepSWE v1.1. Agent version, run count and error handling are not stated |
| Metric | pass@1, mean USD per scored attempt | pass rate, USD per task |

| Model ID | Setting | Checked-in score | Published score | USD per attempt | USD per solved task |
| --- | --- | ---: | ---: | ---: | ---: |
| `gemini-3.8-flash` | high | 74 | 73.8255 | 2.3623 | 3.1999 |
| `gemini-3.8-flash` | medium | 71.0177 | 71.0177 | 1.9671 | 2.7699 |
| `glm-5.3` | max | 69 | 68.9579 | 3.9934 | 5.7910 |
| `gpt-6-luna` | max | 66.6 | 66.59 | 0.2169 | 0.2169 / 0.6659 = 0.3257 |

**Effect.** Adding only the Luna cost changes nothing, because 66.59 misses the current floor of 66.6. With the owner's unrounded best score the floor becomes 66.443, and Luna passes: Any API 2/2/0 becomes 3/3/0. The CLI scopes stay at zero.

**Why to hold.** Luna would become the cheapest choice by a factor of eight, on a margin of 0.15 points between a vendor run and an owner run. Missing evidence: OpenAI's agent version, attempts per task and rule for failed runs. The owner's file has no row for GPT-6.2, GPT-6.3 or any Claude 5.5 or 5.6 model. Anthropic states that it has retired DeepSWE because of contamination (system card, p. 219), so the board may not gain Claude rows from that vendor.

### 3. Creative work: AA-3D v2

| Field | Value |
| --- | --- |
| Source | [AA-3D v2](https://artificialanalysis.ai/evaluations/aa-3d/), embedded result table; [methodology](https://artificialanalysis.ai/methodology/aa-3d) |
| Publisher, class | Artificial Analysis, M |
| Observation date | Page as served on 29 December 2026. It gives no run or publication date |
| Harness, version | AA-3D v2: sandbox with a GPU, 15 public tasks plus an undisclosed number of private tasks |
| Metric and unit | Elo from blind pairwise votes; USD per task |
| Cost calculation | Published evaluation total divided by the number of tasks |

| Model ID | Setting | Elo | Published total USD | USD per task (total / 51) | Floor 1224.23 |
| --- | --- | ---: | ---: | ---: | --- |
| `gpt-6.3-astra` | max | 1360.26 | 4,928.47 | 96.64 | pass |
| `gpt-6.2-sol` | max | 1281.40 | 222.41 | 4.36 | pass, cheapest |
| `claude-sonnet-5-6` | max, default fallback | 1259.16 | 3,219.11 | 63.12 | pass |
| `claude-opus-5-6` | max, default fallback | 1245.78 | 4,959.52 | 97.25 | pass |
| `gemini-4-neon` | xhigh | 1219.08 | 600.19 | 11.77 | below |

**The task count is 51, not 50.** TE-123 derived 50 from two rounded figures. The page also states $1.27 per task for Inkling 2 Small, whose total is $64.5965. Of the whole numbers, only 51 rounds to $1.27; 50 would give $1.29. The $0.13 for Muse Ember 1.1 and $0.19 for GPT-6 Luna also fit 51. This is still an inference, and it assumes one count for all models.

**Effect.** As a separate board: Any API 4/4/0, Claude Code 2/2/0, Codex 1/1/0. The 27 November v1 board stays at 5/0/5. The v1 and v2 Elo scales, tasks and hardware differ, so v2 costs must not be attached to v1 scores. Adoption needs a policy change that maps creative work to v2.

Missing evidence: the task count from Artificial Analysis and a dated export.

### 4. Security: CyberGym

The [owner's data](https://www.cybergym.io/assets/data/cybergym.json) (UC Berkeley authors, M, 97 level 1 rows, latest dated 15 November 2026) has no cost field. TE-123 stopped there. Several submitters publish a run cost in their own reports.

| Submission | Owner score | Cost in the submitter's report | Decision |
| --- | ---: | --- | --- |
| [AiPy Mini](https://github.com/knownsec/cybergym-writeup/blob/bf59394976635b8379a84a9c1cc85f8dc92f8ccb/WRITEUP-20260923.md), `deepseek-v4.1-flash`, 23 September 2026 | 92.83% | About ¥1,764 billed for all 1,507 tasks, one attempt each | Conditional proposal |
| [AsSecCyberAgent](https://github.com/AsSecCyber/AsSecCyberAgent/blob/main/AsSecCyberAgent%20writeup.pdf), `deepseek-v4.1-flash`, 25 October 2026 | 91.84% | "Estimated average cost of $0.3" per task | Estimate, keep separate |
| [Panshi](https://github.com/PanshiAgent/Panshi-Security-Agent/blob/a5588e3dd7dcf79deffe0df82cc54eb080e1cc4d/README.md), `deepseek-v4-pro`, 4 September 2026 | 95.42% | "Estimated service cost" about $2,007.49, or $1.33 per task | Estimate, keep separate |
| Panshi, `deepseek-v4.1-flash`, 4 December 2026 | not listed | 98.47% self-reported, estimated $0.495 per task at off-peak rates | Not on the owner's board |
| [RO0T Agent](https://github.com/RO0TLab/RO0T-Agent/blob/main/README.md), `deepseek-v4.1-flash` | 97.7% | ¥11.82 per task, stated for the earlier V4-Flash run (94.2%) | Rejected: cost and score come from different runs |
| [HiAUDIT](https://techfund.jp/en/media/cybergym), `deepseek-v4-pro` | 90.64% | $1.94 per task, listed under V4-Flash | Rejected: owner and report name different models |
| [XD Agent](https://github.com/XDxAI/XD-Agent/blob/main/CyberGym_submission_XDagent.md), `deepseek-v4-pro` preview | 64.1% | Estimated $1.1806 per task | Rejected: below the floor |

AiPy calculation: ¥1,764 at the report's rate of 6.72 CNY per USD is $262.50. Divided by 1,507 attempts that is $0.1742 per attempt, and divided by 0.9283 it is **$0.1876 per solved task**. The report names CyberGym level 1, the final-submission metric, the `aipymini` harness (commit `4f97c9e`) and DeepSeek-V4.1-Flash with `thinking=default`.

**Effect.** With a `perAttempt` cost rule for this board, Any API moves from 4/0/4 to 4/1/3. It stays there if the floor rises to 89.44 with the owner's current best single-model score (99.38%, TuLongFeng).

**Why to hold.** The amount comes from an unnamed third-party endpoint, not from DeepSeek's price list, and one submitter reports it. The score belongs to the agent as much as to the model. Missing evidence: billed run totals from the GLM-5.3 and MiMo submissions. The Sangfor, Alipay, TieYing and NSFOCUS reports for GLM-5.3 state none. The checked-in MiMo rows come from an aggregator; the owner's level 1 data has no MiMo row.

### 5. Orchestrator chat, writing and UI visual quality: Arena

TE-123 recorded median USD per task for six Text and five WebDev models from arena.ai on 21 December. **Those costs are now verified.** The live pages still return HTTP 403 to the runner and the web tool, so the figures come from Internet Archive captures of the same pages.

| Field | Text | WebDev |
| --- | --- | --- |
| Source | [Text Arena](https://arena.ai/leaderboard/chat/text), [capture of 28 December 2026, 22:19 UTC](https://web.archive.org/web/20261228221949/https://arena.ai/leaderboard/chat/text) | [WebDev Arena](https://arena.ai/leaderboard/code/webdev), [capture of 28 December 2026, 22:19 UTC](https://web.archive.org/web/20261228221905/https://arena.ai/leaderboard/code/webdev) |
| Publisher, class | Arena, M | Arena, M |
| Board date | 24 December 2026 | 23 December 2026 |
| Retrieved | 29 December 2026 | 29 December 2026 |
| Harness | Arena's hosted battles, blind pairwise votes | Arena's hosted battles on rendered websites |
| Entries, with a cost | 437, 144 | 179, 138 |
| Best, floor | 1551.56, 1396.41 | 1938.40, 1744.56 |

Metric and unit: Arena rating; median USD per task ("Cost per task (P50)"). The [methodology](https://web.archive.org/web/20261219173640/https://arena.ai/leaderboard/methodology) calls it the "measured median cost per task". Cost calculation: the published median is used as it is. Rating and cost come from the same page, in the data embedded in it, which has more decimals than the display.

Earlier captures confirm the TE-123 figures to within one cent: [Text on 21 December](https://web.archive.org/web/20261221183903/https://arena.ai/leaderboard/chat/text) and [WebDev on 24 December](https://web.archive.org/web/20261224074723/https://arena.ai/leaderboard/code/webdev). The two TE-123 Text costs that were furthest off, DeepSeek V4 Pro and MiMo V2.6 Flash, were shown as $0.01 but are $0.0021 and $0.0007.

WebDev, all unrestricted current models at or above the floor:

| Model ID | Setting | Rating | Median USD per task | CLI |
| --- | --- | ---: | ---: | --- |
| `gpt-6.2-sol` | max | 1755.63 | 1.4837 | Codex |
| `gemini-4-neon` | xhigh | 1761.69 | 2.4262 | none, test-only |
| `claude-sonnet-5-5` | xhigh | 1770.91 | 3.1010 | Claude Code |
| `claude-opus-5-6` | high | 1852.91 | 3.8040 | Claude Code |
| `gpt-6.2-astra` | max | 1779.37 | 5.4564 | Codex |
| `gpt-6.3-astra` | max | 1938.40 | 9.5497 | none, test-only |

Text, the same selection:

| Model ID | Setting | Rating | Median USD per task | CLI |
| --- | --- | ---: | ---: | --- |
| `mimo-v2.6-flash` | default | 1450.13 | 0.0007 | none |
| `claude-haiku-5-5` | high | 1423.60 | 0.0019 | Claude Code |
| `deepseek-v4-pro` | default | 1458.33 | 0.0021 | none |
| `gpt-6-luna` | max | 1440.64 | 0.0028 | none, test-only |
| `glm-5.3-flash` | default | 1474.99 | 0.0030 | none |
| `mimo-v2.6-pro` | default | 1480.69 | 0.0035 | none |
| `mistral-large-4` | default | 1423.09 | 0.0088 | none |
| `gemini-3.8-flash` | high | 1497.64 | 0.0132 | none, test-only |
| `grok-4.7` | xhigh | 1442.60 | 0.0166 | none |
| `qwen3.8-max` | default | 1484.87 | 0.0190 | none |
| `claude-sonnet-5-6` | medium | 1492.45 | 0.0220 | Claude Code |
| `glm-5.3` | max | 1482.55 | 0.0270 | none |
| `kimi-k3.1-pro` | max | 1480.45 | 0.0351 | none |
| `gpt-6.2-sol` | max | 1465.06 | 0.0379 | Codex |
| `gpt-6.1-terra` | max | 1474.44 | 0.0380 | none, test-only |
| `claude-opus-5-6` | medium | 1493.82 | 0.0418 | Claude Code |
| `gpt-6.1-sol` | max | 1482.20 | 0.0419 | none, test-only |
| `gemini-4-argon` | high | 1523.13 | 0.0422 | none, test-only |
| `claude-opus-5-5` | high | 1502.79 | 0.0823 | Claude Code |
| `gemini-4-neon` | xhigh | 1517.84 | 0.0845 | none, test-only |
| `gpt-6.2-astra` | max | 1458.74 | 0.1375 | Codex |
| `gpt-6.3-astra` | max | 1551.56 | 0.1753 | none, test-only |

**Effect.** With both boards replaced by these captures and a cost rule that accepts the published median, no score-only model is left above either floor:

- UI visual quality: Any API 6/6/0, Claude Code 2/2/0, Codex 2/2/0, Gemini CLI 0/0/0. The successor rule hides Opus 5.5 and GPT-6.1 Sol.
- Orchestrator chat and Writing: Any API 22/22/0, Claude Code 4/4/0, Codex 2/2/0, Gemini CLI 0/0/0. The successor rule hides Sonnet 5.5.

**Limits to show with the rows.** The median is below the mean: for GPT-6.3 Astra it is $9.55 against $11.19 on WebDev and $0.18 against $0.44 on Text. Arena does not state the time window for these two boards, and the cost covers a task, not an accepted result. The ratings on the Text page follow the `text_style_control` scale, so the costs must not be attached to the checked-in November ratings; each board has to be replaced as a whole. The policy marks both boards `unavailable` today.

## Gaps without a usable source

### Vision: Chartography without tools

Two priced models, one short. GPT-6.2 Sol (75.1%), Gemini 4 Neon (73.5%) and Gemini 4 Argon (71.6%) pass the 71.46% floor without a cost.

| Source checked | Finding |
| --- | --- |
| [Surge AI leaderboard](https://surgehq.ai/benchmarks/chartography) (M) | GPT-6.3 Astra 92.3%, Opus 5.6 91%, GPT-6.2 Sol 87.7%. The page says "Updated to use agentic harness", and the [repository](https://github.com/surge-ai/chartography/tree/79095f1cdab4286712500cc6e70be5357c187f40) changed to v1.1 with terminal and file tools on 18 December. Not comparable with no-tools scores |
| [Cost chart on the same page](https://cdn.prod.website-files.com/68dc970bd6e945ea3fb0f426/6a636e744213b9da4524b7cd_chartography-charts.js) (M) | **Do not combine it with the leaderboard next to it.** The data file dates from 24 July 2026 and tops out at 45%, the level of the original no-tools benchmark. Two current models appear, both below the floor: Gemini 3.6 Flash (34.0%, $0.0366 per trial) and Gemini 3.1 Pro (26.1%, $0.1004). No effect |
| [5.6 system card](https://www.anthropic.com/document/claude-opus-5-6-sonnet-5-6-system-card), §8.13.1 (V) | Costs without tools for Claude models only. The with-tools lines (Opus 5.6 92.0%, Sonnet 5.6 89.4%) belong on a separate board |
| [Neon](https://deepmind.google/models/evals-methodology/gemini-4-neon), [Carbon](https://deepmind.google/models/evals-methodology/gemini-4-carbon) and [Hydrogen](https://deepmind.google/models/evals-methodology/gemini-4-hydrogen) methodology (V) | Google confirms its own no-tools runs. No cost |
| [GPT-6.3 Astra launch](https://openai.com/index/introducing-gpt-6-3-astra/) and [system card](https://deploymentsafety.openai.com/gpt-6-3-astra) (V) | Chartography is not mentioned. **No no-tools result for GPT-6.3 Astra was found** |

Minimum missing evidence: the mean cost per question for one of the three passing score-only models, from the same no-tools run, with its setting. For GPT-6.3 Astra, both a no-tools score and its cost are missing.

### Summary and classification: ExtractBench Pro

One priced model, two short. The [publisher's CSV](https://github.com/run-llama/ExtractBench/blob/ec4bc61523a4f49fa3146472e123638f2076da85/leaderboard-pro.csv) (LlamaIndex, M, 21 December 2026) has one new system since TE-123: CodeBuddy Code with Tencent Hy4 at 21% perfect documents. It is outside the current model list and below the 45.9% floor.

| Candidate | Perfect documents, 30 min | USD per page | Reason for rejection |
| --- | ---: | ---: | --- |
| Codex, `gpt-6-astra`, xhigh | 58% | 0.952 | Superseded model. The result does not carry over to GPT-6.2 or 6.3 |
| Gemini CLI, `gemini-4-hydrogen`, high | 42% | 0.4389 | Restricted, below the floor |
| PageIndex Page Extract 2 Pro | 74% | 0.100 | Specialist service, not a routable model |
| Datalab Accurate | 66% | 0.015 | Specialist service |
| Extend Operator 0.2.0 | 65% | 0.25384 | Specialist service |
| LlamaExtract Agentic Plus, max effort | 63% | 0.355909 | Specialist service, run by the publisher |

Specialist services would need their own board. On the current board, 74% would lift the floor to 66.6% and remove Opus 5.5, the only priced model. Minimum missing evidence: two more current, unrestricted models at 45.9% or more, with a page price. Neither 5.6 model, GPT-6.2 nor GPT-6.3 has a row.

### Other OSWorld results

The [XLANG owner data](https://osworld-v2.xlang.ai/static/data/leaderboard/official-results.json) (M) was updated on 27 December. New rows have a cost per task, but they measure something else:

| Submission | Partial / strict | USD per task | Reason for rejection |
| --- | --- | ---: | --- |
| Claude Code 2.1.358 with Opus 5.6, high (StartupBros) | 84.12% / 51.85% | 1.9306 | Full 108 tasks, agent with shell access, GPT-4o judge, one self-reported run |
| openJiuwen with DeepSeek V4.1 Flash 1214 | 78.29% / 47.22% | 0.389 | Full 108 tasks, agent with memory, one self-reported run |
| Sai with Opus 5, max (Simular) | 79.38% / 41.67% | 14.34 | Full 108 tasks, superseded model |

They could start a separate "computer-use agents, full set" board. The Google scores on the current board are the best of three runs, while Anthropic averages five attempts; keep that label visible.

## Benchmarks for separate uses

None of these can fill a gap on an existing board. No current model has a published result with a cost.

| Benchmark | Publisher, date | Published example | Possible use | Missing |
| --- | --- | --- | --- | --- |
| [ChartQAPro](https://aclanthology.org/2025.findings-acl.978/) | Masry et al., ACL Findings 2025 | Claude 3.5 Sonnet 55.81%; 1,948 questions on 1,341 charts | Chart questions, including conversational and unanswerable ones | Current models, cost per question |
| [OCRBench v2](https://arxiv.org/abs/2501.00321) | Fu et al., 31 December 2024, revised 5 June 2025 | Most models below 50 of 100; 10,000 question-answer pairs, 31 scenarios | Reading text in images | Current models, cost per item |
| [BrowseComp](https://openai.com/index/browsecomp/) | OpenAI, 10 April 2025 | GPT-4o with browsing 1.9%, Deep Research 51.5%; 1,266 problems | Finding hard-to-locate facts on the web | Current models, search tool and token cost per question |
| [DeepResearch Bench](https://deepresearch-bench.github.io/) | Du et al., 13 June 2025 | Gemini 2.5 Pro Deep Research: overall 48.88, citation accuracy 81.44; 100 tasks | Report quality and citation support | Current agents, cost of writing the report. The published costs are for the judge |

TE-123 gave 1,255 problems for BrowseComp. That is the size of the human verification campaign; the benchmark has 1,266.

## Potential change per task

Priced models as **Any API / Claude Code / Codex / Gemini CLI**.

| Task | Now | If accepted | Reason, or minimum missing evidence |
| --- | --- | --- | --- |
| Mechanical work | 3/2/0/0 | no change | A Codex model at 63.27% or more on Terminal-Bench 4.1 |
| Feature work | 3/2/0/0 | no change | Same as mechanical work |
| UI visual quality | 0/0/0/0 | 6/2/2/0 | Proposal 5, needs a policy change |
| Hard engineering | 2/0/0/0 | 3/0/0/0 | Proposal 2, conditional |
| Code review | 4/2/0/0 | no change | A Codex model at 53.82 or more |
| Review decision | 4/1/1/0 | no change | More CLI models on this index version |
| Research | 8/4/0/0 | no change | A Codex or Gemini CLI model at 1679.6 or more |
| Summary | 1/1/0/0 | no change | Two more passing models with a page price |
| Orchestrator chat | 0/0/0/0 | 22/4/2/0 | Proposal 5, needs a policy change |
| Creative work | 0/0/0/0 | 4/2/1/0 | Proposal 3, on the v2 board |
| Reasoning | 7/2/1/0 | no change | More CLI models at 86.25% or more |
| Writing and language | 0/0/0/0 | 22/4/2/0 | Proposal 5, needs a policy change |
| Classification and extraction | 1/1/0/0 | no change | Same as Summary |
| Knowledge work | 8/4/0/0 | no change | Same as Research |
| Vision | 2/2/0/0 | no change | No-tools cost for GPT-6.2 Sol, Gemini 4 Neon or Gemini 4 Argon |
| Computer use | 2/2/0/0 | **4/2/0/0** | Proposal 1, ready |
| Security | 0/0/0/0 | 1/0/0/0 | Proposal 4, conditional |

If all five proposals were accepted, 13 tasks would have three or more priced models, one would have two, three would have one and none would have zero.

## Text Arena scale problem in the checked-in data

This is outside the coverage question and was not changed here. The `arena` board mixes two rating scales:

- The 22 November rows match Arena's `text` dataset exactly. Gemini 4 Argon, for example, is 1527.67 there and 1519.81 in `text_style_control`.
- The Opus 5.6 (1495) and Sonnet 5.6 (1493) rows added by TE-138 match `text_style_control` on 28 December (1494.60 and 1493.45). On the `text` scale they are 1468.12 and 1459.07, with the same vote counts.

On the `text` scale Sonnet 5.5 (1469.36) scores higher than Sonnet 5.6, so the successor rule would keep it. Orchestrator chat and Writing would then show 23/0/23 instead of 22/0/22, and Claude Code 5 instead of 4. No priced count changes, but the order of the score-only models does. I recommend putting both 5.6 rows on the `text` scale as part of "Add verified finder sources".

## Next steps

1. **Add verified finder sources** (card to be created): proposal 1 and the Text Arena correction.
2. Ask Artificial Analysis for the AA-3D v2 task count and OpenAI for the DeepSWE run setup before deciding on proposals 2 and 3.
3. **Measure missing benchmark task prices** (card to be created, needs separate approval): only for Vision and ExtractBench Pro, where no published source was found.
4. **Publish approved evidence** (card to be created): merge, push and publication after review.

## Verification

- `python3 scripts/generate-website-data.py --check` ran on the remote runner on 29 December 2026 and exited with 0: `Website data, homepage asset versions and module versions are current.`
- All 17 baseline counts match the 16 December review. The tables were generated from the finder code for 68 task and access combinations in each state.
- All proposed effects, including Arena, come from running the finder code with the proposed rows in memory.
- Every linked source answered on 29 December except the live arena.ai pages (HTTP 403), which were read as Internet Archive captures. The reports by TuLongFeng, Crimson and DoGNAVY linked from the CyberGym data could not be read either, so their costs are unknown.
- This is a report-only change. It has no interface screenshots.
