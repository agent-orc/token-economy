using System.Diagnostics;
using System.Runtime.CompilerServices;
using System.Text.Json;
using System.Text.Json.Nodes;
using Xunit;

namespace TokenEconomy.Tests;

public sealed class BenchmarkRoutingTests
{
    private static readonly DateTime Day = new(2026, 12, 30, 0, 0, 0, DateTimeKind.Utc);
    // Projection of cost-frontier, effort-dial and price-history at 72b48587b11ca048934eff47ddeb99f006e9aedf.
    private static readonly RoutingCatalogue Snapshot = JsonSerializer.Deserialize<RoutingCatalogue>(
        File.ReadAllText(Fixture("routing-benchmarks-2026-12-30.json")), JsonSerializerOptions.Web)!;
    private static readonly JsonArray Examples = JsonNode.Parse(File.ReadAllText(Fixture("routing-examples.json")))!.AsArray();

    private static string Fixture(string name, [CallerFilePath] string file = "") =>
        Path.Combine(Path.GetDirectoryName(file)!, "..", "fixtures", name);

    private static RoutingAssessment Example(string id, string? work = null)
    {
        var item = Examples.Single(item => item!["id"]!.GetValue<string>() == id)!;
        var answer = item["answer"]!.DeepClone();
        if (work != null) answer["work"] = work;
        var assessment = RoutingAssessment.Parse(answer.ToJsonString(), item["task"]!.GetValue<string>());
        Assert.Null(assessment.Error);
        return assessment;
    }

    private static RoutingCapacity Capacity(ProviderCapacity anthropic = ProviderCapacity.Free,
        ProviderCapacity openai = ProviderCapacity.Free, OperatorModelRoutePin? pin = null) =>
        new(new Dictionary<string, ProviderCapacity>
        {
            ["anthropic"] = anthropic, ["openai"] = openai, ["google"] = ProviderCapacity.Free,
        }, pin);

    [Theory]
    [InlineData("button-label", "gpt-6.2-sol", "low", "codex", "aacode21", 33)]
    [InlineData("saved-filter", "claude-opus-5-6", "low", "claude-code", "aacode21", 156)]
    [InlineData("dead-scroll", "claude-sonnet-5-6", "low", "claude-code", "aacode21", 51)]
    [InlineData("stale-writer", "claude-opus-5-6", "low", "claude-code", "aacode21", 156)]
    [InlineData("eu-hosting", "gpt-6.2-sol", "max", "codex", "gdpval", 83)]
    [InlineData("invoices", "claude-opus-5-5", null, "claude-code", "xpro", 2118)]
    public void SharedExamples(string id, string model, string? effort, string cli, string board, int cents)
    {
        var assessment = Example(id);
        var decision = ModelRouter.Default.Route(assessment, Capacity(), Day, Snapshot);
        Assert.Equal(ModelRoutingDisposition.Selected, decision.Disposition);
        Assert.Equal(assessment.Band, decision.Band);
        Assert.Equal(board, decision.BenchmarkId);
        Assert.Equal(new DateOnly(2026, 12, 21), decision.PriceDate);
        var setting = Assert.IsType<RoutingSetting>(decision.Selected);
        Assert.Equal(model, setting.ModelId);
        Assert.Equal(effort, setting.Effort);
        Assert.Equal(cli, setting.CliId);
        Assert.Equal(cents / 100m, decimal.Round(setting.CostPerBenchmarkTaskUsd!.Value, 2));
        Assert.Equal(setting, Assert.Single(decision.Settings.Where(row => row.RejectionReason == null)));
        Assert.Equal(decision.Settings.Count(row => row.Qualifies), decision.QualifyingCount);
        Assert.True(decision.QualifyingCount > 0);
    }

    [Fact]
    public void ReleaseDateChangesTheWinnerWithoutChangingTheRules()
    {
        var task = Example("dead-scroll");
        var before = ModelRouter.Default.Route(task, Capacity(), Day.AddDays(-10), Snapshot);
        Assert.Equal("gpt-6.2-sol", before.Selected!.ModelId);
        Assert.Equal("medium", before.Selected.Effort);
        Assert.Equal(0.57m, decimal.Round(before.Selected.CostPerBenchmarkTaskUsd!.Value, 2));
        Assert.DoesNotContain(before.Settings, row => row.ModelId == "claude-sonnet-5-6");
        var after = ModelRouter.Default.Route(task, Capacity(), Day.AddDays(-9), Snapshot);
        Assert.Equal("claude-sonnet-5-6", after.Selected!.ModelId);
        Assert.True(after.TargetScore > before.TargetScore);
    }

    [Fact]
    public void CapacityCannotLowerTheTarget()
    {
        var task = Example("saved-filter");
        var decision = ModelRouter.Default.Route(task, Capacity(ProviderCapacity.Exhausted), Day, Snapshot);
        Assert.Equal(ModelRoutingDisposition.Wait, decision.Disposition);
        Assert.Null(decision.Selected);
        Assert.Equal(0, decision.QualifyingCount);
        Assert.Equal(59.797277072m * 0.9m, decision.TargetScore);
        Assert.Contains(decision.Settings, row => row.MeetsTarget && row.RejectionReason == "Quota used up");
        Assert.All(decision.Settings, row => Assert.NotNull(row.RejectionReason));
    }

    [Fact]
    public void LowQuotaDoublesOnlyTheRankingCost()
    {
        var decision = ModelRouter.Default.Route(Example("dead-scroll"), Capacity(ProviderCapacity.Low), Day, Snapshot);
        Assert.Equal("gpt-6.2-sol", decision.Selected!.ModelId);
        var alternative = Assert.Single(decision.Settings, row => row.ModelId == "claude-sonnet-5-6" && row.Effort == "low");
        Assert.Equal(2 * alternative.CostPerBenchmarkTaskUsd, alternative.RankingCostUsd);
        Assert.Equal("Higher quota-adjusted cost", alternative.RejectionReason);
    }

    [Fact]
    public void OperatorCanPinBelowTargetButCannotOverrideAccessOrAvailability()
    {
        var task = Example("stale-writer");
        var pin = new OperatorModelRoutePin("gpt-6.2-sol", "low");
        var result = ModelRouter.Default.Route(task, Capacity(pin: pin), Day, Snapshot);
        Assert.True(result.PinBelowTarget);
        Assert.Null(Assert.Single(result.Settings, row => row.EvidenceId == result.Selected!.EvidenceId).RejectionReason);
        Assert.Equal(pin.ModelId, result.Selected!.ModelId);
        Assert.Equal(pin.ThinkingLevel, result.Selected.Effort);
        Assert.True(result.Selected.Score < result.TargetScore);
        Assert.Equal(ModelRoutingDisposition.Wait,
            ModelRouter.Default.Route(task, Capacity(openai: ProviderCapacity.Exhausted, pin: pin), Day, Snapshot).Disposition);
        Assert.Equal(ModelRoutingDisposition.Wait, ModelRouter.Default.Route(task,
            Capacity(pin: new("claude-fable-5-2", "max")), Day, Snapshot).Disposition);
    }

    [Fact]
    public void UnpricedBoardUsesOutputListPriceAndIgnoresRestrictedLeader()
    {
        var result = ModelRouter.Default.Route(Example("dead-scroll", "writing-language"), Capacity(), Day, Snapshot);
        var winner = Assert.IsType<RoutingSetting>(result.Selected);
        Assert.Null(winner.CostPerBenchmarkTaskUsd);
        Assert.Equal(winner.OutputPerMillionUsd, winner.RankingCostUsd);
        Assert.NotNull(winner.RankingCostUsd);
        Assert.Equal(1514.1183m * 0.8m, result.TargetScore);
        Assert.Contains(result.Settings, row => row.Score > 1514.1183m && row.RejectionReason == "Restricted access");
        Assert.Contains(result.Settings, row => row.RejectionReason == "Test only");
        Assert.Equal(result.Settings.Where(row => row.Qualifies)
            .Min(row => row.OutputPerMillionUsd), winner.RankingCostUsd);
    }

    [Fact]
    public void TextFallbackUsesFeatureBoardAndWaitsWithoutReleasedEvidence()
    {
        var fallback = RoutingAssessment.Parse(null, "Change a label");
        var result = ModelRouter.Default.Route(fallback, Capacity(), DateTime.UnixEpoch);
        Assert.Equal("aacode21", result.BenchmarkId);
        Assert.Equal(ModelRoutingDisposition.Wait, result.Disposition);
        Assert.Null(result.TargetScore);
        Assert.Empty(result.Settings);
        Assert.Throws<ArgumentException>(() => ModelRouter.Default.Route(fallback, Capacity(), new DateTime(2026, 12, 30)));
        Assert.Throws<ArgumentException>(() => ModelRouter.Default.Route(fallback, Capacity((ProviderCapacity)99), Day));
    }

    [Fact]
    public void ReleasedNewSettingWinsAndHigherScoreBreaksCostTie()
    {
        var task = Example("button-label");
        var board = Snapshot.Boards["aacode21"];
        var models = new Dictionary<string, CatalogueModel>(Snapshot.Models)
        {
            ["new"] = new("future-model", "openai", 2, new DateOnly(2026, 12, 31), false, false),
        };
        var boards = new Dictionary<string, RoutingBoard>(Snapshot.Boards)
        {
            ["aacode21"] = board with { Rows = [.. board.Rows,
                new("new-low", "new", "low", 54, 0.1m, false),
                new("new-medium", "new", "medium", 55, 0.1m, false),
                new("unpriced", "new", "high", 56, null, true)] },
        };
        var updated = Snapshot with { Models = models, Boards = boards };
        Assert.DoesNotContain(ModelRouter.Default.Route(task, Capacity(), Day, updated).Settings,
            row => row.ModelId == "future-model");
        var result = ModelRouter.Default.Route(task, Capacity(), Day.AddDays(1), updated);
        Assert.Equal("new-medium", result.Selected!.EvidenceId);
        Assert.Contains(result.Settings, row => row.EvidenceId == "new-low" && row.RejectionReason == "Lower score at equal cost");
        Assert.Contains(result.Settings, row => row.EvidenceId == "unpriced" && row.RejectionReason == "No comparable price");
    }

    [Fact]
    public void RestrictedAndTestOnlyRowsCannotRaiseTheTargetOrWinEvenWhenPinned()
    {
        var board = Snapshot.Boards["aacode21"];
        var models = new Dictionary<string, CatalogueModel>(Snapshot.Models)
        {
            ["private"] = new("private", "openai", 1, new DateOnly(2026, 12, 1), true, false),
            ["test"] = new("test", "openai", 1, new DateOnly(2026, 12, 1), false, true),
        };
        var boards = new Dictionary<string, RoutingBoard>(Snapshot.Boards)
        {
            ["aacode21"] = board with { Rows = [.. board.Rows,
                new("private", "private", "low", 100, 0, false),
                new("test", "test", "low", 99, 0, false)] },
        };
        var updated = Snapshot with { Models = models, Boards = boards };
        var assessment = Example("saved-filter");
        var result = ModelRouter.Default.Route(assessment, Capacity(), Day, updated);
        Assert.Equal(59.797277072m * 0.9m, result.TargetScore);
        Assert.Equal("claude-opus-5-6", result.Selected!.ModelId);
        foreach (var id in new[] { "private", "test" })
        {
            var pinned = ModelRouter.Default.Route(assessment, Capacity(pin: new(id, "low")), Day, updated);
            Assert.Equal(ModelRoutingDisposition.Wait, pinned.Disposition);
            Assert.Null(pinned.Selected);
        }
    }

    [Fact]
    public void ProviderExclusionAndPinDoNotChangeTheAutomaticCount()
    {
        var task = Example("button-label");
        var capacity = new RoutingCapacity(new Dictionary<string, ProviderCapacity>
        {
            ["anthropic"] = ProviderCapacity.Free, ["openai"] = ProviderCapacity.Excluded,
        });
        var result = ModelRouter.Default.Route(task, capacity, Day, Snapshot);
        Assert.Equal("claude-sonnet-5-6", result.Selected!.ModelId);
        Assert.Contains(result.Settings, row => row.Provider == "openai" && row.RejectionReason == "Provider excluded");
        var pinned = ModelRouter.Default.Route(task, capacity with { OperatorPin = new("claude-opus-5-6", "low") }, Day, Snapshot);
        Assert.Equal("claude-opus-5-6", pinned.Selected!.ModelId);
        Assert.Equal(result.QualifyingCount, pinned.QualifyingCount);
        Assert.False(pinned.PinBelowTarget);
    }

    [Fact]
    public async Task EveryTaskMatchesTheLiveFinderAtTheSameTarget()
    {
        var script = Fixture("finder-settings.mjs");
        using var process = Process.Start(new ProcessStartInfo("node")
        {
            ArgumentList = { script }, RedirectStandardOutput = true, UseShellExecute = false,
        })!;
        var json = await process.StandardOutput.ReadToEndAsync();
        await process.WaitForExitAsync();
        Assert.Equal(0, process.ExitCode);
        using var expected = JsonDocument.Parse(json);
        var all = new RoutingCapacity(new Dictionary<string, ProviderCapacity>
        {
            ["anthropic"] = ProviderCapacity.Free, ["openai"] = ProviderCapacity.Free,
            ["google"] = ProviderCapacity.Free, ["other"] = ProviderCapacity.Free,
        });
        var bands = new[] { "button-label", "saved-filter", "dead-scroll", "stale-writer" };
        Assert.Equal(FinderPolicy.Default.Tasks.Length, expected.RootElement.EnumerateObject().Count());
        foreach (var task in FinderPolicy.Default.Tasks)
        {
            foreach (var example in bands)
            {
                var assessment = Example(example, task.Id);
                var result = ModelRouter.Default.Route(assessment, all, Day);
                var settings = expected.RootElement.GetProperty(task.Id)[(int)assessment.Band];
                Assert.Equal(settings.EnumerateArray().Select(id => id.GetString()),
                    result.Settings.Where(row => row.Available && row.MeetsTarget)
                        .Select(row => row.EvidenceId).Order(StringComparer.Ordinal));
            }
        }
    }
}
