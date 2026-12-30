/* Library: replaces library.html and the Guides page */
(() => {
  'use strict';
  const { $, $$, esc } = U;
  const INSTALL = 'dotnet add package TokenEconomy --version 0.6.0',
    SITE = 'https://agent-orchestrator.dev/token-economy/';
  const CALLS = [
    {
      id: 'cost', t: 'Cost of a run', what: 'Prices the tokens of a run with the rate that applied when it started. An unknown model returns no total, never $0.',
      code: `CostBreakdown cost = ModelPriceCatalog.Default.ComputeCost(
    KnownModels.ClaudeSonnet56,
    new TokenUsage(Input: 1_000_000, Output: 200_000),
    new DateTime(2026, 12, 22, 0, 0, 0, DateTimeKind.Utc));

Console.WriteLine(cost.HasPrice
    ? $"{cost.Total:F2} {cost.Currency}"
    : cost.Status);`,
      out: '4.00 USD', link: ['Fields and error cases', 'api/#costs'],
    },
    {
      id: 'route', t: 'Route a task', what: 'Picks the cheapest setting that is good enough for the task, or tells you to wait. The Router page runs the same rules.',
      code: `RoutingAssessment assessment = RoutingAssessment.Parse(answer, task);

ModelRoutingResult route = ModelRouter.Default.Route(
    assessment, capacity, DateTime.UtcNow);

Console.WriteLine(route.SelectedRoute is { } s
    ? $"{s.ModelId}, {s.ThinkingLevel}"
    : route.FallbackOrWaitReason);`,
      out: 'claude-opus-5-6, low', link: ['Try the router', '#router'],
    },
    {
      id: 'model', t: 'Check one model', what: 'Tells you how well a model you name fits a kind of task, and which effort to start with.',
      code: `ModelSuggestion? fit = ModelEfficiencyMatrix.Default.EvaluateModel(
    KnownModels.ClaudeSonnet56,
    TaskClass.Feature,
    BudgetPressure.Tight,
    new DateTime(2026, 12, 22, 0, 0, 0, DateTimeKind.Utc));

Console.WriteLine($"{fit?.Suitability}, {fit?.SuggestedEffort}");`,
      out: 'Capable, Medium', link: ['Fields and null cases', 'api/#suggest'],
    },
  ];
  const LINKS = [
    ['Reference', [['C# reference', 'All public types', SITE + 'api/'], ['Source code', 'GitHub, Apache-2.0', 'https://github.com/agent-orc/token-economy'], ['Changelog', 'What changed in each version', 'https://github.com/agent-orc/token-economy/blob/main/CHANGELOG.md']]],
    ['Research', [['Code review', 'Found bugs, false alarms and cost', SITE + 'code-review/'], ['Writing samples', 'The same text by several models, in two languages', SITE + 'human-friendly-language/'], ['Our own test runs', 'Raw values of every run', SITE + 'benchmarks/']]],
  ];
  U.VIEWS.library = (p) => {
    const c = CALLS.find((x) => x.id === p.call) || CALLS[0];
    return {
      title: 'Library',
      html: `<div class="exhead"><div><h1>Library</h1><p class="lead">A .NET package with prices, benchmark results and the router. It has no dependencies and makes no network calls.</p></div>${U.fresh}</div>
      <section class="card inst"><div><h2>Install</h2><p class="small">Needs .NET 10</p></div><pre tabindex="0">${esc(INSTALL)}</pre><button type="button" class="btn main" id="ci">Copy</button></section>
      <section class="card"><div class="cardhead"><h2>Three calls</h2><div class="seg" role="group" aria-label="Call">${CALLS.map((x) => `<button type="button" data-call="${x.id}" aria-pressed="${x === c}">${x.t}</button>`).join('')}</div></div>
      <p class="calltext">${c.what}</p><div class="callg"><pre tabindex="0">${U.cs('using TokenEconomy;\n\n' + c.code)}</pre><div><span class="lab">Output</span><pre class="out" tabindex="0">${esc(c.out)}</pre><p class="pgap"><a href="${c.link[1].startsWith('#') ? c.link[1] : SITE + c.link[1]}">${c.link[0]}</a></p></div></div></section>
      <div class="two">${LINKS.map(([t, l]) => `<section class="card"><div class="cardhead"><h2>${t}</h2></div><ul class="links">${l.map(([a, d, h]) => `<li><a href="${h}">${a}</a><span>${d}</span></li>`).join('')}</ul></section>`).join('')}</div>`,
      wire() {
        $('#ci').onclick = () => U.copy(INSTALL, 'Command');
        $$('[data-call]').forEach((b) => (b.onclick = () => U.go('library', { call: b.dataset.call }, true)));
      },
    };
  };
})();
