using TokenEconomy;
using Xunit;

namespace TokenEconomy.Tests;

public class ModelPriceCatalogTests
{
    private static readonly DateTime Now = new(2026, 7, 10, 0, 0, 0, DateTimeKind.Utc);

    // A small hand-built catalog so the boundary and fallback cases don't depend on seed values.
    private static ModelPriceCatalog Custom() => new(
    [
        new ModelListing
        {
            ModelId = "test-model",
            Vendor = "test",
            History =
            [
                new ModelPrice { InputPerMTok = 1.00m, OutputPerMTok = 2.00m, CacheReadPerMTok = 0.10m, CacheWritePerMTok = 1.25m, ValidFrom = DateTime.MinValue, ValidTo = new DateTime(2026, 5, 31, 23, 59, 59, DateTimeKind.Utc).AddTicks(9_999_999) },
                new ModelPrice { InputPerMTok = 4.00m, OutputPerMTok = 8.00m, CacheReadPerMTok = 0.40m, CacheWritePerMTok = 5.00m, ValidFrom = new DateTime(2026, 6, 1, 0, 0, 0, DateTimeKind.Utc) },
            ],
        },
        // Priced only from the future — exercises "known model, no price for this date".
        new ModelListing
        {
            ModelId = "future-model",
            History = [new ModelPrice { InputPerMTok = 9.00m, OutputPerMTok = 9.00m, ValidFrom = new DateTime(2030, 1, 1, 0, 0, 0, DateTimeKind.Utc) }],
        },
        // No cache rates — cache tokens must fall back to the input rate, not vanish.
        new ModelListing
        {
            ModelId = "no-cache-model",
            History = [new ModelPrice { InputPerMTok = 10.00m, OutputPerMTok = 20.00m, ValidFrom = DateTime.MinValue }],
        },
        // Known but never priced.
        new ModelListing { ModelId = "unpriced-model", Note = "no price yet" },
    ]);

    [Fact]
    public void ComputeCost_SumsEveryComponent()
    {
        var breakdown = ModelPriceCatalog.Default.ComputeCost(
            "claude-opus-4-8",
            new TokenUsage(Input: 1_000_000, Output: 1_000_000, CacheRead: 1_000_000, CacheWrite: 1_000_000),
            Now);

        Assert.Equal(PriceStatus.Resolved, breakdown.Status);
        Assert.True(breakdown.HasPrice);
        Assert.Equal("USD", breakdown.Currency);
        Assert.Equal(5.00m, breakdown.InputCost);
        Assert.Equal(25.00m, breakdown.OutputCost);
        Assert.Equal(0.50m, breakdown.CacheReadCost);
        Assert.Equal(6.25m, breakdown.CacheWriteCost);
        Assert.Equal(36.75m, breakdown.Total);
        Assert.False(breakdown.Unconfirmed);
    }

    [Fact]
    public void ComputeCost_ScalesByTokenCount()
    {
        // Opus 4.8 input is $5 / MTok → 250k input tokens = $1.25.
        var breakdown = ModelPriceCatalog.Default.ComputeCost("claude-opus-4-8", new TokenUsage(250_000, 0), Now);
        Assert.Equal(1.25m, breakdown.Total);
    }

    [Fact]
    public void ComputeCost_ZeroUsage_IsZeroNotNull_WhenPriced()
    {
        var breakdown = ModelPriceCatalog.Default.ComputeCost("claude-opus-4-8", default, Now);
        Assert.Equal(PriceStatus.Resolved, breakdown.Status);
        Assert.Equal(0m, breakdown.Total);   // priced-but-empty is 0, which is different from "no price" (null)
    }

    [Theory]
    [InlineData("claude-opus-4-8")]
    [InlineData("Claude-Opus-4-8")]   // case-insensitive
    [InlineData("claude-opus-4.8")]   // dot/dash folded
    [InlineData(" claude-opus-4-8 ")] // trimmed
    public void Find_NormalizesLookupKeys(string id)
    {
        var listing = ModelPriceCatalog.Default.Find(id);
        Assert.NotNull(listing);
        Assert.Equal("claude-opus-4-8", listing!.ModelId);
    }

    [Fact]
    public void Find_ResolvesAliases()
    {
        Assert.Equal("claude-haiku-4-5", ModelPriceCatalog.Default.Find("claude-haiku-4-5-20251001")?.ModelId);
        // gpt-5.6 is a compatibility alias of gpt-5.6-sol, and dot/dash folding makes gpt-5-6 resolve too.
        Assert.Equal("gpt-5.6-sol", ModelPriceCatalog.Default.Find("gpt-5.6-sol")?.ModelId);
        Assert.Equal("gpt-5.6-sol", ModelPriceCatalog.Default.Find("gpt-5-6")?.ModelId);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("totally-made-up-model")]
    public void UnknownModel_IsExplicit_NeverSilentZero(string? model)
    {
        var resolution = ModelPriceCatalog.Default.ResolvePrice(model, Now);
        Assert.Equal(PriceStatus.UnknownModel, resolution.Status);
        Assert.False(resolution.Found);
        Assert.Null(resolution.Price);

        var breakdown = ModelPriceCatalog.Default.ComputeCost(model, new TokenUsage(1_000, 1_000), Now);
        Assert.Equal(PriceStatus.UnknownModel, breakdown.Status);
        Assert.False(breakdown.HasPrice);
        Assert.Null(breakdown.Total);   // never $0
    }

    [Fact]
    public void KnownButUnpriced_ResolvesToNoPriceForDate_NotZero()
    {
        var breakdown = Custom().ComputeCost("unpriced-model", new TokenUsage(1_000, 1_000), Now);
        Assert.Equal(PriceStatus.NoPriceForDate, breakdown.Status);
        Assert.Equal("unpriced-model", breakdown.ModelId);   // model WAS found, just not priced
        Assert.False(breakdown.HasPrice);
        Assert.Null(breakdown.Total);
    }

    [Fact]
    public void Gpt55_UppercaseRecordedId_ResolvesToCanonicalPublishedPrice()
    {
        var breakdown = ModelPriceCatalog.Default.ComputeCost(
            " GPT-5.5 ",
            new TokenUsage(Input: 10_000_000, Output: 800_000),
            new DateTime(2026, 8, 11, 0, 0, 0, DateTimeKind.Utc));

        Assert.Equal(PriceStatus.Resolved, breakdown.Status);
        Assert.Equal("gpt-5.5", breakdown.ModelId);
        Assert.Equal(50.00m, breakdown.InputCost);
        Assert.Equal(24.00m, breakdown.OutputCost);
        Assert.Equal(74.00m, breakdown.Total);
        Assert.False(breakdown.Unconfirmed);
    }

    [Fact]
    public void Gpt55_BeforeApiRelease_RemainsNoPriceForDate()
    {
        var breakdown = ModelPriceCatalog.Default.ComputeCost(
            "GPT-5.5",
            new TokenUsage(1_000, 1_000),
            new DateTime(2026, 4, 23, 23, 59, 59, DateTimeKind.Utc));

        Assert.Equal(PriceStatus.NoPriceForDate, breakdown.Status);
        Assert.Equal("gpt-5.5", breakdown.ModelId);
        Assert.Null(breakdown.Total);
    }

    [Fact]
    public void ComputeCost_Gpt56Sol_UsesPublishedStandardRates()
    {
        var breakdown = ModelPriceCatalog.Default.ComputeCost(
            "gpt-5.6",
            new TokenUsage(Input: 1_000_000, Output: 1_000_000, CacheRead: 1_000_000, CacheWrite: 1_000_000),
            new DateTime(2026, 8, 9, 0, 0, 0, DateTimeKind.Utc));

        Assert.Equal(PriceStatus.Resolved, breakdown.Status);
        Assert.Equal("gpt-5.6-sol", breakdown.ModelId);
        Assert.Equal(5.00m, breakdown.InputCost);
        Assert.Equal(30.00m, breakdown.OutputCost);
        Assert.Equal(0.50m, breakdown.CacheReadCost);
        Assert.Equal(6.25m, breakdown.CacheWriteCost);
        Assert.Equal(41.75m, breakdown.Total);
        Assert.False(breakdown.Unconfirmed);
    }

    [Fact]
    public void Gpt56PriceChanges_ResolveAcrossTheJuly30Boundary()
    {
        var changedAt = new DateTime(2026, 7, 30, 0, 0, 0, DateTimeKind.Utc);

        var terraBefore = ModelPriceCatalog.Default.ResolvePrice("gpt-5.6-terra", changedAt.AddTicks(-1)).Price!;
        var terraAfter = ModelPriceCatalog.Default.ResolvePrice("gpt-5.6-terra", changedAt).Price!;
        Assert.Equal((2.50m, 15.00m, 0.25m, 3.125m),
            (terraBefore.InputPerMTok, terraBefore.OutputPerMTok, terraBefore.CacheReadPerMTok, terraBefore.CacheWritePerMTok));
        Assert.Equal((2.00m, 12.00m, 0.20m, 2.50m),
            (terraAfter.InputPerMTok, terraAfter.OutputPerMTok, terraAfter.CacheReadPerMTok, terraAfter.CacheWritePerMTok));

        var lunaBefore = ModelPriceCatalog.Default.ResolvePrice("gpt-5.6-luna", changedAt.AddTicks(-1)).Price!;
        var lunaAfter = ModelPriceCatalog.Default.ResolvePrice("gpt-5.6-luna", changedAt).Price!;
        Assert.Equal((1.00m, 6.00m, 0.10m, 1.25m),
            (lunaBefore.InputPerMTok, lunaBefore.OutputPerMTok, lunaBefore.CacheReadPerMTok, lunaBefore.CacheWritePerMTok));
        Assert.Equal((0.20m, 1.20m, 0.02m, 0.25m),
            (lunaAfter.InputPerMTok, lunaAfter.OutputPerMTok, lunaAfter.CacheReadPerMTok, lunaAfter.CacheWritePerMTok));
    }

    [Fact]
    public void DateBeforeFirstEntry_IsNoPriceForDate()
    {
        var catalog = Custom();
        var before = catalog.ResolvePrice("future-model", Now);
        Assert.Equal(PriceStatus.NoPriceForDate, before.Status);
        Assert.Equal("future-model", before.ModelId);

        var after = catalog.ResolvePrice("future-model", new DateTime(2031, 1, 1, 0, 0, 0, DateTimeKind.Utc));
        Assert.Equal(PriceStatus.Resolved, after.Status);
        Assert.Equal(9.00m, after.Price!.InputPerMTok);
    }

    [Fact]
    public void ResolvePrice_ValidFromBoundaryIsInclusive()
    {
        var catalog = Custom();
        var boundary = new DateTime(2026, 6, 1, 0, 0, 0, DateTimeKind.Utc);

        // Exactly at ValidFrom → the newer entry applies (boundary is inclusive).
        Assert.Equal(4.00m, catalog.ResolvePrice("test-model", boundary).Price!.InputPerMTok);
        // One tick earlier → the previous entry still applies.
        Assert.Equal(1.00m, catalog.ResolvePrice("test-model", boundary.AddTicks(-1)).Price!.InputPerMTok);
    }

    [Fact]
    public void ComputeCost_UsesPriceValidAtRunTime()
    {
        var catalog = Custom();
        // 250k input tokens at the old rate ($1) = $0.25; at the new rate ($4) = $1.00.
        var old = catalog.ComputeCost("test-model", new TokenUsage(250_000, 0), new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc));
        var current = catalog.ComputeCost("test-model", new TokenUsage(250_000, 0), Now);
        Assert.Equal(0.25m, old.Total);
        Assert.Equal(1.00m, current.Total);
    }

    [Fact]
    public void Cost_ExposesListPriceCaveatAndDateBoundedDevelopment()
    {
        var catalog = Custom();
        var cost = catalog.Cost("test-model", 1_000_000, 0, Now);
        var development = catalog.PriceDevelopment("test-model");

        Assert.Equal(4.00m, cost.Total);
        Assert.Equal(ModelPrice.EstimatedListPricesCaveat, cost.Caveat);
        Assert.True(cost.IsEstimatedListPrice);
        Assert.Equal(2, development.Count);
        Assert.NotNull(development[0].ValidTo);
    }

    [Fact]
    public void DateAfterExplicitValidityPeriod_IsNoPriceForDate()
    {
        var catalog = new ModelPriceCatalog([
            new ModelListing { ModelId = "expired", History = [new ModelPrice { InputPerMTok = 1m, OutputPerMTok = 1m, ValidFrom = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc), ValidTo = new DateTime(2026, 1, 31, 0, 0, 0, DateTimeKind.Utc) }] }
        ]);
        var result = catalog.Cost("expired", 1_000_000, 0, new DateTime(2026, 2, 1, 0, 0, 0, DateTimeKind.Utc));
        Assert.Equal(PriceStatus.NoPriceForDate, result.Status);
        Assert.Null(result.Total);
    }

    [Fact]
    public void Sonnet5_CancelledSeptemberIncreaseNeverBecomesAnEffectiveTariff()
    {
        var cancelledBoundary = new DateTime(2026, 9, 1, 0, 0, 0, DateTimeKind.Utc);
        var history = ModelPriceCatalog.Default.PriceDevelopment("claude-sonnet-5");
        Assert.Contains("cancelled on 2026-08-10", Assert.Single(history).Note);
        foreach (var at in new[] { cancelledBoundary.AddTicks(-1), cancelledBoundary, cancelledBoundary.AddDays(12) })
        {
            var price = ModelPriceCatalog.Default.ResolvePrice("claude-sonnet-5", at).Price!;
            Assert.Equal((2m, 10m, 0.2m, 2.5m),
                (price.InputPerMTok, price.OutputPerMTok, price.CacheReadPerMTok, price.CacheWritePerMTok));
        }
    }

    [Fact]
    public void SolPriceChange_ResolvesAtAugust21_WithoutInventedFutureExpiry()
    {
        var changedAt = new DateTime(2026, 8, 21, 0, 0, 0, DateTimeKind.Utc);
        var catalog = ModelPriceCatalog.Default;
        var before = catalog.ResolvePrice(KnownModels.Gpt56Sol, changedAt.AddTicks(-1)).Price!;
        var after = catalog.ResolvePrice(KnownModels.Gpt56Sol, changedAt).Price!;
        Assert.Equal((5m, 30m, 0.5m, 6.25m),
            (before.InputPerMTok, before.OutputPerMTok, before.CacheReadPerMTok, before.CacheWritePerMTok));
        Assert.Equal((4m, 20m, 0.4m, 5m),
            (after.InputPerMTok, after.OutputPerMTok, after.CacheReadPerMTok, after.CacheWritePerMTok));
        Assert.Equal(changedAt.AddTicks(-1), before.ValidTo);
        Assert.Equal(new DateTime(2026, 10, 20, 0, 0, 0, DateTimeKind.Utc).AddTicks(-1), after.ValidTo);
        Assert.Equal(4, catalog.PriceDevelopment(KnownModels.Gpt56Sol).Count);
    }

    [Fact]
    public void SolPromotionEnd_ResolvesToStandardRateAndLongContextCacheWrites()
    {
        var changedAt = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        var catalog = ModelPriceCatalog.Default;
        var before = catalog.ResolvePrice(KnownModels.Gpt56Sol, changedAt.AddTicks(-1)).Price!;
        var after = catalog.ResolvePrice(KnownModels.Gpt56Sol, changedAt).Price!;
        Assert.Equal(4m, before.InputPerMTok);
        Assert.Equal(changedAt.AddTicks(-1), before.ValidTo);
        Assert.Equal((5m, 30m, .5m, 6.25m), (after.InputPerMTok, after.OutputPerMTok, after.CacheReadPerMTok, after.CacheWritePerMTok));
        Assert.Equal(new DateOnly(2026, 12, 10), after.VerifiedOn);

        var usage = new TokenUsage(0, 0, CacheWrite: 1_000_000, PromptTokens: 272_001,
            CacheWriteRetention: CacheWriteRetention.TwelveHours);
        Assert.Equal(25m, catalog.ComputeCost(KnownModels.Gpt56Sol, usage, changedAt).Total);
    }

    [Fact]
    public void MissingTierCacheRatesUseTierInputEvenWhenBaseHasCacheRates()
    {
        var catalog = new ModelPriceCatalog([new ModelListing
        {
            ModelId = "tiered",
            History = [new ModelPrice
            {
                InputPerMTok = 2m, OutputPerMTok = 4m, CacheReadPerMTok = .2m, CacheWritePerMTok = 2.5m,
                PromptSizeTiers = [new PromptSizePriceTier { MinPromptTokens = 100_000, InputPerMTok = 5m, OutputPerMTok = 8m }],
            }],
        }]);
        var usage = new TokenUsage(0, 0, CacheRead: 60_000, CacheWrite: 40_000, PromptTokens: 100_000);
        var cost = catalog.ComputeCost("tiered", usage, Now);

        Assert.Equal(.30m, cost.CacheReadCost);
        Assert.Equal(.20m, cost.CacheWriteCost);
        Assert.Equal(.50m, cost.Total);
    }

    [Theory]
    [InlineData(CacheWriteRetention.OneHour)]
    [InlineData(CacheWriteRetention.TwelveHours)]
    public void FreeBaseInputDoesNotCrashTieredRetentionPricing(CacheWriteRetention retention)
    {
        var catalog = new ModelPriceCatalog([new ModelListing
        {
            ModelId = "free-base",
            History = [new ModelPrice
            {
                InputPerMTok = 0m, OutputPerMTok = 1m,
                CacheWriteOneHourPerMTok = 1m, CacheWriteTwelveHourPerMTok = 2m,
                PromptSizeTiers = [new PromptSizePriceTier { MinPromptTokens = 100_000, InputPerMTok = 2m, OutputPerMTok = 4m }],
            }],
        }]);
        var usage = new TokenUsage(100_000, 0, PromptTokens: 100_000, CacheWriteRetention: retention);
        Assert.Equal(.2m, catalog.ComputeCost("free-base", usage, Now).Total);

        var write = catalog.ComputeCost("free-base", usage with { Input = 0, CacheWrite = 100_000 }, Now);
        Assert.Equal(PriceStatus.UnsupportedCacheRetention, write.Status);
        Assert.Null(write.Total);
    }

    [Fact]
    public void CacheCost_FallsBackToInputRate_WhenNoCacheRate()
    {
        var catalog = Custom();
        var breakdown = catalog.ComputeCost("no-cache-model", new TokenUsage(0, 0, CacheRead: 1_000_000, CacheWrite: 1_000_000), Now);
        // input rate is $10 / MTok, applied to both cache-read and cache-write tokens.
        Assert.Equal(10.00m, breakdown.CacheReadCost);
        Assert.Equal(10.00m, breakdown.CacheWriteCost);
        Assert.Equal(20.00m, breakdown.Total);
    }

    [Fact]
    public void Unconfirmed_Price_SurfacesOnBreakdown()
    {
        // A host may supply a provisional tariff even when every default price is confirmed.
        var catalog = new ModelPriceCatalog([
            new ModelListing { ModelId = "provisional", History = [
                new ModelPrice { InputPerMTok = 5m, OutputPerMTok = 25m, Unconfirmed = true }
            ] }
        ]);
        var breakdown = catalog.ComputeCost("provisional", new TokenUsage(1_000_000, 0), Now);
        Assert.Equal(PriceStatus.Resolved, breakdown.Status);
        Assert.True(breakdown.Unconfirmed);
        Assert.Equal(5.00m, breakdown.Total);   // still computed, just flagged
    }

    [Fact]
    public void ComputeCost_IsDeterministic()
    {
        var usage = new TokenUsage(123_456, 78_910, 4_096, 2_048);
        var a = ModelPriceCatalog.Default.ComputeCost("claude-opus-4-8", usage, Now);
        var b = ModelPriceCatalog.Default.ComputeCost("claude-opus-4-8", usage, Now);
        Assert.Equal(a, b);   // record value-equality
    }

    [Fact]
    public void NegativeTokenCounts_ContributeNothing()
    {
        var breakdown = ModelPriceCatalog.Default.ComputeCost("claude-opus-4-8", new TokenUsage(-5, -5, -5, -5), Now);
        Assert.Equal(0m, breakdown.Total);
    }

    [Fact]
    public void Constructor_RejectsBlankModelId()
        => Assert.Throws<ArgumentException>(() => new ModelPriceCatalog([new ModelListing { ModelId = "  " }]));

    [Fact]
    public void Constructor_RejectsDuplicateKeys()
        => Assert.Throws<ArgumentException>(() => new ModelPriceCatalog(
        [
            new ModelListing { ModelId = "dup" },
            new ModelListing { ModelId = "DUP" },   // collides after normalization
        ]));

    [Fact]
    public void Constructor_RejectsOverlapHiddenByAnIntermediateShortPeriod()
        => Assert.Throws<ArgumentException>(() => new ModelPriceCatalog(
        [
            new ModelListing
            {
                ModelId = "overlapping-history",
                History =
                [
                    new ModelPrice { InputPerMTok = 1m, OutputPerMTok = 1m, ValidFrom = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc), ValidTo = new DateTime(2026, 12, 31, 0, 0, 0, DateTimeKind.Utc) },
                    new ModelPrice { InputPerMTok = 2m, OutputPerMTok = 2m, ValidFrom = new DateTime(2026, 2, 1, 0, 0, 0, DateTimeKind.Utc), ValidTo = new DateTime(2026, 2, 2, 0, 0, 0, DateTimeKind.Utc) },
                    new ModelPrice { InputPerMTok = 3m, OutputPerMTok = 3m, ValidFrom = new DateTime(2026, 3, 1, 0, 0, 0, DateTimeKind.Utc) },
                ],
            },
        ]));
}
