using System.Text.Json;
using TokenEconomy;
using Xunit;

namespace TokenEconomy.Tests;

public class WebsiteBenchmarkMatrixDataTests
{
    [Fact]
    public void PublishedMatrixMatchesPureApiAndCarriesThreeDatedProvenanceFacts()
    {
        using var document = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(
            RepositoryRoot(), "website", "data", "model-benchmark-matrix.json")));
        var root = document.RootElement;
        var asOf = root.GetProperty("asOfUtc").GetDateTime().ToUniversalTime();
        var assumptionJson = root.GetProperty("tokenAssumption");
        var assumption = new BenchmarkTokenAssumption(
            assumptionJson.GetProperty("input").GetInt64(),
            assumptionJson.GetProperty("output").GetInt64(),
            assumptionJson.GetProperty("cacheRead").GetInt64(),
            assumptionJson.GetProperty("cacheWrite").GetInt64());

        Assert.Equal(3, root.GetProperty("provenanceFacts").GetArrayLength());
        foreach (var fact in root.GetProperty("provenanceFacts").EnumerateArray())
        {
            Assert.True(DateOnly.TryParse(fact.GetProperty("date").GetString(), out _));
            Assert.True(File.Exists(Path.Combine(RepositoryRoot(), fact.GetProperty("path").GetString()!)));
        }

        foreach (var publishedType in root.GetProperty("benchmarkTypes").EnumerateArray())
        {
            var typeId = publishedType.GetProperty("id").GetString()!;
            BenchmarkCellKey? reference = null;
            if (publishedType.GetProperty("reference").ValueKind != JsonValueKind.Null)
            {
                var item = publishedType.GetProperty("reference");
                reference = new(ModelId.Of(item.GetProperty("modelId").GetString()!),
                    Enum.Parse<EffortLevel>(item.GetProperty("effort").GetString()!, ignoreCase: true));
            }
            var expected = ModelBenchmarkMatrix.Default.Build(typeId, assumption, reference, asOf);
            var actual = publishedType.GetProperty("cells").EnumerateArray().ToArray();

            var publicCells = expected.Cells.Where(cell =>
                !cell.Key.ModelId.Value.StartsWith("gpt-5", StringComparison.OrdinalIgnoreCase)
                && cell.Evidence.Any(row => !row.SourceUrl.Contains("gpt-5", StringComparison.OrdinalIgnoreCase))).ToArray();
            Assert.Equal(publicCells.Length, actual.Length);
            foreach (var cell in publicCells)
            {
                var row = Assert.Single(actual, item =>
                    item.GetProperty("modelId").GetString() == cell.Key.ModelId.Value
                    && string.Equals(item.GetProperty("effort").GetString(),
                        JsonNamingPolicy.CamelCase.ConvertName(cell.Key.Effort.ToString()), StringComparison.Ordinal));
                Assert.Equal(cell.Score, row.GetProperty("score").GetDecimal());
                Assert.Equal(cell.CostBasis.ToString(), row.GetProperty("costBasis").GetString(), ignoreCase: true);
                Assert.Equal(cell.EvidenceAgeDays, row.GetProperty("evidenceAgeDays").GetInt32());
                Assert.Equal(cell.IsStale, row.GetProperty("stale").GetBoolean());
                Assert.Equal(cell.Evidence.Count, row.GetProperty("evidence").GetArrayLength());
                AssertNullable(cell.CostPerTaskUsd, row.GetProperty("costPerTaskUsd"));
                AssertNullable(cell.ScorePerDollar, row.GetProperty("scorePerDollar"));
                AssertNullable(cell.ScoreDeltaToReference, row.GetProperty("scoreDeltaToReference"));
                AssertNullable(cell.CostDeltaToReferenceUsd, row.GetProperty("costDeltaToReferenceUsd"));
                AssertNullable(cell.BlendedPricePerMillionTokensUsd, row.GetProperty("blendedPricePerMillionTokensUsd"));
                var tier = row.GetProperty("priceTier");
                if (cell.PriceTier is null)
                    Assert.Equal(JsonValueKind.Null, tier.ValueKind);
                else
                {
                    Assert.Equal(cell.PriceTier.Name, tier.GetProperty("name").GetString());
                    Assert.Equal(cell.PriceTier.PromptTokens, tier.GetProperty("promptTokens").GetInt64());
                    AssertNullable(cell.PriceTier.FromPromptTokens, tier.GetProperty("fromPromptTokens"));
                }
            }
        }
    }

    [Fact]
    public void PublishedDefaultUsesLatestComparableSolLunaEvidence()
    {
        using var document = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(
            RepositoryRoot(), "website", "data", "model-benchmark-matrix.json")));
        var root = document.RootElement;
        const string latest = "artificial-analysis-intelligence-index-v4.3.2";
        Assert.Equal(latest, root.GetProperty("defaultBenchmarkTypeId").GetString());
        var matrix = Assert.Single(root.GetProperty("benchmarkTypes").EnumerateArray(),
            type => type.GetProperty("id").GetString() == latest);
        Assert.Equal("4.3.2", matrix.GetProperty("version").GetString());
        Assert.Equal("gpt-6-luna", matrix.GetProperty("reference").GetProperty("modelId").GetString());
        var answer = root.GetProperty("drivingQuestion");

        Assert.Equal(latest, answer.GetProperty("benchmarkTypeId").GetString());
        Assert.Equal("gpt-6-sol", answer.GetProperty("challenger").GetProperty("modelId").GetString());
        Assert.Equal("gpt-6-luna", answer.GetProperty("reference").GetProperty("modelId").GetString());
        Assert.True(answer.GetProperty("better").GetBoolean());
        Assert.False(answer.GetProperty("cheaper").GetBoolean());
        Assert.Contains("not cheaper", answer.GetProperty("answer").GetString(), StringComparison.OrdinalIgnoreCase);
    }

    private static void AssertNullable(decimal? expected, JsonElement actual)
    {
        if (expected is null)
            Assert.Equal(JsonValueKind.Null, actual.ValueKind);
        else
        Assert.Equal(Math.Round(expected.Value, 6), Math.Round(actual.GetDecimal(), 6));
    }

    private static string RepositoryRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "TokenEconomy.slnx")))
            directory = directory.Parent;
        return directory?.FullName ?? throw new InvalidOperationException("Repository root not found.");
    }
}
