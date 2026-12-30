using System.Text.Json;

namespace TokenEconomy;

internal sealed record FinderPolicy(FinderTask[] Tasks, Dictionary<string, FinderBoard> Boards)
{
    internal static FinderPolicy Default { get; } = Load<FinderPolicy>("finder-policy");

    internal static T Load<T>(string name)
    {
        using var stream = typeof(FinderPolicy).Assembly.GetManifestResourceStream($"TokenEconomy.catalog.{name}.json")
            ?? throw new InvalidOperationException($"Missing embedded {name}.");
        return JsonSerializer.Deserialize<T>(stream, JsonSerializerOptions.Web)
            ?? throw new InvalidOperationException($"Empty embedded {name}.");
    }
}

internal sealed record FinderTask(string Id, string Label, string Board);

internal sealed record FinderBoard(string Cost, decimal? PagesPerAttempt)
{
    internal decimal? TaskCost(BenchmarkRow row) => Cost switch
    {
        "publishedTask" => row.Price,
        "perAttempt" when row.Score is > 0 and <= 100 => row.Price * (PagesPerAttempt ?? 1) / (row.Score / 100),
        "perAttempt" or "unavailable" => null,
        _ => throw new InvalidOperationException($"Unknown finder cost unit '{Cost}'."),
    };
}

internal sealed record RoutingCatalogue(
    DateOnly PricesAsOf,
    Dictionary<string, CatalogueModel> Models,
    Dictionary<string, string> Successors,
    Dictionary<string, RoutingBoard> Boards)
{
    internal static RoutingCatalogue Default { get; } = FinderPolicy.Load<RoutingCatalogue>("routing-benchmarks");

    internal BenchmarkRow[] Settings(RoutingBoard board, DateOnly day)
    {
        var rows = board.Rows.Where(row => Models[row.Model].Rel <= day).ToArray();
        // Apply the finder's board succession rule only after the release cutoff.
        var best = rows.Where(row => Models[row.Model].Accessible)
            .GroupBy(row => row.Model).ToDictionary(group => group.Key, group => group.Max(row => row.Score));
        return rows.Where(row => row.ScoreOnly || !Successors.TryGetValue(row.Model, out var next)
            || !best.TryGetValue(next, out var successor) || successor < best.GetValueOrDefault(row.Model)).ToArray();
    }
}

internal sealed record CatalogueModel(
    string Id, string Vendor, decimal? Out, DateOnly? Rel, bool Restricted, bool Test)
{
    internal bool Accessible => !Restricted && !Test;
}

internal sealed record RoutingBoard(DateOnly Date, BenchmarkRow[] Rows);
internal sealed record BenchmarkRow(
    string Id, string Model, string Effort, decimal Score, decimal? Price, bool ScoreOnly);
