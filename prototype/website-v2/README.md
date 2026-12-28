# Website with the finder first and a 3D view: design source

This folder is the reviewed design for the new Token Economy website. It is a source for the implementation, not a page that is deployed. The Owner approved it on 29 December 2026.

- `site/`: the complete page as static files without dependencies. Open `site/index.html` through any static server.
- `site/data.js`: a sample from 29 December 2026. The implementation must generate this content from the catalogue.
- `build-data.py`: reference mapping from `website/data` and `website/finder/policy.json` to `data.js`. The version in this folder contains no results that are missing in the catalogue, so its output differs from the sample until the Claude 5.6 results are added.

## Views

`#finder` (start), `#explore`, `#models`, `#model?id=…`, `#prices`, `#how`, `#compare`, `#cost`, `#coverage`, `#routes`, `#guides`.

## Files

| File | Content |
| --- | --- |
| `core.js` | Calculation: ranking, target, cost per solved task, comparison |
| `ui.js` | Lab icons, chips, address, pinned settings |
| `space.js`, `explore.js` | 3D view on a canvas and its controls |
| `finder.js`, `learn.js`, `pages.js` | The other views |
| `app.js` | Navigation, routing, quick search |
| `page.css`, `v2.css` | Tokens and layout |

## Expected values with the sample data

- Compare on `aacode21`: GPT-6.2 Sol high against GPT-6.3 Astra `ultra` gives the ratio 8.113 and the status `nearest_measured` with the effort `max`.
- Finder, "Feature work", normal target: bar 63.27, then Claude Sonnet 5.6 $7.30, GPT-6.3 Astra $7.35, Claude Opus 5.6 $16.03.
- "How it works", first example: $1.72 per solved task.
- Each of the ten exercises has exactly one right answer.
