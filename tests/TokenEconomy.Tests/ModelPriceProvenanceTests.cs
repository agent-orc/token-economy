using System.Text.Json;
using TokenEconomy;
using Xunit;

namespace TokenEconomy.Tests;

public class ModelPriceProvenanceTests
{
    [Fact]
    public void TerraAndCarbonHaveOfficialPricesAndCarbonRemainsRestricted()
    {
        var catalog = ModelPriceCatalog.Default;
        var terra = Assert.Single(catalog.Find("gpt-6.1-terra")!.History);
        Assert.Equal(1m, terra.InputPerMTok);
        Assert.Equal(.05m, terra.CacheReadPerMTok);
        Assert.Equal(5m, terra.OutputPerMTok);
        var carbonListing = catalog.Find("gemini-4-carbon")!;
        var standardCutover = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        var carbon = catalog.ResolvePrice(KnownModels.Gemini4Carbon, standardCutover).Price!;
        Assert.Equal((4m, .2m, 20m), (carbon.InputPerMTok, carbon.CacheReadPerMTok, carbon.OutputPerMTok));
        Assert.False(carbon.CacheWriteSupported);
        Assert.Equal(new DateOnly(2026, 12, 10), carbon.VerifiedOn);
        var intro = catalog.ResolvePrice(KnownModels.Gemini4Carbon, standardCutover.AddTicks(-1)).Price!;
        Assert.Equal((2m, .1m, 10m), (intro.InputPerMTok, intro.CacheReadPerMTok, intro.OutputPerMTok));
        Assert.Equal(PriceStatus.NoPriceForDate, catalog.ResolvePrice(KnownModels.Gemini4Carbon, intro.ValidFrom.AddTicks(-1)).Status);
        Assert.Equal("general", carbonListing.Availability);
        var knowledge = ModelRoutingKnowledgeBase.Default;
        Assert.True(knowledge.Resolve("gpt-6.1-terra", "low").IsResolved);
        Assert.Equal(ModelRouteResolutionStatus.RestrictedModel,
            knowledge.Resolve("gemini-4-carbon", "low").Status);
    }

    [Fact]
    public void EveryDefaultModel_HasPositiveDatedPricesAndPrimarySources()
    {
        foreach (var listing in ModelPriceCatalog.Default.Listings)
        {
            if (listing.History.Count == 0)
            {
                Assert.Equal("restricted", listing.Availability);
                Assert.NotNull(listing.ReleasePost);
                continue;
            }
            foreach (var price in listing.History)
            {
                Assert.True(price.ValidFrom > DateTime.UnixEpoch);
                Assert.Equal(DateTimeKind.Utc, price.ValidFrom.Kind);
                Assert.NotNull(price.VerifiedOn);
                Assert.InRange(price.VerifiedOn.Value, new DateOnly(2026, 9, 12), new DateOnly(2026, 12, 21));
                Assert.NotEmpty(price.SourceUrls);
                Assert.All(price.SourceUrls, source => Assert.True(Uri.TryCreate(source, UriKind.Absolute, out var uri) && uri.Scheme == "https"));
                Assert.False(price.Unconfirmed);
                Assert.NotNull(price.ValidFromBasis);
            }

            var first = listing.History.MinBy(price => price.ValidFrom)!;
            Assert.Equal(PriceStatus.NoPriceForDate,
                ModelPriceCatalog.Default.ResolvePrice(listing.ModelId, first.ValidFrom.AddTicks(-1)).Status);
            Assert.Equal(PriceStatus.Resolved,
                ModelPriceCatalog.Default.ResolvePrice(listing.ModelId, first.ValidFrom).Status);
        }
    }

    [Theory]
    [InlineData("claude-opus-5-5", 12, 10)]
    [InlineData("gpt-6-sol", 9, 29)]
    [InlineData("gpt-6-luna", 9, 29)]
    public void September22Models_RetainPrimarySourcesAndExpectedVerification(string model, int month, int day)
    {
        var listing = ModelPriceCatalog.Default.Find(model)!;
        var price = listing.History[0];

        Assert.Equal(new DateOnly(2026, 9, 22), listing.ReleaseDate);
        Assert.Equal(new DateOnly(2026, month, day), price.VerifiedOn);
        Assert.Contains("retrieved 2026-09-24", price.Source);
        Assert.Contains("Re-verified unchanged on 2026-09-29", price.Source);
        Assert.Equal("provider-announced-date", price.ValidFromBasis);
        Assert.False(price.Unconfirmed);
        Assert.All(price.SourceUrls, url => Assert.DoesNotContain("wikipedia", url, StringComparison.OrdinalIgnoreCase));
    }

    [Theory]
    [InlineData("gpt-5", 2025, 8, 7)]
    [InlineData("gpt-5-codex", 2025, 9, 23)]
    [InlineData("gpt-5.5", 2026, 4, 24)]
    [InlineData("gpt-5.5-pro", 2026, 4, 24)]
    [InlineData("claude-opus-4-1", 2025, 8, 5)]
    public void BackfilledPrice_StartsAtApiPublicationDay(string model, int year, int month, int day)
    {
        var price = ModelPriceCatalog.Default.PriceDevelopment(model).First();
        Assert.Equal(new DateTime(year, month, day, 0, 0, 0, DateTimeKind.Utc), price.ValidFrom);
        Assert.Equal("provider-announced-date", price.ValidFromBasis);
    }

    [Fact]
    public void Cyber_SeparatesConfirmedNumericalPriceFromInferredHistoricalStart()
    {
        var price = Assert.Single(ModelPriceCatalog.Default.PriceDevelopment("gpt-5.5-cyber-preview"));
        Assert.False(price.Unconfirmed);
        Assert.Equal("release-date-inference", price.ValidFromBasis);
        Assert.Contains("no numeric tariff", price.Note);
    }

    [Fact]
    public void OptionalProvenance_PreservesOlderHostSuppliedJsonAndRoundTripsNewFields()
    {
        var legacy = JsonSerializer.Deserialize<ModelPrice>("""{"InputPerMTok":1,"OutputPerMTok":2}""")!;
        Assert.Empty(legacy.SourceUrls);
        Assert.Null(legacy.VerifiedOn);
        Assert.Null(legacy.ValidFromBasis);

        var sourced = legacy with
        {
            SourceUrls = ["https://example.com/prices"],
            VerifiedOn = new DateOnly(2026, 9, 12),
            ValidFromBasis = "provider-announced-date"
        };
        var copy = JsonSerializer.Deserialize<ModelPrice>(JsonSerializer.Serialize(sourced))!;
        Assert.Equal(sourced.SourceUrls, copy.SourceUrls);
        Assert.Equal(sourced.VerifiedOn, copy.VerifiedOn);
        Assert.Equal(sourced.ValidFromBasis, copy.ValidFromBasis);
    }
}
