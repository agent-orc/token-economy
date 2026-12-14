using TokenEconomy;
using Xunit;

namespace TokenEconomy.Tests;

public class ModelEfficiencySeedTests
{
    private static readonly ModelEfficiencyMatrix Matrix = ModelEfficiencyMatrix.Default;

    private static CostClass LatestCostClass(string model)
    {
        var latestPriceStart = ModelPriceCatalog.Default.PriceDevelopment(model).Max(price => price.ValidFrom);
        return Matrix.CostClassOf(model, latestPriceStart);
    }

    [Fact]
    public void EveryCatalogModelForAFleetVendor_HasExactlyOneProfile()
    {
        var fleetVendors = ModelRoutingKnowledgeBase.Default.Providers.Select(provider => provider.Id).ToHashSet<string?>();
        Assert.Equal(ModelPriceCatalog.Default.Listings.Count(listing => fleetVendors.Contains(listing.Vendor)),
            Matrix.Profiles.Count);
        foreach (var listing in ModelPriceCatalog.Default.Listings)
            Assert.Equal(fleetVendors.Contains(listing.Vendor), Matrix.Find(listing.ModelId) is not null);
    }

    [Fact]
    public void EveryProfile_ResolvesInTheCatalogAndRoutableModelsHaveEffortLevels()
    {
        foreach (var profile in Matrix.Profiles)
        {
            Assert.NotNull(ModelPriceCatalog.Default.Find(profile.ModelId));
            if (!profile.Restricted)
                Assert.NotEmpty(profile.EffortLevels);
        }
    }

    [Fact]
    public void EveryProfile_HasCatalogDerivedCostAtItsLatestPrice()
    {
        foreach (var profile in Matrix.Profiles)
        {
            if (!ModelPriceCatalog.Default.PriceDevelopment(profile.ModelId).Any())
                continue; // Restricted announcement-only models have no published price.
            Assert.NotEqual(CostClass.Unknown, LatestCostClass(profile.ModelId));
        }
    }

    [Fact]
    public void OpusFamily_IsFrontier_AndPremiumCost()
    {
        foreach (var id in new[] { "claude-opus-5", "claude-opus-4-8", "claude-opus-4-7", "claude-opus-4-6", "claude-opus-4-5" })
        {
            Assert.Equal(CapabilityTier.Frontier, Matrix.Find(id)!.Tier);
            Assert.Equal(CostClass.Premium, LatestCostClass(id));
        }
    }

    [Fact]
    public void Opus5_IsOnboarded_OnTheSameLadderAsTheRestOfTheOpusFamily()
    {
        var opus5 = Matrix.Find("claude-opus-5");
        Assert.NotNull(opus5);
        Assert.Equal(CapabilityTier.Frontier, opus5!.Tier);
        Assert.Equal(Cli.Claude, Matrix.CliOf("claude-opus-5"));
        Assert.Equal(CostClass.Premium, LatestCostClass("claude-opus-5"));
        Assert.False(opus5.Restricted);
        Assert.False(opus5.Deprecated);
        // Same reasoning-effort ladder as the Opus generation it supersedes — nothing bespoke.
        Assert.Equal(Matrix.Find("claude-opus-4-8")!.EffortLevels, opus5.EffortLevels);
    }

    [Fact]
    public void Sonnet5_IsEquivalentFallback_WhileOlderSonnetModelsRemainUnsupported()
    {
        var sonnet5 = Matrix.Find("claude-sonnet-5")!;
        Assert.Equal(CapabilityTier.Frontier, sonnet5.Tier);
        Assert.Equal(ModelRoutingStatus.FallbackOnly, sonnet5.RoutingStatus);
        Assert.Equal(PolicyEvidenceStatus.Provisional, sonnet5.EvidenceStatus);
        Assert.Equal(CostClass.Standard, LatestCostClass("claude-sonnet-5"));

        foreach (var id in new[] { "claude-sonnet-4-6", "claude-sonnet-4-5" })
        {
            Assert.Equal(CapabilityTier.Balanced, Matrix.Find(id)!.Tier);
            Assert.Equal(ModelRoutingStatus.Unsupported, Matrix.Find(id)!.RoutingStatus);
            Assert.Equal(CostClass.Standard, LatestCostClass(id));
        }
    }

    [Fact]
    public void Astra_IsSupportedWithProvisionalFitAndDatedPricing()
    {
        var astra = Matrix.Find(KnownModels.Gpt6Astra)!;

        Assert.Equal(CapabilityTier.Frontier, astra.Tier);
        Assert.Equal(ModelRoutingStatus.Selectable, astra.RoutingStatus);
        Assert.Equal(PolicyEvidenceStatus.Provisional, astra.EvidenceStatus);
        Assert.True(astra.Provisional);
        Assert.Equal(CostClass.Premium, Matrix.CostClassOf(KnownModels.Gpt6Astra, new DateTime(2026, 9, 11, 0, 0, 0, DateTimeKind.Utc)));
        Assert.Equal(new[] { RoutingWorkflowRole.CoreTask }, astra.WorkflowRoles);
    }

    [Fact]
    public void Haiku_IsLight_EconomyCost_AndCapsAtMediumEffort()
    {
        var haiku = Matrix.Find("claude-haiku-4-5")!;
        Assert.Equal(CapabilityTier.Light, haiku.Tier);
        Assert.Equal(CostClass.Economy, LatestCostClass("claude-haiku-4-5"));
        Assert.DoesNotContain(EffortLevel.High, haiku.EffortLevels);
    }

    [Theory]
    [InlineData("gpt-5.6-luna", CostClass.Economy)]
    [InlineData("gpt-5.6-terra", CostClass.Standard)]
    [InlineData("gpt-5.6-sol", CostClass.Premium)]
    [InlineData("gpt-5.4-mini", CostClass.Economy)]
    [InlineData("gpt-5.5", CostClass.Premium)]
    [InlineData("gpt-5.5-pro", CostClass.Premium)]
    [InlineData("gpt-5.5-cyber-preview", CostClass.Premium)]
    public void PricedGptFamily_RunsOnCodex_WithCatalogDerivedCost(string id, CostClass expected)
    {
        Assert.Equal(Cli.Codex, Matrix.CliOf(id));
        Assert.Equal(expected, LatestCostClass(id));
    }

    [Fact]
    public void LegacyGptModels_RunOnCodex_AndHaveCatalogDerivedEconomyCost()
    {
        foreach (var id in new[] { "gpt-5", "gpt-5-codex" })
        {
            Assert.Equal(Cli.Codex, Matrix.CliOf(id));
            Assert.Equal(CostClass.Economy, LatestCostClass(id));
        }
    }

    [Fact]
    public void Opus41_IsDeprecated()
        => Assert.True(Matrix.Find("claude-opus-4-1")!.Deprecated);

    [Fact]
    public void Profiles_AreAProjectionOfTheRoutingKnowledgeBase()
    {
        foreach (var model in ModelRoutingKnowledgeBase.Default.Models)
        {
            var profile = Matrix.Find(model.CanonicalId)!;
            Assert.Equal(model.CapabilityTier, profile.Tier);
            Assert.Equal(model.RoutingStatus, profile.RoutingStatus);
            Assert.Equal(model.EvidenceStatus, profile.EvidenceStatus);
            Assert.Equal(model.Provisional, profile.Provisional);
        }
    }
}
