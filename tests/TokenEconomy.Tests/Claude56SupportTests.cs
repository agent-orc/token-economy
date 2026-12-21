using TokenEconomy;
using Xunit;

namespace TokenEconomy.Tests;

/// <summary>TE-124: Claude Opus 5.6 and Sonnet 5.6 replace the 5.5 models as defaults (owner decision of 2026-12-21).</summary>
public sealed class Claude56SupportTests
{
    private static readonly DateTime Release = new(2026, 12, 21, 0, 0, 0, DateTimeKind.Utc);

    public static TheoryData<string, string, decimal, decimal, decimal, decimal, decimal> Tariffs => new()
    {
        // model, predecessor, input, cache read, 5-minute write, 1-hour write, output (USD per MTok)
        { "claude-opus-5-6", "claude-opus-5-5", 4m, .20m, 5m, 8m, 20m },
        { "claude-sonnet-5-6", "claude-sonnet-5-5", 2m, .10m, 2.5m, 4m, 10m },
    };

    [Theory]
    [MemberData(nameof(Tariffs))]
    public void PricingStartsAtReleaseAndEqualsThePredecessor(
        string model, string predecessor, decimal input, decimal read, decimal write, decimal writeHour, decimal output)
    {
        var catalog = ModelPriceCatalog.Default;
        var listing = catalog.Find(model)!;
        var price = catalog.ResolvePrice(model, Release).Price!;
        var previous = catalog.ResolvePrice(predecessor, Release).Price!;

        Assert.Equal(new DateOnly(2026, 12, 21), listing.ReleaseDate);
        Assert.Equal("current", listing.LifecycleStatus);
        Assert.Equal((input, read, write, writeHour, output),
            (price.InputPerMTok, price.CacheReadPerMTok, price.CacheWritePerMTok, price.CacheWriteOneHourPerMTok, price.OutputPerMTok));
        Assert.Equal((previous.InputPerMTok, previous.CacheReadPerMTok, previous.CacheWritePerMTok, previous.OutputPerMTok),
            (price.InputPerMTok, price.CacheReadPerMTok, price.CacheWritePerMTok, price.OutputPerMTok));
        Assert.False(price.Unconfirmed);
        Assert.Equal(new DateOnly(2026, 12, 21), price.VerifiedOn);
        Assert.Contains("https://platform.claude.com/docs/en/about-claude/pricing", price.SourceUrls);
        Assert.Equal(PriceStatus.NoPriceForDate, catalog.ResolvePrice(model, Release.AddSeconds(-1)).Status);
        // The predecessor stays priced and listed; removing the 5.5 models is out of scope.
        Assert.Equal("current", catalog.Find(predecessor)!.LifecycleStatus);
    }

    [Fact]
    public void TypedIdsAndTheDottedOpusAliasResolve()
    {
        Assert.Equal("claude-opus-5-6", KnownModels.ClaudeOpus56.Value);
        Assert.Equal("claude-sonnet-5-6", KnownModels.ClaudeSonnet56.Value);
        Assert.Equal(KnownModels.ClaudeOpus56.Value, ModelPriceCatalog.Default.Find("claude-opus-5.6")!.ModelId);
    }

    [Theory]
    [InlineData("claude-opus-5-6")]
    [InlineData("claude-sonnet-5-6")]
    public void ClaudeCode2_1_354IsTheMinimumVersionForTheFullLadder(string model)
    {
        var knowledge = ModelRoutingKnowledgeBase.Default;
        var entry = knowledge.FindModel(model)!;

        Assert.Equal("2.1.354", entry.MinimumCliVersion);
        Assert.Equal("claude-code", entry.CliId);
        Assert.Equal(new[] { "low", "medium", "high", "xhigh", "max" }, entry.SupportedThinkingLevels);
        Assert.Equal(ModelRoutingStatus.Selectable, entry.RoutingStatus);
        Assert.Equal(PolicyEvidenceStatus.Provisional, entry.EvidenceStatus);
        Assert.Equal(ModelRouteResolutionStatus.CliVersionTooOld,
            knowledge.Resolve(model, "medium", RoutingWorkflowRole.CoreTask, new Version(2, 1, 327)).Status);
        Assert.True(knowledge.Resolve(model, "max", RoutingWorkflowRole.CoreTask, new Version(2, 1, 354)).IsResolved);
    }

    [Fact]
    public void NoClaudeDefaultNamesA55OpusOrSonnetAndHaikuIsUnchanged()
    {
        var claude = ModelRoutingKnowledgeBase.Default.CliTaskDefaults.Single(set => set.CliId == "claude-code");
        Assert.All(claude.Tasks, task => Assert.Equal(KnownModels.ClaudeOpus56.Value, task.ModelId));

        var rungs = EffortDial.Default.WorkClasses.SelectMany(c => c.Ladder(DialCli.Claude).Rungs).ToArray();
        Assert.DoesNotContain(rungs, rung => rung.ModelId is "claude-opus-5-5" or "claude-sonnet-5-5");
        Assert.Contains(rungs, rung => rung.ModelId == "claude-sonnet-5-6");
        Assert.Equal(new[] { "mechanical.claude.haiku-5-5-medium", "summary.claude.haiku-5-5-low", "summary.claude.haiku-5-5-medium" },
            rungs.Where(rung => rung.ModelId == "claude-haiku-5-5").Select(rung => rung.Id));
    }

    [Fact]
    public void MovedRungsKeepThe55CostAnchorAndRepriceItAtEqual56Prices()
    {
        var dial = EffortDial.Default;
        var rung = dial.Pick(50, "feature-logic", DialCli.Claude).Rung;
        var cost = dial.CostOf(rung.Id);

        Assert.Equal(("feature-logic.claude.opus-5-6-medium", EffortLevel.Medium), (rung.Id, rung.Effort));
        Assert.Equal("fleet-opus-5-5-medium", rung.ExpectedCost!.Anchor.FleetRowId);
        Assert.Equal((4.57m, 4.57m), (cost.ListUsdLow, cost.ListUsdHigh));
        Assert.Contains(cost.Derivation, line => line.Contains("Opus 5.5 measurement at Opus 5.6 list prices", StringComparison.Ordinal));
        Assert.Equal("medium", rung.Confidence);

        // The measured cohort stays under Opus 5.5; nothing is copied to 5.6.
        var fleetModels = dial.FleetCohorts.SelectMany(cohort => cohort.Rows).Select(row => row.ModelId).ToHashSet();
        Assert.Contains("claude-opus-5-5", fleetModels);
        Assert.DoesNotContain("claude-opus-5-6", fleetModels);
        Assert.DoesNotContain("claude-sonnet-5-6", fleetModels);
    }

    [Fact]
    public void LoaderRejectsARepriceThatDoesNotStartAtTheAnchorModel()
    {
        var json = System.Text.Json.Nodes.JsonNode.Parse(EffortDial.EmbeddedJson())!;
        var feature = json["workClasses"]!.AsArray().First(c => c!["id"]!.GetValue<string>() == "feature-logic")!;
        var reprice = feature["ladders"]!["claude"]!["rungs"]![0]!["expectedCost"]!["factors"]![0]!["low"]![0]!["reprice"]!;
        reprice["fromModelId"] = "claude-sonnet-5-5";

        var error = Assert.Throws<InvalidOperationException>(() => EffortDial.Parse(json.ToJsonString()));
        Assert.Contains("must go from the anchor model to the rung model", error.Message);
    }
}
