---
tags: [observation, decision, evidence, performance]
taggingStatus: tagged
---

# Finder coverage and published task-cost evidence, 21 December 2026

Research for TE-123 (Europe/Berlin, 21 December 2026), replacing TE-113. Decision owner: Robert. All external evidence below was retrieved on 21 December 2026. Publication dates or dated public snapshots stand in for observation dates where actual run dates are unpublished. Figures are USD. Evidence class M denotes a benchmark publisher, V a model provider. This report proposes evidence for review.

## Decision summary

The 15 December snapshot still reproduces all 17 counts in the [16 December decision review](../website/decision-review-2026-12-16.md). Seven tasks have at least three priced choices, one has two, three have one and six have zero. The strongest immediate addition is Sonnet 5.5 on OSWorld 2.1 offline (two priced models after admission). DeepSWE has a promising precision correction and cost observation for Luna. Arena now publishes median costs for both Text and WebDev, offering a route to three more priced top threes if the cost metric and dated snapshot are approved. AA-3D has published cost evidence on other snapshots. The new specialist extraction results are valuable for a separate product comparison. Vision and Security still lack qualifying comparable costs. No benchmark was executed.

## Sources and baseline reproduction

The repository [README](../../README.md), [evidence base](../operations/evidence-base/index.html) and [Atlas refresh](atlas-refresh-2026-12-15.md) establish the goal of the least expensive evidence-qualified set, with task-specific correctness and availability. No North Star file was found in the worktree. Commits `14f97f3`, `1667506`, `15170ca`, `92f8dd7` and `a56e796` establish the finder, review, terminology and presentation changes. The card starts at `cfa3209`. The data and selection rules relevant to the baseline are the same as at `a56e796`.

Used the actual `finderBoards` and `selectModels` exports from [selection.mjs](../../website/finder/selection.mjs) with [policy.json](../../website/finder/policy.json), [cost-frontier.json](../../website/data/cost-frontier.json), [effort-dial.json](../../website/data/effort-dial.json), [price-history.json](../../website/data/price-history.json) and [routing-policy.json](../../website/data/routing-policy.json), matching the finder entry point. Balanced is policy difficulty `normal`; budget is `null`. Best is the maximum across current finite scores including restricted and score-only rows, before any access filtering. Threshold is 0.9 × best. Only unrestricted passing models qualify. Any API includes test-only models where unrestricted. CLI filters require a selectable routing entry and a non-test-only price listing; a historical benchmark harness name does not grant CLI access. Gemini CLI is the UI label for `antigravity`. For duplicate settings use the cheapest passing setting, with score and evidence ID as tie-breakers. Count the entire `priced` and `unpriced` sets before the three-slot display limit.

Each cell below is **eligible / priced / additional score-only**, distinct models. Best and threshold are shown rounded for reading; selection uses the stored numbers. Board IDs identify exact versions in policy. All CLI scopes use the same threshold.

| Task | Board | Best | Floor | Any API | Claude Code | Codex | Gemini CLI |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Mechanical work | Terminal-Bench 4.1, native agents (`tb41`) | 68.18 | 61.362 | 5/5/0 | 2/2/0 | 2/2/0 | 0/0/0 |
| Feature work | Terminal-Bench 4.1, native agents (`tb41`) | 68.18 | 61.362 | 5/5/0 | 2/2/0 | 2/2/0 | 0/0/0 |
| UI visual quality | Arena Code Arena: WebDev (WebDev Arena) (`arena-code-webdev-2026-11-23`) | 1821.65 | 1639.485 | 7/0/7 | 2/0/2 | 2/0/2 | 0/0/0 |
| Hard engineering | DeepSWE (`deepswe`) | 74 | 66.6 | 2/2/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| Code review | AA Coding Agent Index v2.1 (`aacode21`) | 58.639559 | 52.775603 | 5/5/0 | 2/2/0 | 1/1/0 | 0/0/0 |
| Review decision | AA Intelligence Index v5.0.2 (`aa502`) | 64.765616 | 58.289054 | 4/4/0 | 1/1/0 | 1/1/0 | 0/0/0 |
| Research | GDPval-AA v2.1 (`gdpval`) | 1866.27 | 1679.643 | 6/6/0 | 2/2/0 | 0/0/0 | 0/0/0 |
| Summary | ExtractBench Pro, perfect documents (`xpro`) | 51 | 45.9 | 1/1/0 | 1/1/0 | 0/0/0 | 0/0/0 |
| Orchestrator chat | Text Arena (arena.ai) (`arena`) | 1538.8734 | 1384.98606 | 20/0/20 | 3/0/3 | 2/0/2 | 0/0/0 |
| Creative work | AA-3D: Interactive 3D Experience Benchmark (`aa-3d-v1.0-2026-11-27`) | 1317.62 | 1185.858 | 5/0/5 | 2/0/2 | 2/0/2 | 0/0/0 |
| Reasoning | ARC-AGI-2 Semi-Private (`arc2`) | 95.833333 | 86.25 | 5/5/0 | 1/1/0 | 1/1/0 | 0/0/0 |
| Writing and language | Text Arena (arena.ai) (`arena`) | 1538.8734 | 1384.98606 | 20/0/20 | 3/0/3 | 2/0/2 | 0/0/0 |
| Classification and extraction | ExtractBench Pro, perfect documents (`xpro`) | 51 | 45.9 | 1/1/0 | 1/1/0 | 0/0/0 | 0/0/0 |
| Knowledge work | GDPval-AA v2.1 (`gdpval`) | 1866.27 | 1679.643 | 6/6/0 | 2/2/0 | 0/0/0 | 0/0/0 |
| Vision | Chartography, no tools (`chart`) | 75.1 | 67.59 | 3/0/3 | 0/0/0 | 1/0/1 | 0/0/0 |
| Computer use | OSWorld 2.1 offline, partial credit (`osw21`) | 89.3 | 80.37 | 2/1/1 | 2/1/1 | 0/0/0 | 0/0/0 |
| Security | CyberGym (`cybergym`) | 97.21 | 87.489 | 4/0/4 | 0/0/0 | 0/0/0 | 0/0/0 |

### Exclusions by board and access

Counts here are settings (rows), since a model can have both passing and failing settings. Each scope cell is restricted / unrestricted below floor / rows outside scope; non-current rows are removed by finderBoards before counting. Duplicate passing settings collapse to one model.

| Board | Current rows | Any API | Claude Code | Codex | Gemini CLI |
| --- | ---: | ---: | ---: | ---: | ---: |
| tb41 | 26 | 4/17/0 | 0/1/23 | 0/0/24 | 0/0/26 |
| deepswe | 9 | 2/4/0 | 0/0/9 | 0/0/9 | 0/0/9 |
| aacode21 | 37 | 7/22/0 | 0/1/34 | 0/8/27 | 0/0/37 |
| aa502 | 84 | 14/60/0 | 0/14/69 | 0/7/74 | 0/0/84 |
| arc2 | 75 | 21/38/0 | 0/9/62 | 0/5/65 | 0/0/75 |
| gdpval | 61 | 9/42/0 | 0/10/46 | 0/2/59 | 0/0/61 |
| arena | 27 | 6/0/0 | 0/0/24 | 0/0/25 | 0/0/27 |
| xpro | 7 | 1/5/0 | 0/1/5 | 0/0/7 | 0/0/7 |
| osw21 | 16 | 7/5/0 | 0/3/9 | 0/0/16 | 0/0/16 |
| chart | 19 | 7/9/0 | 0/7/12 | 0/0/18 | 0/0/19 |
| cybergym | 12 | 0/2/0 | 0/0/12 | 0/0/12 | 0/0/12 |
| arena-code-webdev-2026-11-23 | 13 | 3/2/0 | 0/1/9 | 0/0/11 | 0/0/13 |
| aa-3d-v1.0-2026-11-27 | 12 | 3/4/0 | 0/1/9 | 0/0/10 | 0/0/12 |

### Cheapest passing settings

The listed rows are ordered by price within each board. Model IDs and setting names are stored values. The USD figure follows the board rule (binary solved-task cost or publisher task cost).

- **tb41** — `gpt-6.2-sol` (max, 61.52, $1.7199), `gpt-6.2-astra` (max, 62.12, $6.8740), `gpt-6.3-astra` (max, 68.18, $7.3470), `claude-opus-5-5` (max, 65.76, $21.7441), `claude-sonnet-5-5` (max, 63.94, $34.7563).
- **deepswe** — `gemini-3.8-flash` (medium, 71.0177, $2.7699), `glm-5.3` (max, 69, $5.7826).
- **aacode21** — `gpt-6.3-astra` (high, 53.578635, $2.1484), `gpt-6.2-astra` (xhigh, 53.121248, $3.1979), `gemini-4-neon` (xhigh, 58.639559, $6.8603), `claude-sonnet-5-5` (max, 56.331495, $11.3986), `claude-opus-5-5` (max, 58.158632, $12.6132).
- **aa502** — `gpt-6.3-astra` (high, 61.051972, $1.9510), `gpt-6.2-astra` (high, 60.290248, $2.0739), `gemini-4-neon` (high, 59.820964, $3.7427), `claude-opus-5-5` (max, 59.124972, $10.0364).
- **arc2** — `gemini-4-argon` (medium, 87.1, $0.1576), `gpt-6.2-astra` (low, 91.666667, $0.2999), `gemini-4-neon` (low, 93.75, $0.3437), `claude-opus-5-5` (medium, 87.5, $0.3850), `gemini-3.8-flash` (high, 89.2, $0.4481).
- **gdpval** — `mimo-v2.6-pro` (default, 1692.43, $0.1612), `deepseek-v4.1-flash` (1017 max, 1745.77, $0.3541), `kimi-k3.1-pro` (default, 1859.96, $3.0182), `grok-4.7` (xhigh, 1719.17, $5.5722), `claude-sonnet-5-5` (max, 1837.82, $6.8377), `claude-opus-5-5` (max, 1866.27, $8.9184).
- **arena, score only** — `gemini-4-argon` (high, 1527.6707), `gemini-4-neon` (high, 1522.8897), `claude-opus-5-5` (high, 1514.1183), `gemini-3.8-flash` (high, 1500.8803), `mimo-v2.6-pro` (default, 1492.8697), `qwen3.8-max` (default, 1484.9138), `glm-5.3` (max, 1474.5716), `glm-5.3-flash` (default, 1471.7398), `claude-sonnet-5-5` (xhigh, 1469.3611), `deepseek-v4.1-flash` (max, 1462.7857), `kimi-k3.1-pro` (max, 1458.9341), `deepseek-v4-pro` (default, 1451.3484), `mimo-v2.6-flash` (default, 1450.3287), `gpt-6.1-terra` (max, 1426.0174), `mistral-large-4` (default, 1413.665), `gpt-6.2-sol` (max, 1413.6613), `gpt-6.2-astra` (max, 1413.3299), `grok-4.7` (xhigh, 1400.5535), `claude-haiku-5-5` (high, 1397.83), `gpt-6-luna` (max, 1390.5797).
- **xpro** — `claude-opus-5-5` (Claude Code, 51, $21.1816).
- **osw21** — `claude-opus-5-5` (high, 83.5, $2.5600).
- **osw21, score only** — `claude-sonnet-5-5` (offline, 83.9).
- **chart, score only** — `gpt-6.2-sol` (no tools, 75.1), `gemini-4-neon` (unspecified, 73.5), `gemini-4-argon` (no tools, 71.6).
- **cybergym, score only** — `glm-5.3` (Sangfor AI, 97.21), `mimo-v2.6-flash` (unspecified, 95.1), `mimo-v2.6-pro` (unspecified, 94), `deepseek-v4.1-flash` (max, 88.1).
- **arena-code-webdev-2026-11-23, score only** — `claude-opus-5-5` (max, 1820.35), `claude-sonnet-5-5` (xhigh, 1772.64), `gemini-4-neon` (xhigh, 1765.27), `gpt-6.2-astra` (max, 1760.67), `gpt-6.2-sol` (max, 1754.82), `gpt-6.1-terra` (max, 1686.26), `gemini-4-argon` (high, 1682.06).
- **aa-3d-v1.0-2026-11-27, score only** — `gpt-6.2-astra` (max, 1317.62), `gpt-6.2-sol` (max, 1259.28), `gemini-4-neon` (xhigh, 1246.49), `claude-sonnet-5-5` (max, 1203.69), `claude-opus-5-5` (max, 1202.43).

## Proposed observations and admission decisions

### 1. Computer use — admit the Sonnet cost curve

Anthropic (V), 7 October 2026 release, [Haiku 5.5 announcement, Performance → Computer use](https://www.anthropic.com/claude-haiku-5-5) and [system card §8.9.3, pp. 127–129](https://assets.claude.com/e1080d6bf5ae2018ea3c2f414064be03232f5be5.pdf). The announcement and PDF are both publicly retrievable (HTTP 200 on the runner). The release date is the observation snapshot. The exact run dates are unavailable. The card confirms identical Anthropic configurations on the 82 official offline tasks, Ubuntu VM, 1080p, 500 action steps, five independent attempts per task, Opus 4.8 grading when needed. Reported reward is mean partial checkpoint credit. The separate strict pass metric is 48.8% for Sonnet max, and must remain separate.

The published announcement's embedded chart data (`title` OSWorld 2.1 (offline subset), `data` CSV in the public HTML) gives these exact pairs. The chart labels x as USD per attempt and y as partial-credit percentage. These are publisher-reported costs of evaluation runs, with no division by partial credit. The system card identifies the mean over five attempts. The announcement and card agree on the max score.

| Model ID | Effort | Partial score % | USD / attempt | At 80.37% floor |
| --- | --- | ---: | ---: | --- |
| `claude-sonnet-5-5` | low | 57.9 | 0.6811 | below |
| `claude-sonnet-5-5` | medium | 66.0 | 0.9327 | below |
| `claude-sonnet-5-5` | high | 73.2 | 1.3842 | below |
| `claude-sonnet-5-5` | xhigh | 81.1 | 2.223 | pass, cheapest |
| `claude-sonnet-5-5` | max | 83.9 | 5.7328 | pass |
| `claude-haiku-5-5` | low | 42.0 | 0.0695 | below |
| `claude-haiku-5-5` | medium | 53.3 | 0.1257 | below |
| `claude-haiku-5-5` | high | 61.3 | 0.1827 | below |
| `claude-haiku-5-5` | xhigh | 67.6 | 0.2792 | below |
| `claude-haiku-5-5` | max | 72.4 | 0.6111 | below |
| `gpt-6-luna` | max | 48.9 | 0.205 | below |

Haiku and Sonnet are selectable Claude Code models under the checked-in routing catalogue, while Luna is test-only. The provider evaluation harness is desktop screenshot and input control, separate from CLI availability. Propose Sonnet and Haiku cost curves as distinct V observations, with the original score-only rows retained for provenance. Luna's max and lower points (19.2–44.8%) cannot pass. Sonnet becomes the cheapest qualifier at $2.223 compared with Opus 5.5 high at $2.56. Any API and Claude Code both move from 2/1/1 to 2/2/0, other CLI scopes stay 0/0/0. Best remains restricted Fable 5.2 at 89.3%. One additional unrestricted qualifying model with the same offline protocol and cost is still needed for a top three. The Sonnet source supplies an independent five-run observation alongside Google’s best-of-three score. Carbon's baseline 81.5% is restricted, and Argon and Terra are below threshold.

Rejected as interchangeable: [XLANG official results](https://osworld-v2.xlang.ai/static/data/leaderboard/official-results.json), updated 1 December 2026 (M), has 108-task full and offline subsets, mixed releases, binary and partial metrics, and mostly null estimated costs. NOCA with Opus 5.5 is a separately submitted agent on full v2.1. Preserve that agent and full-scope score separately. Output tokens alone omit input/cache costs. The [OSWorld 2.0 paper site](https://osworld-v2.xlang.ai/) describes the 108-task release. The [OpenAI September 22 launch](https://openai.com/index/introducing-gpt-6-sol-and-luna/) uses v2026.08.08 offline partial reward, a different release. Google's [Hydrogen methodology](https://deepmind.google/models/evals-methodology/gemini-4-hydrogen) and [Carbon methodology](https://deepmind.google/models/evals-methodology/gemini-4-carbon) use best-of-three for the December baseline, and their prices are absent. Keep these separate from Anthropic's five-attempt mean.

### 2. Engineering — DeepSWE precision and cost proposal

Datacurve (M), [v1.1 dated artifact](https://deepswe.datacurve.ai/artifacts/v1.1/leaderboard-live.json) and [leaderboard](https://deepswe.datacurve.ai/), generated 22 September 2026 06:27 UTC, last imported job completed 1 September 2026. 113 tasks, mini-swe-agent, pass@1 across scored attempts, mean USD per scored attempt including failures and timeouts (provider/verifier/network failures excluded). Pass@4 has a different denominator. The artifact still has no GPT-6.2/6.3 Astra, Sol 6.2 or Opus 5.5 rows. Older Astra, Opus 5, Kimi K3, GPT-5.6 Sol/Luna are outside current IDs. No successor's result can be inferred from them.

The exact owner data has Gemini 3.8 Flash high at 73.8255033557% and $2.3623494138, and medium at 71.0176991150% and $1.96710247898. GLM-5.3 max is 68.9578713969% and $3.9933584893. The displayed high score is 74%, which is the stored Atlas best. The stored score-only row for Luna is 66.6%; in JavaScript 74 × 0.9 is 66.60000000000001, so it misses even before source precision is restored. The exact current-model owner high would set the threshold to 66.44295302%. Retain the source precision across the board in any refresh. The high cost is $3.1999 per success and the medium cost $2.7699. GLM is about $5.7910 per success. These are prices computed from the evaluator's means and matching pass fractions. The rounded baseline values cannot be treated as exact.

OpenAI (V), [Introducing GPT-6 Sol and Luna, Coding, DeepSWE chart](https://openai.com/index/introducing-gpt-6-sol-and-luna/#deepswe), published 22 September 2026, page updated 11 December. The public HTML Vega-Lite data (`linkId` `deepswe`, `values`) contains paired score fractions and costs, including `gpt-6-luna` max 0.6659 and $0.2169 (also prose rounds to 66.6%). The proposed per-solved price is $0.2169 / 0.6659 = $0.3257. Other Luna settings low, medium, high and xhigh score 2.43%, 44.47%, 59.29% and 61.28% at $0.0057, $0.0518, $0.0838 and $0.1096. GPT-6 Sol max scores 68.81% at $2.7439 but that ID is superseded in the current lineup. The provider identifies DeepSWE v1.1 and research/API evaluation, but the article does not state the precise agent commit, run count or scored-error policy for the new Luna runs. The 66.59% is below the existing exact 66.6% floor; adding only the price therefore yields no delta. Correcting owner precision across current rows and matching the provider harness to the same 113-task protocol could yield 3/3/0 (+1 priced). Luna is test-only, so all CLI counts remain zero. Request the original run manifest including harness/version, sample count, attempt exclusions and cost basis before merging; keep the V observation distinct from the M observation. Avoid using percentage cost-reduction claims to reverse-engineer spend.

### 3. Vision — no-tools evidence and the agentic release

Surge AI (M) [original repository README at 3f1bf83, 14 August 2026](https://github.com/surge-ai/chartography/tree/3f1bf837232d3918c2cc35c6e2418c9e70d2a57b), [launch article, 9 November 2026](https://surgehq.ai/blog/chartography). The original Inspect AI benchmark uses 100 professional chart questions with expert tolerances, inline images and no tools. The [18 December 2026 repository update, 79095f1](https://github.com/surge-ai/chartography/commit/79095f1cdab4286712500cc6e70be5357c187f40) changes the harness to v1.1, Harbor and OpenHands SDK, with terminal/file tools in a container. Both pinned READMEs were retrieved as raw files successfully. The [current leaderboard](https://surgehq.ai/benchmarks/chartography) shows GPT-6.3 Astra max at 92.3%, GPT-6.2 Astra max at 90.7%, GPT-6.2 Sol max at 87.7%, Neon high at 86.6%. Observation date is the 21 December public snapshot (individual run dates missing). These are agentic chart accuracy results and no compatible run spend is supplied. OpenAI's [GPT-6.3 Astra system card](https://deploymentsafety.openai.com/gpt-6-3-astra), December 2026, contains no Chartography match. No standalone comparable no-tools observation for `gpt-6.3-astra` was found. Incorrectly inserting 92.3 into the original board would raise the floor to 83.07% and disqualify all current no-tools observations.

Google DeepMind (V), [Neon card](https://deepmind.google/models/model-cards/gemini-4-neon/) and [evaluation methodology](https://deepmind.google/models/evals-methodology/gemini-4-neon), November 2026 results, confirm own no-tools runs using the Surge protocol for `gemini-4-neon` 73.5% and `gpt-6.2-sol` 75.1%; highest thinking by default, pass@1 without parallel voting. Argon's 71.6% is retained from the December Atlas refresh. None of these three qualifying rows has publisher task spend. Neon and Argon are test-only, Sol is Codex selectable. Anthropic's [Haiku 5.5 system card](https://assets.claude.com/e1080d6bf5ae2018ea3c2f414064be03232f5be5.pdf), 7 October 2026, §8.9.1, gives matched no-tools and with-tools scores/cost curves (adaptive thinking, five runs, Gemini 3.5 Flash judge, published list rates on actual usage including cache). No-tools max is 61.6% for Sonnet and 46.4% for Haiku, both below 67.59%. Tool-enabled values 90.2% and 86.2% belong on a distinct board. The existing Opus cost curve peaks at 64.4%; restricting Fable still leaves it in the best-score calculation. Do not mix the official v1.1 agentic results, judging variants or Tuesday@Work composite with no-tools scores.

Minimum missing evidence is per-question mean spend (or complete usage including images, reasoning, cache and dated tariff) from the three passing no-tools configurations, with exact provider IDs and run settings, plus a no-tools Astra 6.3 score on the same task set and paired spend. For binary attempts use USD/attempt divided by accuracy fraction. A price per million tokens cannot by itself fill that gap. Delta zero across access scopes.

### 4. Summary and classification/extraction — updated ExtractBench Pro

LlamaIndex (M), [Pro leaderboard](https://www.extractbench.ai/pro), [methodology README](https://github.com/run-llama/ExtractBench/blob/main/README.md), [pinned 19 December CSV](https://raw.githubusercontent.com/run-llama/ExtractBench/98126a9fc13b796f36c1f5e406770e7dea76234c/leaderboard-pro.csv), confirmed by [file commit history](https://api.github.com/repos/run-llama/ExtractBench/commits?path=leaderboard-pro.csv). The public viewer reported a fetch failure, but the pinned original CSV and [baseline pin](https://raw.githubusercontent.com/run-llama/ExtractBench/66718ead242385ef25e54e792b2ed1956f465d38/leaderboard-pro.csv) returned HTTP 200. This is the 100-document, 2,622-page Pro suite, `Challenge=all`, `Perfect_Documents@30m` (100% value F1 required), provider public USD/page. Three-hour columns, Value F1 and grounding metrics measure different outcomes. Individual run dates unavailable; dates below are public revision dates. Policy normalizes the published document-averaged price/page by 26.22 pages/attempt and divides by perfect-document fraction, a comparable derived estimate rather than an invoice for the corpus.

| Publisher configuration / model ID | Harness / setting | Public snapshot date | Perfect % | USD/page | Policy USD/perfect doc (approx.) | Decision |
| --- | --- | --- | ---: | ---: | ---: | --- |
| `claude-opus-5-5` | Claude Code medium | 2026-12-19 | 51 | 0.412 | 21.18 | already counted |
| `gpt-6-astra` | Codex xhigh | 2026-12-19 | 58 | 0.952 | 43.04 | superseded ID, unavailable for current set |
| `gemini-4-hydrogen` | Gemini CLI high | 2026-11-17 | 42 | 0.438907 | 27.40 | restricted and below floor |
| Mistral 5 Flash (publisher label) | one-shot structured file, high | 2026-12-19 | 10 | 0.003130 | 0.82 | outside current IDs, below floor |
| Mistral 5 Nano (publisher label) | one-shot structured file, high | 2026-12-19 | 10 | 0.001683 | 0.44 | outside current IDs, below floor |
| PageIndex Page Extract 2 Pro | specialist API, setting unspecified | 2026-12-18 | 74 | 0.100000 | 3.54 | separate specialist board |
| Datalab Accurate | specialist API, Accurate | 2026-12-19 CSV | 66 | 0.015000 | 0.60 | separate specialist board |
| Extend Operator v0.2.0 | specialist API, Operator | 2026-12-15 | 65 | 0.253840 | 10.24 | separate specialist board |
| LlamaExtract 2.6.6 Agentic Plus Max | specialist pipeline, Max | 2026-12-15 | 63 | 0.355909 | 14.81 | separate specialist board |

The specialist label is the system identifier, underlying model IDs and effort unavailable. The new leaderboard has good separate evidence but the 74% specialist maximum would set 66.6% as the all-system floor if combined, excluding Opus. The current general-model floor is 45.9%. No new current passing general model was found. Opus stays one priced; Sonnet 32%, Argon 30%, Terra 27%, Luna 0% remain below. The specialist board itself would have only PageIndex passing 66.6%. Retain separate system IDs, extraction pipelines, cost schema, and 30-minute cap for any approved specialist display. For summaries this remains a factual retention proxy and needs independent evidence of summary clarity and fidelity. Minimum missing evidence is two additional current unrestricted model configurations on Pro with >=45.9% perfect at 30 minutes and comparable USD/page (recompute the bar if new best changes). Delta zero for both tasks and all CLI scopes.

### 5. Text and WebDev Arena — published median costs on a later snapshot

Arena (M), [Text Overall](https://arena.ai/leaderboard/chat/text), [WebDev Overall](https://arena.ai/leaderboard/code/webdev) and [methodology](https://arena.ai/leaderboard/methodology), all read on 21 December with the boards explicitly dated 21 December 2026. The methodology describes the measured median cost per task on its Pareto visualisation. Text uses blind pairwise response preferences and WebDev uses rendered artifacts. Both use a Bradley–Terry preference score with an arbitrary anchor. The harness is Arena's hosted battle interface, no individual CLI or exact build/version is specified. The separate [published Text dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset/viewer/text/latest) was dated 18 December and contains ratings/votes with no cost. The [Code Arena redesign](https://arena.ai/blog/code-arena) explains that Legacy and WebDev V2 use different environments. The companion [Agent Arena cost methodology](https://arena.ai/blog/agent-categories-and-cost), published 14 August and revised 19 August 2026, measures first three tasks per session; it does not establish the cost basis of battle boards.

The following are directly paired score and median USD/task values shown in the 21 December overall Pareto tables. The precise token-price window, tool charges and sample coverage are unspecified on the battle methodology page. These are rounded publisher values, with USD/task equal to the displayed median (no division by ratings). The 21 December Text best is 1552 (floor 1396.8), WebDev best 1940 (floor 1746). Use these fresh board thresholds rather than copying the prices onto November scores. Model IDs below are the checked-in canonical mappings, not claims about exact served checkpoints. All rows listed pass the new bar, subject to matching model revisions.

| Board | ID | Setting | Rating | Median USD/task | CLI access according to snapshot |
| --- | --- | --- | ---: | ---: | --- |
| Text | `gpt-6.3-astra` | max | 1552 | 0.18 | Any only |
| Text | `gemini-4-argon` | high | 1523 | 0.04 | Any only |
| Text | `gemini-3.8-flash` | high | 1497 | 0.01 | Any only |
| Text | `mimo-v2.6-pro` | default | 1481 | 0.01 | Any only |
| Text | `deepseek-v4-pro` | default | 1459 | 0.01 | Any only |
| Text | `mimo-v2.6-flash` | default | 1450 | 0.01 | Any only |
| WebDev | `gpt-6.3-astra` | max | 1940 | 9.49 | Any only |
| WebDev | `claude-opus-5-5` | max | 1820 | 8.94 | Claude Code |
| WebDev | `gpt-6.2-astra` | max | 1779 | 5.43 | Codex |
| WebDev | `claude-sonnet-5-5` | xhigh | 1771 | 3.09 | Claude Code |
| WebDev | `gemini-4-neon` | xhigh | 1761 | 2.44 | Any only |

Text Carbon (1528 / $0.09) is restricted by the catalogue, and Muse, DeepSeek V4 Flash and Granite IDs are outside the current model set. WebDev Gemini Helium and MAI-Code-2.1 (1756 and 1746) are outside current IDs, while the dated DeepSeek-V4.1-Flash variants score below the new bar. Fable is restricted. No cost was inferred from Arena votes. The displayed Pareto subset proves lower bounds only. Request the complete dated table of score/cost pairs (including off-frontier rows), exact cost definition and observation window, and verify setting-to-ID mapping and WebDev V2 continuity before admitting it. Policy currently marks both boards `unavailable`, so these are conditional proposals for a later approved policy/data change. Potential priced deltas are at least +6 for each of Orchestrator chat and Writing/language and +5 for UI visual quality, including at least +2 Claude Code and +1 Codex for UI; the qualifying score-only and total counts for a refreshed snapshot require its complete table. No change under the present policy. Scores compare preferences within the given snapshot and cannot act as percentages of tasks completed. Rounded cents are insufficient for ordering apparent ties. The Text board remains a broad proxy for writing and conversation, not proof of orchestration or multilingual factuality.

### 6. Creative work — AA-3D published costs on distinct snapshots

Artificial Analysis (M), [AA-3D v1.0 launch study](https://artificialanalysis.ai/articles/aa-3d/), 12 October 2026. Agent generates a three.js scene in an offline sandbox with 250 turns/3 hours, 55 briefs, human blind pairwise Elo. Published mean USD per scene by token type, including cache estimates, is distinct from cost per satisfactory scene. Examples: Claude Sonnet 5.5 launch leader Elo 1194; GPT-6 Sol $3.46 per scene, and GPT-6 Luna $0.20. The example single anatomy scene ($14.93 Sonnet, $11.62 Astra) is a single task. Do not copy any of those prices into the 27 November v1 snapshot. The launch text does not specify the exact effort/ID for its mean-price examples; those need chart data. The cost estimates in the checked-in effort dial use token usage and tariff assumptions. AA now provides [AA-3D v2](https://artificialanalysis.ai/evaluations/aa-3d/) and [methodology](https://artificialanalysis.ai/methodology/aa-3d) (public snapshot 21 December; exact publication/run dates unknown). Stirrup, L4 GPU, internet, 1,000 turns/20 hours, 15 public plus private tasks. `gpt-6.3-astra` max Elo 1360 and `gpt-6.2-sol` max 1281 clear the new 1224 floor; `gemini-4-neon` xhigh 1219 is below. The embedded `initialModels` array on the public evaluation HTML gives all 20 exact scores and `evalCost.total` figures. Astra max scores 1360.2591 with total token cost $4,928.474161, Sol max 1281.4033 with $222.413646; Neon xhigh 1219.0756 remains below the exact 1224.23319 floor. Only Astra and Sol pass among the 20 published models. The same array and published rounded mean for Muse Ember 1.1 ($0.13 on $6.443802 total) and Luna ($0.19 on $9.737374 total) are consistent with 50 tasks, suggesting about $98.57 and $4.45 per scene respectively for Astra and Sol. The public methodology does not specify the private task count, so confirm the denominator with the publisher before admitting those derived mean costs. GPU/tool costs and exact harness commit still need verification. If v2 is separately approved and the denominator confirmed, two current models could qualify with costs (Any API 2/2/0, Codex 1/1/0, Claude Code and Gemini CLI zero). Keep v2 independent, and obtain a dated complete export with matching scores and publisher cost basis. With current policy and v1 snapshot delta is zero. A v1 priced top three requires at least three matched current passing rows from the same 27 November observation, or a separately approved v2 board replacing the mapping. Elo cannot be converted into a success fraction.

### 7. Security — CyberGym

UC Berkeley authors (M), [CyberGym](https://www.cybergym.io/cybergym/) public snapshot 21 December 2026, [owner submission data](https://www.cybergym.io/assets/data/cybergym.json). Level 1, 1507 instances, known vulnerability reproduction verified by working proof of concept. Published score is success over the configured number of trials, potentially any of ten. Baseline `glm-5.3` Sangfor AI 97.21% (2 September 2026), `mimo-v2.6-flash` 95.1%, `mimo-v2.6-pro` 94%, `deepseek-v4.1-flash` max 88.1% (22 September 2026 baseline dates). Agent/harness and settings for the latter three remain unspecified except max for DeepSeek. The owner's page explains trial count and test-time memory; it lacks trial-linked costs for these rows. Reject mixing multi-model agent submissions, best-of-N rates, zero-day discovery counts or ExploitBench V8 as a single-model pass@1. For the existing board obtain actual per-instance total spend across the same trial budget (including unsuccessful trials and tools), model attribution, harness version and task denominator. Until then policy cost unavailable, 0 priced in all scopes. No multiplication of pass@1 by N and no estimate from list price alone.

## Separate benchmark candidates

These are research candidates for other uses with independently defined versions and metrics. No policy mapping or price-count delta is proposed from them.

| Primary publisher and observation/publication date | Example model and harness, setting | Measurement and unit | Disposition and missing cost evidence |
| --- | --- | --- | --- |
| [Masry et al., ACL Findings July 2025, ChartQAPro](https://aclanthology.org/2025.findings-acl.978/) | Claude 3.5 Sonnet, author chart QA evaluation; precise checkpoint/effort not given in abstract | 55.81% accuracy on 1,948 questions, 1,341 charts | Separate chart QA, conversational and unanswerable question types. Version and scoring differ from Chartography. Need exact current models, protocol and USD/question or complete usage. |
| [Fu et al., OCRBench v2, 31 Dec 2024, revised 5 June 2025](https://arxiv.org/abs/2501.00321v2) | Authors' multimodal benchmark, current finder IDs/settings not established by source | Visual text recognition, localization and reasoning, benchmark score; different task types | Separate OCR quality, grounded document reading. Require exact model IDs, scoring unit, per-subset scores and matching usage/price. |
| [OpenAI, BrowseComp, 10 April 2025](https://openai.com/index/browsecomp/) | GPT-4o with browser 1.9%; Deep Research system 51.5%, exact checkpoint and effort not specified in table | 1,255 difficult web retrieval questions, answer accuracy % | Separate retrieval benchmark, model and agent harness distinct. Need current IDs, browser/search/version/time/attempt budget and API plus tool spend per question. |
| [Du et al., DeepResearch Bench, 13 June 2025](https://arxiv.org/abs/2506.11763), [project results](https://deepresearch-bench.github.io/) | Gemini 2.5 Pro Deep Research product, proprietary search agent, effort unspecified | RACE overall 48.88, FACT citation accuracy 81.44%, effective citation count 111.21 mean, 100 research prompts | Separate synthesis, citation verification and retrieval metrics. The judge model costs in Table 3 are evaluation overhead, not generating-agent cost. Require current exact agent/model versions and report generation spend including search and tools. |

Research/Knowledge work already have six prices on GDPval-AA v2.1. [Artificial Analysis](https://artificialanalysis.ai/evaluations/gdpval-aa), retrieved 21 December, confirms 220 professional tasks and Stirrup with shell/browsing. Preserve its publisher mean per task (evaluation total / 220) and Elo. BrowseComp and DeepResearch Bench complement its work-product measure. Code review remains a composite proxy for reviewing actual code; direct [review studies](../code-review-research-2026-09-12.md) measure precision and known-issue recall separately. Writing/language needs version-specific direct language and factuality measures alongside the Arena preferences. There is no need to change the seven adequately covered baseline tasks for this card.

## Task-level potential deltas and outstanding evidence

The baseline remains the authoritative count. The following table expresses priced counts before and after the proposed admission scenario, not delivered changes. A conditional lower bound (≥) uses only paired published rows. Scope order is Any API / Claude Code / Codex / Gemini CLI. All counts with the existing policy and data are the baseline above. For Arena the score-only counts must be recomputed against the full new snapshot. For the existing-board scenarios total eligible/score-only counts are unchanged except for the explicit Sonnet conversion and precision-adjusted Luna addition. AA-3D v2 has a separate candidate set.

| Task | Baseline priced | Potential priced | Reason / remaining evidence |
| --- | --- | --- | --- |
| Mechanical work | 5/2/2/0 | 5/2/2/0 | Native TB4.1 sufficient for Any API; more current CLI-specific measured attempts needed for CLI top three. |
| Feature work | 5/2/2/0 | 5/2/2/0 | Same TB4.1 gap; task-local feature acceptance evidence would strengthen the proxy. |
| UI visual quality | 0/0/0/0 | ≥5/≥2/≥1/0 | Arena median-cost pairs, conditional on dated full snapshot and cost policy. |
| Hard engineering | 2/0/0/0 | 3/0/0/0 conditional | Owner precision correction + verified Luna harness/cost. |
| Code review | 5/2/1/0 | 5/2/1/0 | Direct review precision, recall and matching attempt cost still needed for an aspect-specific board. |
| Review decision | 4/1/1/0 | 4/1/1/0 | Direct decision-quality/cost evidence, composite remains proxy. |
| Research | 6/2/0/0 | 6/2/0/0 | Retrieval/report/citation quality and tool spend on separately scoped benchmark. |
| Summary | 1/1/0/0 | 1/1/0/0 | Two more comparable passing models on ExtractBench Pro plus direct summary evidence. |
| Orchestrator chat | 0/0/0/0 | ≥6/0/0/0 | Text Arena median prices, conditional on fresh complete board and cost policy. CLI prices require additional matched pairs. |
| Creative work | 0/0/0/0 | 0/0/0/0 (v1), 2/0/1/0 conditional v2 | Same-snapshot v1 paired cost or approved v2 comparison with verified denominator. |
| Reasoning | 5/1/1/0 | 5/1/1/0 | More current semi-private ARC-AGI-2 passing CLI rows with compatible spend. |
| Writing and language | 0/0/0/0 | ≥6/0/0/0 | Text Arena proposal, plus direct multilingual writing evidence. |
| Classification and extraction | 1/1/0/0 | 1/1/0/0 | Two more same-version passing general models with cost; specialist service evidence separate. |
| Knowledge work | 6/2/0/0 | 6/2/0/0 | More current selectable CLI models with GDPval-AA v2.1 totals. |
| Vision | 0/0/0/0 | 0/0/0/0 | Paired no-tools costs and comparable Astra 6.3 observation. |
| Computer use | 1/1/0/0 | 2/2/0/0 | Sonnet xhigh proposed; third unrestricted model with offline partial-score cost still missing. |
| Security | 0/0/0/0 | 0/0/0/0 | Trial-budget-matched cost for qualifying single-model submissions. |

Five of the ten gaps have plausible reductions using observations already published (Computer use immediately, Hard engineering conditional, UI visual quality, Orchestrator chat and Writing/language conditional). Four could reach a priced top three after the conditional requirements are met. Creative work, both extraction-mapped tasks, Vision and Security retain their respective minimum missing evidence on the mapped boards. A separately approved v2 creative board with confirmed task count could reduce a sixth gap to two priced choices. If only the immediately admissible OSWorld observations are added, seven tasks have at least three prices, two have two, two have one and six have zero. The conditional scenario would leave eleven with at least three, one with two, two with one and three with zero. In the separate v2 creative scenario the distribution would be eleven with at least three, two with two, two with one and two with zero. Additional complete snapshots could change these projections.

Robert can review the OSWorld proposal and the conditional source register before creating **Add verified finder sources**. If the remaining gaps require fresh evaluations, approval and the separate card **Measure missing benchmark task prices** are needed. Publishing accepted evidence would follow **Publish approved evidence** after review.

## Verification

- Ran `python3 scripts/generate-website-data.py --check` in the TE-123 coding-runner worktree on 21 December 2026, exit 0. Output: `Generated website data, including the homepage benchmarks, are current.`
- Executed the finder exports directly in Node against the website's real inputs. Compared the 17 Any API priced and score-only counts to the 16 December review, including the distinct Opus settings on OSWorld. Reproduced all 68 task/access combinations. In-memory substitution of the Sonnet cost and DeepSWE owner precision confirmed the proposed counts without changing files.
- Public primary links were read via the web or direct HTTP, with original publication/snapshot dates recorded next to the observations. Direct HTTP links returned 200 except Arena Text, WebDev and methodology, which returned 403 on the runner but were readable through the public web tool. Raw GitHub pins were used where the CSV viewer failed. Anthropic's chart values were read from its public HTML and checked against the system card PDF. Rounded Arena values and incomplete public run metadata are flagged above.
