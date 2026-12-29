---
tags: [token-economy, evidence]
taggingStatus: tagged
---

# Claude Opus 5.6 and Sonnet 5.6 benchmark refresh, December 2026

The original TE-125 research used sources retrieved on **22 December 2026, Europe/Berlin**. Anthropic released both models on 21 December 2026. Evidence class M marks benchmark owners and independent evaluators; class V marks results reported by the model's vendor, Anthropic. No measurement was run, nothing was bought, and no account was created. Every row added comes from a benchmark owner's published data or from Anthropic's announcement or system card; no row rests on a press report alone.

## 29 December 2026 · TE-138 update

The [Terminal-Bench 4.1 owner board](https://www.tbench.ai/leaderboard/terminal-bench/4.1) added both Claude Code max runs on 22 December after the earlier check. The scores, trial counts, successes, costs, error bars, output tokens and timestamps match the 29 December brief. Opus 5.6 resolved 70.3% at $11.270757576 per trial and Sonnet 5.6 resolved 69.39% at $5.063636364. The catalogue also gains DeepSeek V4.1 Flash 1214 max (56.97%) and 20 configurations of older catalogue models. The review covered all 76 submissions. Copilot Fusion combines models, so it was excluded. Anthropic’s system-card runs remain separate.

Feature work and mechanical work now have a 63.27% target on Balanced. With Any API and no price limit, Sonnet 5.6 leads at $7.30 per solved task, followed by GPT-6.3 Astra at $7.35 and Opus 5.6 at $16.03. GPT-6.2 Sol scores 61.52%. Both 5.6 models replace their 5.5 predecessors on this board. On Economical, DeepSeek V4.1 Flash 1214 meets the 56.24% target at $0.37 per solved task. The finder lists current models with no measurement below the results.

The [latest Text dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset/viewer/text/latest) was dated 24 December. The model pages returned HTTP 403 here, so the two entries use the supplied 28 December board readings at Medium effort. [Opus 5.6](https://arena.ai/leaderboard/chat/text/models/claude-opus-5.6-medium-dfgw) scored 1495 ± 10 from 4,625 votes and [Sonnet 5.6](https://arena.ai/leaderboard/chat/text/models/claude-sonnet-5.6-medium-wq1s) scored 1493 ± 10 from 4,610 votes. The other ratings retain their 22 November dates. Opus 5.5 stays because its earlier rating of 1514.12 is higher. Sonnet 5.6 replaces Sonnet 5.5. The findings below describe the earlier 22 December snapshot.

## Where 5.6 is worse or more expensive than 5.5

- **GDPval-AA v2.1 (knowledge work, M).** Both 5.6 models rate below their predecessors at the top settings. Opus 5.6 max scores 1766 Elo against 1866 for Opus 5.5 max, and xhigh 1717 against 1837. Sonnet 5.6 max scores 1801 against 1838 for Sonnet 5.5 max. At max, the 5.6 models cost less per task: $7.81 for Opus 5.6 against $8.92, and $4.28 for Sonnet 5.6 against $6.84. At medium and low, both 5.6 models score higher than their predecessors. On the Claude Code research and knowledge-work tasks, the finder's highest-scoring model is now Sonnet 5.6 max. At Hard it finds no priced Claude Code model above the bar.
- **Terminal-Bench 4.1, Anthropic's own runs (V).** Sonnet 5.6 scores 67.9% against 68.8% for Sonnet 5.5, within the reported standard error of ±1.8 points. Opus 5.6 scores 73.0% against 69.2%. The earlier check on 22 December preceded the owner's two submissions.
- **Sonnet 5.6 cost in Claude Code (V).** Anthropic's announcement says that Sonnet 5.6 "pulls more tools into its context and costs around 10% more at default levels in Claude Code". No benchmark board publishes a comparable cost pair at default effort. On the AA Coding Agent Index v2.1, Sonnet 5.6 medium costs $0.657 per task against $0.631 for Sonnet 5.5 medium, 4% more, and scores 50.2 against 29.5 points. The Sonnet 5.5 medium value comes from the same evaluator page; the catalogue keeps only its max row.
- **ARC-AGI-2 at low effort (M).** Sonnet 5.6 low costs $0.1225 per task against $0.1092 for Sonnet 5.5 low, 12% more, while solving 79.6% against 24.0%.
- **OSWorld 2.1 offline at max (V, chart read).** Opus 5.6 max costs about $8.80 per task against about $8.65 for Opus 5.5 max, at 89.9% against 87.2% partial credit.
- **Intelligence Index v5.1 (M).** Opus 5.6 max costs $11.56 per Index task. Artificial Analysis no longer publishes a v5.1 cost for the 5.5 models. On v5.0.2, Opus 5.5 max cost $10.04, but the versions are not directly comparable.

Everywhere else with a comparable row, both 5.6 models score at least as well as their predecessors, at equal or lower cost.

## Sources and rows

| Board (catalogue type) | Source | What was added |
| --- | --- | --- |
| ARC-AGI-2 Semi-Private (`cost-frontier-arc2`) | [ARC Prize data](https://arcprize.org/media/data/evaluations.json), M | Five settings for each model with owner cost per task. Opus 5.6: 95.0% at low for $0.21, 95.4% at max for $0.74. Sonnet 5.6: 92.1% at high for $0.20, 91.3% at max for $0.75. |
| AA Coding Agent Index v2.1 (`cost-frontier-aacode21`) | [Artificial Analysis coding agents](https://artificialanalysis.ai/agents/coding-agents), M | Five Claude Code settings for each model with mean cost per task. Opus 5.6 max 59.8 at $10.92 against Opus 5.5 max 58.2 at $12.61. Sonnet 5.6 max 57.3 at $3.93 against Sonnet 5.5 max 56.3 at $11.40. Claude Code 2.1.348 for Opus 5.6 and 2.1.351 for Sonnet 5.6. |
| AA Intelligence Index v5.1 (`cost-frontier-aa51`, new) | [Artificial Analysis leaderboard](https://artificialanalysis.ai/leaderboards/models), [Opus 5.5 page](https://artificialanalysis.ai/models/claude-opus-5-5), [Sonnet 5.5 page](https://artificialanalysis.ai/models/claude-sonnet-5-5), M | Artificial Analysis moved from v5.0.2 to v5.1: FrontierPhysics replaces CritPt v2, AutomationBench-AA moves to v1.5 and GDP.pdf to v1.1, so the scores are not directly comparable. The new board has the 60 v5.1 rows with cost for current Atlas models and the 5.5 scores from their model pages without cost. Opus 5.6 max 64.8 at $11.56, Sonnet 5.6 max 59.1 at $7.89, Opus 5.5 max 55.1, Sonnet 5.5 max 52.0. The v5.0.2 board stays as the earlier snapshot. |
| GDPval-AA v2.1 (`cost-frontier-gdpval`) | [Artificial Analysis GDPval-AA](https://artificialanalysis.ai/evaluations/gdpval-aa), M | Five settings for each model. Cost per task is given where the evaluator publishes a cost total (max only), divided by 220 tasks. The Elo scale moved by up to 1.5 points for 16 other entries, which get a new observation; 49 unchanged ratings and GLM-5.3 max, which changed only by its cost dropping out of the chart payload, keep their 15 December observation. |
| OSWorld 2.1 offline, partial credit (`cost-frontier-osw21`) | [System card](https://www.anthropic.com/document/claude-opus-5-6-sonnet-5-6-system-card) §8.13.3, Figure 8.13.3.B, V | Five effort settings for each model, read from the figure's logarithmic cost axis. The text confirms the max scores: Opus 5.6 89.9%, Sonnet 5.6 89.1%. Anthropic reran Opus 5.5 at 87.2% and Sonnet 5.5 at 84.0%. |
| Chartography, no tools (`cost-frontier-chart`) | System card §8.13.1, Figure 8.13.1.B, V | Five rungs for each model from the dashed no-tools series. The text confirms the max scores: Opus 5.6 77.8%, Sonnet 5.6 78.2%, against 64.4% and 61.6% for the 5.5 models. |
| ExploitBench V8 (`cost-frontier-exploit`) | System card §3.3.1, V | Plain-arm Cap%: Opus 5.6 97%, Sonnet 5.6 95%, against 91% for Opus 5.5. The run had cyber safeguards off and used the authors' static harness. Like the Opus 5.5 point, these points use the board's list-price estimate. |
| Terminal-Bench 4.1, Anthropic-reported (`terminal-bench-v4.1-anthropic-claude-5-6-report`, new) | System card §8.5 and [announcement](https://www.anthropic.com/news/claude-opus-5-6), V | Opus 5.6 73.0%, Sonnet 5.6 67.9%, Opus 5.5 69.2% and Sonnet 5.5 68.8%, at max effort with the Claude Code simple harness (`--bare`), no internet, safeguards and fallbacks on, and 660 trials. No cost is published. This is a separate type, like the Google-reported Neon run, because the owner's board measures a different harness and publishes cost. |

The leads in the card match the primary sources. Terminal-Bench 4.1 (73.0, 69.2, 67.9, 68.8), FrontierCode 2.0 (57.6 and 47.3 for Opus), Intelligence Index v5.1 (65, 59 and 52, plus 55 for Opus 5.5) and AutomationBench 1.5 (63.0 for Opus 5.6) appear in Anthropic's table 8.1.A. The Intelligence Index values also appear on Artificial Analysis pages. The catalogue has no FrontierCode 2.0 or AutomationBench 1.5 board, so those values enter only through the AA indices that include them. The catalogue's earlier Terminal-Bench 4.1 values for the 5.5 models, 65.76% and 63.94%, are the owner's Claude Code runs at max. Anthropic's 69.2% and 68.8% come from its own offline harness, so the two kinds of run stay on separate types.

## Views on 22 December and the successor rule

The Atlas metadata now maps `opus-5.5` to `opus-5.6` and `sonnet-5.5` to `sonnet-5.6` in `boardSuccessors`. The 5.5 models' priced rows leave ARC-AGI-2, AA Coding Agent Index v2.1, OSWorld 2.1 offline, Chartography and ExploitBench. They stay on every board without a 5.6 row, including Terminal-Bench 4.1, ExtractBench Pro, Text Arena and Intelligence Index v5.0.2. Since TE-129, a successor replaces a predecessor's priced rows only where its best row on the board scores at least as high as the predecessor's best row, and score-only rows always stay. On GDPval-AA, Opus 5.5 max (1866.27) and Sonnet 5.5 max (1837.82) lead Opus 5.6 max (1765.79) and Sonnet 5.6 max (1801.27), so both 5.5 models stay there. The same rule keeps GPT-6.1 Sol beside GPT-6.2 Sol on ARC-AGI-2, AA Coding Agent Index v2.1 and Text Arena, where it scores higher. The score-only 5.5 rows stay on Intelligence Index v5.1, Chartography (Sonnet 5.5 no tools) and OSWorld 2.1 offline (Sonnet 5.5 offline). All their rows stay in the catalogue. The homepage's ARC-AGI-2 board now shows Opus 5.6 and Sonnet 5.6. Its Terminal-Bench 4.1 and ExtractBench boards are unchanged.

The model finder used to drop every predecessor listed in `boardSuccessors`, even on boards where the successor has no row. With the 5.6 successors, that would have left Claude Code without a pick for mechanical and feature work. The finder now uses every Atlas model and applies the same per-board rule. `data/cost-frontier.json` publishes `boardSuccessors` for this. The same rule also brings GPT-6.1 Sol back to finder boards where GPT-6.2 Sol has no row, such as OSWorld 2.1 offline. No cheapest or highest-scoring pick changes because of it. The finder's review-decision task still uses Intelligence Index v5.0.2. Moving it to v5.1 would change routing policy, which this card excludes.

## Finder changes

Each row compares the finder before and after this change across all three difficulties and four access filters, with no price limit. The before column uses the committed finder code and data. Thirty-six combinations change, on six tasks; tasks whose board has no 5.6 row are unchanged. "-" means no priced model meets the bar. The machine-readable list is in the delivery results as `finder-before-after.json`.

| Task (board) | Difficulty | Access | Cheapest sufficient, before → after | Highest score, before → after |
| --- | --- | --- | --- | --- |
| Code review (`aacode21`) | Easy | Any API | GPT-6.2 Sol high ($0.76) → Claude Sonnet 5.6 low ($0.51) | Gemini 4 Neon xhigh ($6.86) → Claude Opus 5.6 max ($10.92) |
| Code review (`aacode21`) | Easy | Claude Code | Claude Sonnet 5.5 max ($11.40) → Claude Sonnet 5.6 low ($0.51) | Claude Opus 5.5 max ($12.61) → Claude Opus 5.6 max ($10.92) |
| Code review (`aacode21`) | Easy | Codex | GPT-6.2 Sol high ($0.76) → GPT-6.2 Sol xhigh ($0.90) | unchanged: GPT-6.2 Astra max ($5.12) |
| Code review (`aacode21`) | Normal | Any API | GPT-6.3 Astra high ($2.15) → Claude Opus 5.6 low ($1.56) | Gemini 4 Neon xhigh ($6.86) → Claude Opus 5.6 max ($10.92) |
| Code review (`aacode21`) | Normal | Claude Code | Claude Sonnet 5.5 max ($11.40) → Claude Opus 5.6 low ($1.56) | Claude Opus 5.5 max ($12.61) → Claude Opus 5.6 max ($10.92) |
| Code review (`aacode21`) | Normal | Codex | GPT-6.2 Astra xhigh ($3.20) → - | unchanged: GPT-6.2 Astra max ($5.12) |
| Code review (`aacode21`) | Hard | Any API | Gemini 4 Neon xhigh ($6.86) → Claude Opus 5.6 low ($1.56) | Gemini 4 Neon xhigh ($6.86) → Claude Opus 5.6 max ($10.92) |
| Code review (`aacode21`) | Hard | Claude Code | Claude Sonnet 5.5 max ($11.40) → Claude Opus 5.6 low ($1.56) | Claude Opus 5.5 max ($12.61) → Claude Opus 5.6 max ($10.92) |
| Research (`gdpval`) | Easy | Any API | unchanged: MiMo-V2.6-Pro default ($0.16) | Claude Opus 5.5 max ($8.92) → Kimi K3.1 Pro default ($3.02) |
| Research (`gdpval`) | Easy | Claude Code | unchanged: Claude Haiku 5.5 max ($0.88) | Claude Opus 5.5 max ($8.92) → Claude Sonnet 5.6 max ($4.28) |
| Research (`gdpval`) | Normal | Any API | unchanged: MiMo-V2.6-Pro default ($0.16) | Claude Opus 5.5 max ($8.92) → Kimi K3.1 Pro default ($3.02) |
| Research (`gdpval`) | Normal | Claude Code | Claude Sonnet 5.5 max ($6.84) → Claude Sonnet 5.6 max ($4.28) | Claude Opus 5.5 max ($8.92) → Claude Sonnet 5.6 max ($4.28) |
| Research (`gdpval`) | Hard | Any API | Claude Opus 5.5 max ($8.92) → Kimi K3.1 Pro default ($3.02) | Claude Opus 5.5 max ($8.92) → Kimi K3.1 Pro default ($3.02) |
| Research (`gdpval`) | Hard | Claude Code | Claude Opus 5.5 max ($8.92) → - | Claude Opus 5.5 max ($8.92) → Claude Sonnet 5.6 max ($4.28) |
| Reasoning (`arc2`) | Easy | Claude Code | Claude Opus 5.5 medium ($0.39) → Claude Sonnet 5.6 low ($0.15) | Claude Opus 5.5 high ($0.44) → Claude Opus 5.6 max ($0.78) |
| Reasoning (`arc2`) | Normal | Claude Code | Claude Opus 5.5 medium ($0.39) → Claude Sonnet 5.6 high ($0.21) | Claude Opus 5.5 high ($0.44) → Claude Opus 5.6 max ($0.78) |
| Reasoning (`arc2`) | Hard | Any API | GPT-6.2 Astra medium ($0.33) → Claude Opus 5.6 low ($0.22) | unchanged: GPT-6.2 Astra max ($1.01) |
| Reasoning (`arc2`) | Hard | Claude Code | Claude Opus 5.5 high ($0.44) → Claude Opus 5.6 low ($0.22) | Claude Opus 5.5 high ($0.44) → Claude Opus 5.6 max ($0.78) |
| Knowledge work (`gdpval`) | Easy | Any API | unchanged: MiMo-V2.6-Pro default ($0.16) | Claude Opus 5.5 max ($8.92) → Kimi K3.1 Pro default ($3.02) |
| Knowledge work (`gdpval`) | Easy | Claude Code | unchanged: Claude Haiku 5.5 max ($0.88) | Claude Opus 5.5 max ($8.92) → Claude Sonnet 5.6 max ($4.28) |
| Knowledge work (`gdpval`) | Normal | Any API | unchanged: MiMo-V2.6-Pro default ($0.16) | Claude Opus 5.5 max ($8.92) → Kimi K3.1 Pro default ($3.02) |
| Knowledge work (`gdpval`) | Normal | Claude Code | Claude Sonnet 5.5 max ($6.84) → Claude Sonnet 5.6 max ($4.28) | Claude Opus 5.5 max ($8.92) → Claude Sonnet 5.6 max ($4.28) |
| Knowledge work (`gdpval`) | Hard | Any API | Claude Opus 5.5 max ($8.92) → Kimi K3.1 Pro default ($3.02) | Claude Opus 5.5 max ($8.92) → Kimi K3.1 Pro default ($3.02) |
| Knowledge work (`gdpval`) | Hard | Claude Code | Claude Opus 5.5 max ($8.92) → - | Claude Opus 5.5 max ($8.92) → Claude Sonnet 5.6 max ($4.28) |
| Vision (`chart`) | Easy | Any API | Claude Opus 5.5 rung 4 ($0.13) → Claude Sonnet 5.6 rung 1 ($0.01) | GPT-6.2 Sol no tools → Claude Opus 5.6 rung 3 ($0.03) |
| Vision (`chart`) | Easy | Claude Code | Claude Opus 5.5 rung 4 ($0.13) → Claude Sonnet 5.6 rung 1 ($0.01) | Claude Opus 5.5 rung 5 ($0.77) → Claude Opus 5.6 rung 3 ($0.03) |
| Vision (`chart`) | Normal | Any API | - → Claude Sonnet 5.6 rung 1 ($0.01) | GPT-6.2 Sol no tools → Claude Opus 5.6 rung 3 ($0.03) |
| Vision (`chart`) | Normal | Claude Code | - → Claude Sonnet 5.6 rung 1 ($0.01) | Claude Opus 5.5 rung 5 ($0.77) → Claude Opus 5.6 rung 3 ($0.03) |
| Vision (`chart`) | Hard | Any API | - → Claude Opus 5.6 rung 1 ($0.03) | GPT-6.2 Sol no tools → Claude Opus 5.6 rung 3 ($0.03) |
| Vision (`chart`) | Hard | Claude Code | - → Claude Opus 5.6 rung 1 ($0.03) | Claude Opus 5.5 rung 5 ($0.77) → Claude Opus 5.6 rung 3 ($0.03) |
| Computer use (`osw21`) | Easy | Any API | Claude Opus 5.5 medium ($2.06) → Claude Sonnet 5.6 low ($1.11) | Claude Opus 5.5 max ($8.65) → Claude Opus 5.6 max ($8.80) |
| Computer use (`osw21`) | Easy | Claude Code | Claude Opus 5.5 medium ($2.06) → Claude Sonnet 5.6 low ($1.11) | Claude Opus 5.5 max ($8.65) → Claude Opus 5.6 max ($8.80) |
| Computer use (`osw21`) | Normal | Any API | Claude Opus 5.5 high ($2.56) → Claude Sonnet 5.6 low ($1.11) | Claude Opus 5.5 max ($8.65) → Claude Opus 5.6 max ($8.80) |
| Computer use (`osw21`) | Normal | Claude Code | Claude Opus 5.5 high ($2.56) → Claude Sonnet 5.6 low ($1.11) | Claude Opus 5.5 max ($8.65) → Claude Opus 5.6 max ($8.80) |
| Computer use (`osw21`) | Hard | Any API | Claude Opus 5.5 max ($8.65) → Claude Opus 5.6 low ($1.98) | Claude Opus 5.5 max ($8.65) → Claude Opus 5.6 max ($8.80) |
| Computer use (`osw21`) | Hard | Claude Code | Claude Opus 5.5 max ($8.65) → Claude Opus 5.6 low ($1.98) | Claude Opus 5.5 max ($8.65) → Claude Opus 5.6 max ($8.80) |

## Boards without a 5.6 result

Neither model had a row on the following catalogue boards on 22 December 2026.

| Board (catalogue types) | Finding |
| --- | --- |
| Terminal-Bench 4.1, official native agents (`terminal-bench-v4.1-official-native-agents`, Atlas `tb41`) | The [owner's leaderboard data](https://www.tbench.ai/leaderboard) has 74 rows and none for a 5.6 model. Anthropic's own run is recorded on the separate Anthropic-reported type. |
| Terminal-Bench 4.0 (`terminal-bench-v4.0`, `terminal-bench-v4.0-official-native-agents`, Atlas `tb4`) | No 5.6 row in the owner's 4.0 data. |
| Terminal-Bench 2.1 (`terminal-bench-v2.1-official-native-agents`, `terminal-bench-v2.1-aa-intelligence-harness`) | The owner's 2.1 leaderboard data has 22 rows and none for a Claude 5.6 model. |
| AA Intelligence Index v5 and v5.0.2 (Atlas `aa5`, `aa502`), v4.2, v4.3 and v4.3.2, and the Google-reported v5.0.1 type | Artificial Analysis now publishes v5.1 only. The 5.6 results are on the new v5.1 board. |
| AA Coding Agent Index v2.0 and v1.5, and the 9 September snapshot (Atlas `aacode`) | Superseded index versions. The 5.6 results are on v2.1. |
| DeepSWE (`deepswe-v1-aa-harness`, `deepswe-v1.1`, `deepswe-v1.1-datacurve-mini-swe-agent`, Atlas `deepswe`) | The [owner's live data](https://deepswe.datacurve.ai/artifacts/v1.1/leaderboard-live.json) has no 5.6 row. Anthropic writes that it has retired SWE-bench and DeepSWE because of contamination. |
| SWE-bench Verified (`swe-bench-verified-500`) | Anthropic has retired the benchmark; no owner row. |
| OSWorld 2.0 (Atlas `osw2`) | The [XLANG data](https://osworld-v2.xlang.ai/static/data/leaderboard/official-results.json) has no 5.6 row. |
| CyberGym (Atlas `cybergym`) | The [owner data](https://www.cybergym.io/assets/data/cybergym.json) has no 5.6 submission. |
| Text Arena (Atlas `arena`) | The latest [publisher dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) snapshot is dated 18 December 2026, before the release. |
| ExtractBench Pro, perfect documents and value F1 (Atlas `xpro`, `xf1`) | The [publisher CSV](https://github.com/run-llama/ExtractBench/blob/main/leaderboard-pro.csv) has no 5.6 row. |
| Vals AI MMMU (parked `mmmu`) | The [Vals AI MMMU address](https://www.vals.ai/benchmarks/mmmu) now serves MMMU Pro, a different test, and the [Opus 5.6 model page](https://www.vals.ai/models/anthropic_claude-opus-5-6) lists no MMMU result. |
| ARC-AGI-2 dated snapshot (`arc-agi-2-v2-semi-private-2026-11-17`) | A fixed 17 November snapshot. The 5.6 ARC rows are on the Atlas ARC-AGI-2 board. |
| SWE Atlas QnA, Test Writing and Refactoring (Scale, three types) | The [Scale leaderboard](https://labs.scale.com/leaderboard/sweatlas-qna) has no 5.6 row. |
| CodeRabbit reviews (twelve types) and CodeReviewBench light-v1 (two types) | Each CodeRabbit type is a dated article about other models. [CodeReviewBench](https://www.codereviewbench.com/) has no 5.6 row. |
| Token Economy controlled setups (`token-economy-controlled-setups-v1`) | Own measurements; the card rules out new runs. |
| Terminal-Bench 4.1 and Intelligence Index, Google-reported (two types) | Google's Neon reports; not applicable to Claude models. |

The Atlas board for the AA Intelligence Index v5.1 also lacks several models that Artificial Analysis has not yet re-run on v5.1 or does not list on its leaderboard, among them GPT-6.2 Astra, Gemini 3.8 Flash, DeepSeek V4.1 Flash and GLM-5.3.

## Method notes

- Owner data came from the publishers' JSON payloads or embedded page data, matched by the evaluator's configuration ID where an earlier row had one. Each row's excerpt quotes the source record.
- Chart reads use the axis ticks of the system card figures, rendered at 220 to 260 dpi. The four max-effort reads agree with the system card text to 0.1 point. In Figure 8.13.3.B the Opus 5.5 max point reads $8.60 against $8.65 from the Fable 5.2 card.
- Vals AI publishes its own Terminal-Bench 4.1 run of Opus 5.6, 67.17% ± 5.26 at $2.56 per test. The catalogue has no Vals AI board, so the run is recorded here only.
- `BENCHMARK_AS_OF_UTC` in `scripts/generate-website-data.py` moves from 13 to 22 December 2026, so the benchmark explorer and the models page include the Anthropic-reported Terminal-Bench rows.
