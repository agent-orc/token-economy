using TokenEconomy;
using Xunit;

namespace TokenEconomy.Tests;

public class ModelBenchmarkMatrixTests
{
    private static readonly DateTime AsOf = new(2026, 4, 10, 0, 0, 0, DateTimeKind.Utc);
    private static readonly BenchmarkTokenAssumption Assumption = new(1_000_000, 0);

    [Fact]
    public void MatrixUsesPublishedCostOtherwiseDeclaredTokensAndNeverDuplicatesPriceEvidence()
    {
        var prices = BenchmarkEvidenceCatalogTests.Prices(("model-a", 4m), ("model-b", 2m));
        var evidence = new BenchmarkEvidenceCatalog(
            [BenchmarkEvidenceCatalogTests.Type("quality")],
            [
                BenchmarkEvidenceCatalogTests.Result("a", "quality", "model-a", EffortLevel.High, 80m, cost: 3m),
                BenchmarkEvidenceCatalogTests.Result("b", "quality", "model-b", EffortLevel.Low, 81m),
            ], prices);

        var result = new ModelBenchmarkMatrix(evidence, prices).Build(
            "quality", Assumption, new(ModelId.Of("model-a"), EffortLevel.High), AsOf);
        var a = Assert.Single(result.Cells, cell => cell.Key.ModelId.Value == "model-a");
        var b = Assert.Single(result.Cells, cell => cell.Key.ModelId.Value == "model-b");

        Assert.Equal(BenchmarkCostBasis.PublishedPerTask, a.CostBasis);
        Assert.Equal(3m, a.CostPerTaskUsd);
        Assert.Equal(BenchmarkCostBasis.DeclaredTokenAssumption, b.CostBasis);
        Assert.Equal(2m, b.CostPerTaskUsd);
        Assert.Equal(2m, b.Prices.InputPerMTok);
        Assert.Equal(1m, b.ScoreDeltaToReference);
        Assert.Equal(-1m, b.CostDeltaToReferenceUsd);
        Assert.Equal(40.5m, b.ScorePerDollar);
    }

    [Fact]
    public void ForeignListPriceCannotMakeACandidateCheaperInDollars()
    {
        var prices = new ModelPriceCatalog([
            new ModelListing { ModelId = "current", History = [new ModelPrice { InputPerMTok = 5m, OutputPerMTok = 5m }] },
            new ModelListing { ModelId = "foreign", History = [new ModelPrice { Currency = "EUR", InputPerMTok = 2m, OutputPerMTok = 2m }] },
        ]);
        var evidence = new BenchmarkEvidenceCatalog(
            [BenchmarkEvidenceCatalogTests.Type("quality")],
            [
                BenchmarkEvidenceCatalogTests.Result("a", "quality", "current", EffortLevel.High, 80m),
                BenchmarkEvidenceCatalogTests.Result("b", "quality", "foreign", EffortLevel.Low, 81m),
            ], prices);
        var matrix = new ModelBenchmarkMatrix(evidence, prices);
        var reference = new BenchmarkCellKey(ModelId.Of("current"), EffortLevel.High);
        var cell = Assert.Single(matrix.Build("quality", Assumption, reference, AsOf).Cells, c => c.Key.ModelId.Value == "foreign");

        Assert.Equal("EUR", cell.Prices.Currency);
        Assert.Null(cell.CostPerTaskUsd);
        Assert.Equal(BenchmarkCostBasis.Unavailable, cell.CostBasis);
        Assert.Null(cell.BlendedPricePerMillionTokensUsd);
        Assert.Null(cell.ScorePerDollar);
        Assert.Null(cell.CostDeltaToReferenceUsd);
        Assert.Empty(matrix.FindCandidates(reference, "quality", Assumption, AsOf));
    }

    [Fact]
    public void LowerIsBetterDoesNotTreatErrorsPerDollarAsEfficiency()
    {
        var prices = BenchmarkEvidenceCatalogTests.Prices(("current", 3m), ("better", 1m), ("worse", 1m));
        var evidence = new BenchmarkEvidenceCatalog(
            [BenchmarkEvidenceCatalogTests.Type("error-rate", BenchmarkScoreDirection.LowerIsBetter)],
            [
                BenchmarkEvidenceCatalogTests.Result("current", "error-rate", "current", EffortLevel.Low, 8m),
                BenchmarkEvidenceCatalogTests.Result("better", "error-rate", "better", EffortLevel.Low, 5m),
                BenchmarkEvidenceCatalogTests.Result("worse", "error-rate", "worse", EffortLevel.Low, 12m),
            ], prices);
        var matrix = new ModelBenchmarkMatrix(evidence, prices);

        Assert.All(matrix.Build("error-rate", Assumption, null, AsOf).Cells,
            cell => Assert.Null(cell.ScorePerDollar));
        Assert.Equal("better", Assert.Single(matrix.FindCandidates(
            new(ModelId.Of("current"), EffortLevel.Low), "error-rate", Assumption, AsOf))
            .Cell.Key.ModelId.Value);
    }

    [Fact]
    public void WeightedMatrixNormalizesDirectionAndRequiresCompleteCells()
    {
        var prices = BenchmarkEvidenceCatalogTests.Prices(("model-a", 1m), ("model-b", 1m));
        var types = new[]
        {
            BenchmarkEvidenceCatalogTests.Type("higher"),
            BenchmarkEvidenceCatalogTests.Type("lower", BenchmarkScoreDirection.LowerIsBetter),
        };
        var evidence = new BenchmarkEvidenceCatalog(types,
        [
            BenchmarkEvidenceCatalogTests.Result("a-high", "higher", "model-a", EffortLevel.Low, 80m),
            BenchmarkEvidenceCatalogTests.Result("a-low", "lower", "model-a", EffortLevel.Low, 20m),
            BenchmarkEvidenceCatalogTests.Result("b-only", "higher", "model-b", EffortLevel.Low, 100m),
        ], prices);

        var matrix = new ModelBenchmarkMatrix(evidence, prices).Build(
            [new() { BenchmarkTypeId = "higher", Weight = 3m }, new() { BenchmarkTypeId = "lower", Weight = 1m }],
            Assumption, null, AsOf);

        var cell = Assert.Single(matrix.Cells);
        Assert.True(cell.ScoreIsNormalized);
        Assert.Equal(80m, cell.Score);
        Assert.Equal(2, cell.ScoresByBenchmark.Count);
    }

    [Fact]
    public void CandidateQueryRequiresAtLeastEqualScoreAndCheaperCostAndRanksQualityFirst()
    {
        var prices = BenchmarkEvidenceCatalogTests.Prices(
            ("current", 5m), ("better", 2m), ("best", 3m), ("cheap-worse", 1m), ("better-expensive", 6m),
            ("gpt-5.6-sol", 1m), ("gpt-6.3-astra", 1m));
        var evidence = new BenchmarkEvidenceCatalog(
            [BenchmarkEvidenceCatalogTests.Type("quality")],
            [
                BenchmarkEvidenceCatalogTests.Result("current", "quality", "current", EffortLevel.High, 80m),
                BenchmarkEvidenceCatalogTests.Result("better", "quality", "better", EffortLevel.Low, 82m),
                BenchmarkEvidenceCatalogTests.Result("best", "quality", "best", EffortLevel.Low, 90m),
                BenchmarkEvidenceCatalogTests.Result("cheap-worse", "quality", "cheap-worse", EffortLevel.Low, 79m),
                BenchmarkEvidenceCatalogTests.Result("better-expensive", "quality", "better-expensive", EffortLevel.Low, 95m),
                BenchmarkEvidenceCatalogTests.Result("retired", "quality", "gpt-5.6-sol", EffortLevel.Low, 92m),
                BenchmarkEvidenceCatalogTests.Result("test-only", "quality", "gpt-6.3-astra", EffortLevel.Low, 94m),
            ], prices);
        var matrix = new ModelBenchmarkMatrix(evidence, prices);

        var candidates = matrix.FindCandidates(
            new(ModelId.Of("current"), EffortLevel.High), "quality", Assumption, AsOf);

        Assert.Equal(["best", "better"], candidates.Select(candidate => candidate.Cell.Key.ModelId.Value));
        Assert.All(candidates, candidate => Assert.NotEmpty(candidate.Evidence));
        var historical = matrix.Build("quality", Assumption, null, AsOf).Cells;
        Assert.Contains(historical, cell => cell.Key.ModelId == KnownModels.Gpt56Sol);
    }

    [Fact]
    public void CandidateWithHigherPublishedCostPerTaskIsNotCheaperDespiteLowerListPrice()
    {
        // The card example: current $1.00 per task at $5/MTok; candidate $3.00 per task at $2/MTok, higher score.
        var prices = BenchmarkEvidenceCatalogTests.Prices(("current", 5m), ("cand", 2m), ("cheaper-task", 6m));
        var evidence = new BenchmarkEvidenceCatalog(
            [BenchmarkEvidenceCatalogTests.Type("quality")],
            [
                BenchmarkEvidenceCatalogTests.Result("current", "quality", "current", EffortLevel.High, 80m, cost: 1m),
                BenchmarkEvidenceCatalogTests.Result("cand", "quality", "cand", EffortLevel.Low, 85m, cost: 3m),
                BenchmarkEvidenceCatalogTests.Result("cheaper-task", "quality", "cheaper-task", EffortLevel.Low, 81m, cost: 0.5m),
            ], prices);
        var matrix = new ModelBenchmarkMatrix(evidence, prices);
        var current = new BenchmarkCellKey(ModelId.Of("current"), EffortLevel.High);

        var cells = matrix.Build("quality", Assumption, current, AsOf).Cells;
        var cand = Assert.Single(cells, cell => cell.Key.ModelId.Value == "cand");
        Assert.Equal(2m, cand.CostDeltaToReferenceUsd);
        Assert.True(cand.BlendedPricePerMillionTokensUsd
            < Assert.Single(cells, cell => cell.Key == current).BlendedPricePerMillionTokensUsd);

        var candidates = matrix.FindCandidates(current, "quality", Assumption, AsOf);

        Assert.Equal(["cheaper-task"], candidates.Select(candidate => candidate.Cell.Key.ModelId.Value));
    }

    [Fact]
    public void CellWithoutCostPerTaskIsNeverCalledCheaper()
    {
        var prices = BenchmarkEvidenceCatalogTests.Prices(("current", 5m), ("score-only", 1m));
        var scoreOnly = BenchmarkEvidenceCatalogTests.Result("score-only", "quality", "score-only", EffortLevel.Low, 90m)
            with { CostSource = BenchmarkCostSource.Unavailable };
        var evidence = new BenchmarkEvidenceCatalog(
            [BenchmarkEvidenceCatalogTests.Type("quality")],
            [BenchmarkEvidenceCatalogTests.Result("current", "quality", "current", EffortLevel.High, 80m), scoreOnly],
            prices);
        var matrix = new ModelBenchmarkMatrix(evidence, prices);
        var current = new BenchmarkCellKey(ModelId.Of("current"), EffortLevel.High);
        var cell = Assert.Single(matrix.Build("quality", Assumption, null, AsOf).Cells,
            item => item.Key.ModelId.Value == "score-only");
        Assert.Null(cell.CostPerTaskUsd);
        Assert.NotNull(cell.BlendedPricePerMillionTokensUsd);

        Assert.Empty(matrix.FindCandidates(current, "quality", Assumption, AsOf));
    }

    [Fact]
    public void PromptSizeTieredGpt6ModelsAreCostedAtTheNamedTierOfTheDeclaredPrompt()
    {
        // Same example as scripts/test_benchmark_matrix.py: DeepSWE v1.1 at the website as-of date, 100k in / 10k out.
        var asOf = new DateTime(2026, 12, 22, 0, 0, 0, DateTimeKind.Utc);
        var assumption = new BenchmarkTokenAssumption(100_000, 10_000);
        var cells = ModelBenchmarkMatrix.Default.Build("deepswe-v1.1", assumption, null, asOf).Cells;

        foreach (var (model, effort, cost) in new[]
        {
            ("gpt-6-astra", EffortLevel.Unspecified, 1.5m),
            ("gpt-6-luna", EffortLevel.Max, 0.015m),
            ("gpt-6-sol", EffortLevel.Max, 0.3m),
        })
        {
            var cell = Assert.Single(cells, item => item.Key == new BenchmarkCellKey(ModelId.Of(model), effort));
            Assert.NotEmpty(ModelPriceCatalog.Default.ResolvePrice(model, asOf).Price!.PromptSizeTiers);
            Assert.Equal(BenchmarkCostBasis.DeclaredTokenAssumption, cell.CostBasis);
            Assert.Equal(cost, cell.CostPerTaskUsd);
            Assert.NotNull(cell.BlendedPricePerMillionTokensUsd);
            Assert.Equal(new BenchmarkPriceTier { Name = "standard", PromptTokens = 100_000 }, cell.PriceTier);
        }

        var longPrompt = new BenchmarkTokenAssumption(200_000, 10_000, CacheReadTokensPerTask: 72_001);
        var astra = Assert.Single(ModelBenchmarkMatrix.Default.Build("deepswe-v1.1", longPrompt, null, asOf).Cells,
            item => item.Key == new BenchmarkCellKey(ModelId.Of("gpt-6-astra"), EffortLevel.Unspecified));
        Assert.Equal(
            new BenchmarkPriceTier { Name = "longPrompt", PromptTokens = 272_001, FromPromptTokens = 272_001 },
            astra.PriceTier);
    }

    [Fact]
    public void EvidenceOlderThanNinetyDaysIsStaleAndNewerEvidenceIsFresh()
    {
        var prices = BenchmarkEvidenceCatalogTests.Prices(("old", 1m), ("fresh", 1m));
        var evidence = new BenchmarkEvidenceCatalog(
            [BenchmarkEvidenceCatalogTests.Type("quality")],
            [
                BenchmarkEvidenceCatalogTests.Result("old", "quality", "old", EffortLevel.Low, 50m, new DateOnly(2026, 1, 1)),
                BenchmarkEvidenceCatalogTests.Result("fresh", "quality", "fresh", EffortLevel.Low, 50m, new DateOnly(2026, 4, 1)),
            ], prices);

        var cells = new ModelBenchmarkMatrix(evidence, prices).Build("quality", Assumption, null, AsOf).Cells;

        Assert.True(Assert.Single(cells, cell => cell.Key.ModelId.Value == "old").IsStale);
        Assert.Equal(99, Assert.Single(cells, cell => cell.Key.ModelId.Value == "old").EvidenceAgeDays);
        Assert.False(Assert.Single(cells, cell => cell.Key.ModelId.Value == "fresh").IsStale);
    }

    [Fact]
    public void DefaultMatrixAnswersDrivingQuestionWithoutCallingItACandidate()
    {
        var matrix = ModelBenchmarkMatrix.Default;
        var reference = new BenchmarkCellKey(KnownModels.Gpt56Sol, EffortLevel.High);
        var result = matrix.Build(
            "artificial-analysis-intelligence-index-v4.3",
            new BenchmarkTokenAssumption(100_000, 10_000), reference,
            new DateTime(2026, 9, 12, 0, 0, 0, DateTimeKind.Utc));
        var astra = Assert.Single(result.Cells, cell => cell.Key == new BenchmarkCellKey(KnownModels.Gpt6Astra, EffortLevel.Low));
        var sol = Assert.Single(result.Cells, cell => cell.Key == reference);

        Assert.True(astra.Score > sol.Score);
        Assert.True(astra.CostPerTaskUsd > sol.CostPerTaskUsd);
        Assert.DoesNotContain(matrix.FindCandidates(reference, "artificial-analysis-intelligence-index-v4.3",
            new BenchmarkTokenAssumption(100_000, 10_000), result.AsOfUtc),
            candidate => candidate.Cell.Key == astra.Key);
    }
}
