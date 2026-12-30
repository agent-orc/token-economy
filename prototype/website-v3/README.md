# Approved design: router, criteria and library page

Static design source for the implementation cards. It is not deployed. Open `site/index.html` in a browser; it needs no build and no network.

It starts from the website on `main`. The scripts are plain scripts here, because the page has to open from disk. On `main` they are modules with content hashes.

| File | Content |
| --- | --- |
| `site/route-core.js` | The rules: five criteria with points, four bands with targets, six signals, choice of the setting. The C# library must give the same results. |
| `site/examples.js` | Six example tasks, each with a real answer of Claude Haiku 5.5 at low effort from 30 December 2026, and the prompt (`window.RUBRIC`). `WORKLIST` stands for the list of work ids with their labels. |
| `site/router.js` | The view `#router` with the tabs Try it, Criteria, Architecture and Evidence. |
| `site/library.js` | The view `#library`. It replaces `library.html` and the view Guides. |
| `site/v3.css` | Styles of the new views and corrections to the filter rows. |
| `site/app.js`, `site/ui.js`, `site/pages.js` | Changed navigation, forwards of old view names; the views Task routes and Guides are gone. |
| `site/data.js`, `site/selection.js` | A sample of the generated data and a copy of the finder rules. Do not copy them to `main`. |

Views: `#router`, `#router?ex=<id>`, `#router?ex=own`, `#router?tab=criteria`, `#router?tab=architecture`, `#router?tab=evidence`, `#library`, `#library?call=cost|route|model`.
