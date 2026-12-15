---
tags: [token-economy, ui-ux, guideline, accessibility, evidence, decision]
taggingStatus: tagged
---

# Token Economy website direction

Start with a decision a reader can make from measured data. Put a model’s setting, the cost unit and the evidence beside the result. Keep the library guide one click away.

## What the audit found

On 9 December 2026 the homepage opened with two September announcements. The catalogue had been verified on 17 November and the routing policy revised on 8 December. At 1,280 px the page was 12,961 px tall, and at 390 px it reached 17,382 px. The text hero sent readers elsewhere for the chart. The documentation-style landing page and the cobalt band and dark plot on Cost Frontier gave the two routes different identities.

The same current-page selector styled both menu links and the product wordmark. The model matrix, full examples and run arithmetic also loaded before readers had asked for library detail. Moving them together preserves existing explanations and deep links. Benchmark dates and catalogue verification dates describe different checks and need separate labels.

## Patterns to carry forward

| Reference | What works there | Decision here |
| --- | --- | --- |
| [Artificial Analysis](https://artificialanalysis.ai/) | Cost per task beside a named intelligence or agent benchmark | Put the score and actual spend on perpendicular axes. Keep model settings visible. |
| [Epoch AI Data Hub](https://epoch.ai/data) | Quiet plots with an obvious path to the data | Keep a dated source, method and JSON download at the chart edge. |
| [Our World in Data Grapher](https://ourworldindata.org/grapher/life-expectancy) | Readers can inspect the values behind a visual | Give Chart and Table the same benchmark selection, units and source rows. |
| [OpenRouter](https://openrouter.ai/models) | Compact model lists respond quickly to a change in selection | Show the cheapest qualifying setting for each work type alongside a native benchmark selector. |
| [Stripe Docs](https://docs.stripe.com/api) | A small code example leads into the API contract | Keep the install command and a complete cost call together. Link to input and return details. |

## Visual and data rules

Use the system sans for reading and system monospace for scales, settings, dates and code. Use 13 px for supporting text, 16 px for prose, 18 px for the lead, 23–32 px for section titles and 34–68 px for the display title. Let text grow and wrap. Use a 4, 8, 12, 16, 24, 32, 48 px spacing scale and 6 or 12 px corner radii.

A cobalt masthead identifies the product. A navy plot keeps measurements distinct from the surrounding white cards on cool grey paper. Night mode uses slate cards, lighter ink and a deeper blue band. Keep links underlined in prose and give every interactive control a visible focus outline. Keep the product name on a transparent surface.

Use one y-axis in the board’s native score units. On task-success boards, show USD per solved task on a labelled logarithmic x-axis. Divide spend per trial by its success fraction. Keep the published unit and explain the evidence gap on other boards. Connect the generally available, non-dominated settings. Mark the cheapest setting reaching 90% of the best observed score on that board, following the Atlas comparison. Local routing qualification requires separate evidence.

Assign series in stable blue, orange, aqua and yellow slots from the validated palette. The dark theme selects its own four swatches. Supply shape keys, a line key and up to four direct labels. Use neutral ink for labels and tooltips. Pointer and keyboard access expose model, setting, score and cost. Preserve unknown costs as gaps. Compare scores only within the same benchmark.
