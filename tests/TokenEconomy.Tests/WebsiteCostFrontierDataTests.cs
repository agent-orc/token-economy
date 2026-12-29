using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using TokenEconomy;
using Xunit;

namespace TokenEconomy.Tests;

public class WebsiteCostFrontierDataTests
{
    [Fact]
    [Trait("Category", "Guard")]
    public void PriceHistoryCopiesCatalogPeriodsAndProvenance()
    {
        using var catalog = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(
            RepositoryRoot(), "src", "TokenEconomy", "catalog", "model-prices.json")));
        using var website = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(
            RepositoryRoot(), "website", "data", "price-history.json")));
        var source = catalog.RootElement.EnumerateArray()
            .Where(model => !model.GetProperty("modelId").GetString()!.StartsWith("gpt-5", StringComparison.OrdinalIgnoreCase))
            .ToDictionary(model => model.GetProperty("modelId").GetString()!);
        var projected = website.RootElement.GetProperty("models").EnumerateArray().ToArray();
        Assert.Equal(source.Count, projected.Length);
        foreach (var model in projected)
        {
            var id = model.GetProperty("modelId").GetString()!;
            Assert.True(source.TryGetValue(id, out var listing), $"Unexpected price-history model: {id}");
            Assert.True(JsonElement.DeepEquals(listing.GetProperty("history"), model.GetProperty("history")),
                $"Price periods or provenance drifted for {id}");
        }
    }

    [Fact]
    [Trait("Category", "Guard")]
    public void FrontierCatalogHasNoPlaceholderModelsOrDuplicateObservations()
    {
        using var document = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(
            RepositoryRoot(), "src", "TokenEconomy", "catalog", "benchmark-results.json")));
        var rows = document.RootElement.GetProperty("records").EnumerateArray()
            .Where(row => row.GetProperty("benchmarkTypeId").GetString()!.StartsWith("cost-frontier-", StringComparison.Ordinal))
            .ToArray();
        using var metadata = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(
            RepositoryRoot(), "src", "TokenEconomy", "catalog", "cost-frontier-metadata.json")));
        // The generator checks the metadata selection. These assertions check source evidence.
        Assert.DoesNotContain(metadata.RootElement.EnumerateObject(), property =>
            property.Name.Length > 0 && char.IsUpper(property.Name[0]));
        var external = metadata.RootElement.GetProperty("externalModels");
        foreach (var (model, vendor) in new Dictionary<string, string>
        {
            ["grok-4.7"] = "xai", ["ds-4.1f"] = "deepseek", ["qwen-3.8"] = "alibaba",
            ["kimi-3.1"] = "moonshot", ["glm-5.3"] = "zai", ["mimo-p"] = "xiaomi",
            ["mistral-4"] = "mistral",
        })
            Assert.Equal(vendor, external.GetProperty(model).GetProperty("vendor").GetString());
        Assert.DoesNotContain(rows, row => row.GetProperty("modelId").GetString() == "unpriced-score-only");
        var observations = rows.Select(row => string.Join('|',
            row.GetProperty("benchmarkTypeId").GetString(), row.GetProperty("modelId").GetString(),
            row.GetProperty("reasoningEffort").GetString(), row.GetProperty("score").GetRawText(),
            row.TryGetProperty("settingLabel", out var setting) ? setting.GetString() : null,
            row.TryGetProperty("costSource", out var source) ? source.GetString() : null,
            row.GetProperty("sourceUrl").GetString(),
            row.TryGetProperty("secondaryMetrics", out var metrics) ? metrics.GetRawText() : null));
        Assert.Equal(rows.Length, observations.Distinct(StringComparer.Ordinal).Count());
        var sourcedRuns = rows.Select(row => string.Join('|',
            row.GetProperty("benchmarkTypeId").GetString(), row.GetProperty("modelId").GetString(),
            row.TryGetProperty("settingLabel", out var setting) ? setting.GetString() : row.GetProperty("reasoningEffort").GetString(),
            row.GetProperty("sourceUrl").GetString(), row.GetProperty("publishedAt").GetString()));
        Assert.Equal(rows.Length, sourcedRuns.Distinct(StringComparer.Ordinal).Count());
        Assert.Equal(rows.Length, rows.Select(row => (
            row.GetProperty("benchmarkTypeId").GetString(), row.GetProperty("evidenceExcerpt").GetString()))
            .Distinct().Count());
        Assert.DoesNotContain(rows, row => row.GetProperty("evidenceExcerpt").GetString()!.Contains("Sorry, you have been blocked", StringComparison.Ordinal));
        Assert.DoesNotContain(rows, row => row.GetProperty("evidenceExcerpt").GetString()!.Contains("VIEW BRAND KIT", StringComparison.Ordinal));
        Assert.DoesNotContain(rows, row => row.GetProperty("evidenceExcerpt").GetString()!.Contains("TERMINAL-BENCH RUN BENCHMARKS BLOG", StringComparison.Ordinal));
        Assert.All(rows.Where(row => row.GetProperty("costSource").GetString() == "chartRead"), row =>
        {
            var excerpt = row.GetProperty("evidenceExcerpt").GetString()!;
            Assert.Contains(row.GetProperty("modelId").GetString()!, excerpt, StringComparison.Ordinal);
            Assert.Contains(row.GetProperty("settingLabel").GetString()!, excerpt, StringComparison.Ordinal);
            Assert.Contains(row.GetProperty("score").GetRawText(), excerpt, StringComparison.Ordinal);
        });
        var astra = Assert.Single(rows, row => row.GetProperty("id").GetString() == "cf-exploit-001");
        Assert.Equal("https://openai.com/index/gpt-6-astra/", astra.GetProperty("sourceUrl").GetString());
        Assert.Contains("100%", astra.GetProperty("evidenceExcerpt").GetString());
        var arcRows = rows.Where(row => row.GetProperty("benchmarkTypeId").GetString() == "cost-frontier-arc2").ToArray();
        Assert.True(arcRows.Length > 53);
        Assert.Equal(4, arcRows.Count(row => row.GetProperty("modelId").GetString() == KnownModels.Gemini4Neon.Value));
        Assert.Equal(5, arcRows.Count(row => row.GetProperty("modelId").GetString() == "gpt-6.2-sol"));
        Assert.All(arcRows, row =>
        {
            using var source = JsonDocument.Parse(row.GetProperty("evidenceExcerpt").GetString()!);
            var excerpt = source.RootElement;
            Assert.Equal("v2_Semi_Private", excerpt.GetProperty("datasetId").GetString());
            Assert.InRange(Math.Abs(row.GetProperty("score").GetDecimal()
                - excerpt.GetProperty("score").GetDecimal() * 100m), 0m, 0.05m);
            Assert.Equal(row.GetProperty("secondaryMetrics").GetProperty("costPerTaskUsd").GetDecimal(),
                decimal.Round(excerpt.GetProperty("costPerTask").GetDecimal(), 4));
            Assert.Contains(row.GetProperty("modelId").GetString()!.Replace('.', '-'),
                excerpt.GetProperty("modelId").GetString()!, StringComparison.Ordinal);
        });
        var extractRows = rows.Where(row => row.GetProperty("benchmarkTypeId").GetString()
            is "cost-frontier-xpro" or "cost-frontier-xf1").ToArray();
        Assert.Equal(2, extractRows.Count(row => row.GetProperty("modelId").GetString() == "gemini-4-hydrogen"));
        Assert.All(extractRows, row =>
        {
            var sourceUrl = row.GetProperty("sourceUrl").GetString()!;
            var updatedCsv = row.GetProperty("modelId").GetString() == "gemini-4-hydrogen";
            var commit = updatedCsv ? "66718ead242385ef25e54e792b2ed1956f465d38" : "21535d9efe80b95fc5d5fbf8edfca7e4a40d39d9";
            Assert.Equal($"https://github.com/run-llama/ExtractBench/blob/{commit}/leaderboard-pro.csv", sourceUrl);
            Assert.Equal("publishedData", row.GetProperty("retrievalMethod").GetString());
            var source = row.GetProperty("evidenceExcerpt").GetString()!.Split(',');
            Assert.Equal("all", source[updatedCsv ? 5 : 2]);
            var perfect = row.GetProperty("benchmarkTypeId").GetString() == "cost-frontier-xpro";
            var scoreColumn = (updatedCsv ? 8 : 5) + (perfect ? 0 : 1);
            Assert.Equal(row.GetProperty("score").GetDecimal(),
                decimal.Parse(source[scoreColumn], CultureInfo.InvariantCulture));
            var cost = decimal.Parse(source[updatedCsv ? 12 : 9], CultureInfo.InvariantCulture);
            Assert.Equal(updatedCsv ? cost : decimal.Round(cost, 4),
                row.GetProperty("secondaryMetrics").GetProperty("costPerTaskUsd").GetDecimal());
        });
        foreach (var metric in new[] { "xpro", "xf1" })
        {
            var terra = extractRows.Where(row => row.GetProperty("benchmarkTypeId").GetString() == "cost-frontier-" + metric
                && row.GetProperty("modelId").GetString() == "gpt-6.1-terra").ToArray();
            Assert.Equal(["Codex low", "Codex medium"],
                terra.Select(row => row.GetProperty("settingLabel").GetString()).Order(StringComparer.Ordinal));
            Assert.All(terra, row => Assert.Contains(row.GetProperty("reasoningEffort").GetString()!,
                row.GetProperty("evidenceExcerpt").GetString()!, StringComparison.OrdinalIgnoreCase));
        }
        var presenc = Assert.Single(rows, row => row.GetProperty("id").GetString() == "cf-osw2-gap-001");
        Assert.Contains("GPT-6 Astra | 72.6%", presenc.GetProperty("evidenceExcerpt").GetString());
        var sol = Assert.Single(rows, row => row.GetProperty("id").GetString() == "cf-scoreonly-osw2-002");
        Assert.Contains("GPT-6.1 Sol 71.4%", sol.GetProperty("evidenceExcerpt").GetString());
        using var types = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(
            RepositoryRoot(), "src", "TokenEconomy", "catalog", "benchmark-types.json")));
        foreach (var type in types.RootElement.GetProperty("records").EnumerateArray()
            .Where(type => type.GetProperty("id").GetString() is "cost-frontier-arena" or "cost-frontier-gdpval"))
        {
            var highest = rows.Where(row => row.GetProperty("benchmarkTypeId").GetString() == type.GetProperty("id").GetString())
                .Max(row => row.GetProperty("score").GetDecimal());
            Assert.True(type.GetProperty("maximumScore").GetDecimal() > highest);
        }
    }

    [Fact]
    public void ChartReadCostsNeverAppearAsPublishedMeasurements()
    {
        var matrix = ModelBenchmarkMatrix.Default.Build("cost-frontier-osw2",
            new BenchmarkTokenAssumption(100_000, 10_000), null,
            new DateTime(2026, 11, 1, 0, 0, 0, DateTimeKind.Utc));
        var chartReadCells = matrix.Cells.Where(cell => cell.CostBasis == BenchmarkCostBasis.ChartRead).ToArray();
        Assert.NotEmpty(chartReadCells);
        Assert.All(chartReadCells, cell =>
        {
            Assert.Null(cell.PublishedCostPerTaskUsd);
            Assert.NotNull(cell.ChartReadCostPerTaskUsd);
        });
        Assert.All(matrix.Cells, cell => Assert.True(
            cell.CostBasis is BenchmarkCostBasis.ChartRead or BenchmarkCostBasis.Unavailable));
    }

    [Fact]
    public void ScoreOnlyRowsRemainUnpricedInTheGeneratedExplorer()
    {
        using var document = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(
            RepositoryRoot(), "website", "data", "cost-frontier.json")));
        var benchmark = document.RootElement.GetProperty("benchmarks").GetProperty("aacode");
        Assert.Contains(benchmark.GetProperty("noCost").EnumerateArray(),
            row => row[0].GetString() == "GPT-6.1 Terra" && row[1].GetDecimal() == 48m);
        // Fable 5.1 is superseded: its score-only row stays in the catalogue and leaves the page.
        Assert.DoesNotContain(benchmark.GetProperty("noCost").EnumerateArray(),
            row => row[0].GetString()!.Contains("Fable 5.1", StringComparison.Ordinal));
        Assert.All(benchmark.GetProperty("scoreOnlyEvidence").EnumerateArray(),
            row => Assert.Equal("unavailable", row.GetProperty("costSource").GetString()));
        Assert.DoesNotContain(document.RootElement.GetProperty("benchmarks").GetProperty("osw2")
            .GetProperty("noCost").EnumerateArray(),
            row => row[0].GetString()!.Contains("Haiku 5.5", StringComparison.Ordinal));
    }

    [Fact]
    public void PublishedExplorerKeepsProvenanceAndCatalogPricesSeparate()
    {
        using var document = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(
            RepositoryRoot(), "website", "data", "cost-frontier.json")));
        var root = document.RootElement;
        var models = root.GetProperty("models");
        var ids = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(
            RepositoryRoot(), "src", "TokenEconomy", "catalog", "cost-frontier-metadata.json")))
            .RootElement.GetProperty("modelIds").Clone();
        foreach (var model in models.EnumerateObject())
            Assert.Equal(ids.GetProperty(model.Name).GetString(), root.GetProperty("modelIds").GetProperty(model.Name).GetString());
        using var results = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(
            RepositoryRoot(), "src", "TokenEconomy", "catalog", "benchmark-results.json")));
        var observations = results.RootElement.GetProperty("records").EnumerateArray()
            .ToDictionary(record => record.GetProperty("id").GetString()!);
        var asOfDate = DateOnly.Parse(root.GetProperty("asOf").GetString()!, CultureInfo.InvariantCulture);
        var asOf = asOfDate.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        Assert.Equal(8, root.GetProperty("categories").GetArrayLength());
        Assert.Equal(16, root.GetProperty("insights").GetArrayLength());
        Assert.Equal(10, root.GetProperty("missions").GetArrayLength());
        Assert.Equal(2, root.GetProperty("missions").EnumerateArray()
            .Count(item => item.TryGetProperty("check", out var check) && check.GetBoolean()));
        Assert.Equal(23, root.GetProperty("releases").GetArrayLength());
        Assert.False(root.GetProperty("restricted").TryGetProperty("carbon", out _));
        Assert.Contains(root.GetProperty("benchmarks").GetProperty("arena").GetProperty("noCost").EnumerateArray(),
            row => row[0].GetString()!.Contains("Gemini 4 Neon", StringComparison.Ordinal));

        var estimatedWithCatalogPrice = 0;
        foreach (var benchmark in root.GetProperty("benchmarks").EnumerateObject())
        {
            var value = benchmark.Value;
            foreach (var fact in value.GetProperty("scoreOnlyEvidence").EnumerateArray())
            {
                AssertEvidenceAge(fact, asOfDate);
                var observation = observations[fact.GetProperty("id").GetString()!];
                Assert.Equal(observation.GetProperty("modelId").GetString(), fact.GetProperty("modelId").GetString());
                Assert.Equal(observation.TryGetProperty("settingLabel", out var setting)
                    ? setting.GetString() : observation.GetProperty("reasoningEffort").GetString(), fact.GetProperty("setting").GetString());
            }
            var rows = value.GetProperty("rows").EnumerateArray().ToArray();
            var evidence = value.GetProperty("evidence").EnumerateArray().ToArray();
            Assert.Equal(rows.Length, evidence.Length);
            for (var index = 0; index < rows.Length; index++)
            {
                var row = rows[index];
                var fact = evidence[index];
                AssertEvidenceAge(fact, asOfDate);
                var costSource = fact.GetProperty("costSource").GetString();
                Assert.StartsWith("http", fact.GetProperty("sourceUrl").GetString()!);
                                var originalExcerpt = observations[fact.GetProperty("id").GetString()!].GetProperty("evidenceExcerpt").GetString()!;
                Assert.Equal(originalExcerpt.Contains("gpt-5", StringComparison.OrdinalIgnoreCase) ? null : originalExcerpt,
                    fact.GetProperty("evidenceExcerpt").GetString());
                if (costSource != "estimated")
                {
                    Assert.Equal(4, row.GetArrayLength());
                    continue;
                }
                Assert.Equal(3, row.GetArrayLength());
                var shortId = row[0].GetString()!;
                var catalogId = ids.GetProperty(shortId).GetString()!;
                var price = ModelPriceCatalog.Default.ResolvePrice(catalogId, asOf);
                if (price.Price is null) continue;
                var usage = new TokenUsage(100_000, 10_000, PromptTokens: 100_000);
                var cost = ModelPriceCatalog.Default.ComputeCost(catalogId, usage, asOf);
                Assert.True(cost.HasPrice);
                var displayed = models.GetProperty(shortId);
                var reconstructed = (displayed[2].GetDecimal() * 100_000m + displayed[3].GetDecimal() * 10_000m) / 1_000_000m;
                Assert.Equal(reconstructed, cost.Total!.Value);
                estimatedWithCatalogPrice++;
            }
        }
        // Superseded Fable 5.1 and GPT-6 Astra rows left the page on 27 Nov 2026, so fewer estimated rows remain.
        Assert.True(estimatedWithCatalogPrice >= 15);
        AssertSpot(root, "aa5", "opus-5.5", "max", 58m, 10.04m);
        AssertSpot(root, "aa5", "sol-6.1", "max", 55m, 1.27m);
        AssertSpot(root, "deepswe", "flash-3.8", "high", 74m, 2.36m);
        AssertSpot(root, "tb4", "sol-6.1", "max", 58.18m, 1.92m);
        AssertSpot(root, "tb4", "opus-5.5", "max", 64.85m, 14.30m);
        AssertSpot(root, "arc2", "sol-6.2", "max", 85.833333333m, 0.2611m);
        AssertSpot(root, "aacode", "opus-5.5", "max", 62m, 11.42m);
        AssertSpot(root, "tb41", "opus-5.6", "max", 70.3m, 11.270757576m);
        AssertSpot(root, "tb41", "sonnet-5.6", "max", 69.39m, 5.063636364m);
        AssertSpot(root, "tb41", "fable-5.2", "max", 65.76m, 49.978060606m);
        AssertSpot(root, "tb41", "sol-6.2", "max", 61.52m, 1.058060606m);
        AssertSpot(root, "tb41", "neon", "xhigh", 61.21m, 5.824969697m);
        AssertSpot(root, "tb41", "astra-6.3", "max", 68.18m, 5.009151515m);
        AssertSpot(root, "aa502", "neon", "xhigh", 61.549764291m, 6.444838101m);
        AssertSpot(root, "aa502", "astra-6.2", "max", 62.18930411m, 3.997906157m);
        AssertSpot(root, "aa502", "astra-6.3", "max", 64.030139566m, 6.130935593m);
        AssertSpot(root, "aacode21", "neon", "xhigh", 58.639559303m, 6.860329686m);
        AssertSpot(root, "xf1", "hydrogen", "Gemini CLI high", 63.88m, 0.438907m);
        AssertSpot(root, "osw21", "fable-5.2", "max", 89.3m, 24.6m);
    }

    [Fact]
    public void SupersededModelsCannotReachAnyBenchmarkOrMission()
    {
        using var document = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(
            RepositoryRoot(), "website", "data", "cost-frontier.json")));
        var root = document.RootElement;
        var current = root.GetProperty("current").EnumerateArray().Select(value => value.GetString()!).ToHashSet();
        var models = root.GetProperty("models").EnumerateObject().Select(value => value.Name).ToHashSet();
        using var metadata = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(
            RepositoryRoot(), "src", "TokenEconomy", "catalog", "cost-frontier-metadata.json")));
        var predecessors = metadata.RootElement.GetProperty("boardSuccessors").EnumerateObject()
            .ToDictionary(item => item.Name, item => item.Value.GetString()!);
        Assert.Equal(current.Order(), models.Except(predecessors.Keys).Order());
        Assert.DoesNotContain(root.GetProperty("modelIds").EnumerateObject(),
            item => Regex.IsMatch(item.Value.GetString()!, @"^gpt-5(?:[.-]|$)"));
        using var prices = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(
            RepositoryRoot(), "src", "TokenEconomy", "catalog", "model-prices.json")));
        var used = new HashSet<string>();
        foreach (var benchmark in root.GetProperty("benchmarks").EnumerateObject())
        {
            var priced = benchmark.Value.GetProperty("rows").EnumerateArray()
                .Select(row => (Model: row[0].GetString()!, Score: row[2].GetDouble())).ToList();
            var scoreOnly = benchmark.Value.GetProperty("scoreOnlyEvidence").EnumerateArray()
                .Zip(benchmark.Value.GetProperty("noCost").EnumerateArray())
                .Select(pair => (Model: root.GetProperty("modelIds").EnumerateObject()
                    .Single(model => model.Value.GetString() == pair.First.GetProperty("modelId").GetString()).Name,
                    Score: pair.Second[1].GetDouble())).ToList();
            var all = priced.Concat(scoreOnly).ToList();
            foreach (var model in all.Select(row => row.Model).ToHashSet())
            {
                Assert.Contains(model, models);
                // A successor replaces a predecessor's priced rows only where its best row scores at least as high.
                if (predecessors.TryGetValue(model, out var successor) && all.Any(row => row.Model == successor)
                    && priced.Any(row => row.Model == model))
                    Assert.True(all.Where(row => row.Model == model).Max(row => row.Score)
                        > all.Where(row => row.Model == successor).Max(row => row.Score),
                        $"{model} keeps priced rows on {benchmark.Name} beside a successor that scores at least as high");
                used.Add(model);
            }
        }
        foreach (var mission in root.GetProperty("missions").EnumerateArray())
        {
            if (!mission.TryGetProperty("opts", out var options)) continue;
            foreach (var option in options.EnumerateArray()) Assert.Contains(option[0].GetString()!, models);
        }
        foreach (var insight in root.GetProperty("insights").EnumerateArray())
        {
            if (insight.GetProperty("on").TryGetProperty("m", out var model))
                Assert.Contains(model.GetString()!, models);
        }
        foreach (var release in root.GetProperty("releases").EnumerateArray())
            foreach (var model in release.GetProperty("ms").EnumerateArray())
                Assert.Contains(model.GetString()!, current);
        var storyText = root.GetProperty("insights").ToString() + root.GetProperty("missions").ToString();
        var supersededNames = prices.RootElement.EnumerateArray()
            .Where(model => model.TryGetProperty("lifecycleStatus", out var lifecycle) && lifecycle.GetString() == "superseded")
            .Select(model => model.GetProperty("displayName").GetString()!)
            .Concat(metadata.RootElement.GetProperty("externalModels").EnumerateObject()
                .Where(model => model.Value.GetProperty("lifecycleStatus").GetString() == "superseded")
                .Select(model => model.Value.GetProperty("displayName").GetString()!));
        foreach (var name in supersededNames)
            Assert.False(Regex.IsMatch(storyText, Regex.Escape(name) + "(?![.\\dA-Za-z])", RegexOptions.IgnoreCase),
                $"Superseded model appears in mission or insight: {name}");
        Assert.DoesNotContain("sol-6", models);
        Assert.DoesNotContain("sonnet-5", models);
        Assert.DoesNotContain("grok-4.6", models);
        Assert.DoesNotContain("fable-5.1", models);
        Assert.DoesNotContain("astra", models);
        Assert.Contains("fable-5.2", models);
        Assert.Contains("astra-6.2", models);
        Assert.True(used.Count >= 15);
    }

    private static void AssertEvidenceAge(JsonElement fact, DateOnly asOf)
    {
        var published = DateOnly.Parse(fact.GetProperty("publishedAt").GetString()![..10]);
        Assert.Equal(asOf.DayNumber - published.DayNumber > 90,
            fact.GetProperty("stale").GetBoolean());
    }

    [Fact]
    public void PredecessorsStayWhereTheyLeadOrPublishSameVersionScores()
    {
        using var document = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(
            RepositoryRoot(), "website", "data", "cost-frontier.json")));
        var root = document.RootElement;
        // GDPval-AA v2.1: Opus 5.5 max (1866.27) and Sonnet 5.5 max (1837.82) lead their 5.6 successors.
        var gdpval = root.GetProperty("benchmarks").GetProperty("gdpval").GetProperty("rows").EnumerateArray()
            .Where(row => row[1].GetString() == "max")
            .ToDictionary(row => row[0].GetString()!, row => (Score: row[2].GetDecimal(), Cost: Math.Round(row[3].GetDecimal(), 2)));
        Assert.Equal((1866.27m, 8.92m), gdpval["opus-5.5"]);
        Assert.Equal((1837.82m, 6.84m), gdpval["sonnet-5.5"]);
        Assert.Equal((1765.79m, 7.81m), gdpval["opus-5.6"]);
        // Intelligence Index v5.1 publishes the 5.5 scores without cost, as docs/research/claude-5-6-refresh-2026-12.md states.
        var board = root.GetProperty("benchmarks").GetProperty("aa51");
        var scoreOnly = board.GetProperty("scoreOnlyEvidence").EnumerateArray()
            .Zip(board.GetProperty("noCost").EnumerateArray())
            .Where(pair => pair.First.GetProperty("modelId").GetString() is "claude-opus-5-5" or "claude-sonnet-5-5")
            .ToDictionary(pair => pair.First.GetProperty("modelId").GetString() + " " + pair.First.GetProperty("setting").GetString(),
                pair => Math.Round(pair.Second[1].GetDecimal(), 1));
        Assert.Equal(10, scoreOnly.Count);
        Assert.Equal(55.1m, scoreOnly["claude-opus-5-5 max"]);
        Assert.Equal(52.0m, scoreOnly["claude-sonnet-5-5 max"]);
        Assert.Contains(board.GetProperty("rows").EnumerateArray(),
            row => row[0].GetString() == "opus-5.6" && row[1].GetString() == "max" && Math.Round(row[2].GetDecimal(), 1) == 64.8m);
    }

    private static void AssertSpot(JsonElement root, string benchmark, string model, string setting, decimal score, decimal cost)
    {
        var row = Assert.Single(root.GetProperty("benchmarks").GetProperty(benchmark).GetProperty("rows").EnumerateArray(),
            item => item[0].GetString() == model && item[1].GetString() == setting);
        Assert.Equal(score, row[2].GetDecimal());
        Assert.Equal(cost, row[3].GetDecimal());
    }

    private static string RepositoryRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "TokenEconomy.slnx")))
            directory = directory.Parent;
        return directory?.FullName ?? throw new InvalidOperationException("Repository root not found.");
    }
}
