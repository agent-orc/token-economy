#:project ../src/TokenEconomy/TokenEconomy.csproj
#:property PublishAot=false

using System.Globalization;
using System.Text.Json;
using TokenEconomy;

// Expected values come exclusively from the library. Mixes with zero output or zero
// fresh input also isolate individual rates and the missing-cache-rate fallback.
var catalog = ModelPriceCatalog.Default;
var at = DateTime.UtcNow;
var fixtures = new List<object>();
foreach (var listing in catalog.Listings)
{
    var model = listing.ModelId;
    if (model.StartsWith("gpt-5", StringComparison.OrdinalIgnoreCase)) continue;
    var price = catalog.ResolvePrice(model, at).Price;
    if (price is null) continue;

    void Add(long tasks, long input, long output, decimal cached, long? prompt = null)
    {
        var hits = (long)Math.Round(input * cached / 100m, MidpointRounding.AwayFromZero);
        var usage = new TokenUsage(input - hits, output, hits, PromptTokens: prompt ?? input);
        var cost = catalog.ComputeCost(model, usage, at);
        var monthly = (cost.Total ?? throw new InvalidOperationException(model)) * tasks;
        fixtures.Add(new { model, workload = new { tasks, input, output, cached, prompt },
            expected = monthly.ToString("0.############################", CultureInfo.InvariantCulture) });
    }

    Add(100, 100000, 10000, 0);
    Add(7, 0, 3, 0);
    Add(19, 17, 0, 100);
    Add(123, 12345, 37, 12.34m);
    Add(1, 1, 0, 50);
    Add(0, 1000, 250, 50);
    Add(1000000000, 999999999, 987654321, 99.99m);
    foreach (var tier in price.PromptSizeTiers)
    {
        Add(31, 4000000, 30000, 82.75m, tier.MinPromptTokens - 1);
        Add(31, 4000000, 30000, 82.75m, tier.MinPromptTokens);
    }
}
File.WriteAllText(args.Single(), JsonSerializer.Serialize(new { at, fixtures }));
