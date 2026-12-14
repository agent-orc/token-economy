using System.Security.Cryptography;
using System.Text.Json;
using TokenEconomy;
using Xunit;

namespace TokenEconomy.Tests;

public sealed class PriceSnapshotTests
{
    private const string SnapshotDirectory = "src/TokenEconomy/catalog/price-snapshots";

    [Fact]
    public void EverySnapshotIsHashPinnedAndLoadsAsACatalog()
    {
        using var index = ReadIndex();
        foreach (var snapshot in index.RootElement.GetProperty("snapshots").EnumerateArray())
        {
            var bytes = File.ReadAllBytes(SnapshotPath(snapshot.GetProperty("path").GetString()!));
            Assert.Equal(snapshot.GetProperty("sha256").GetString(), Convert.ToHexStringLower(SHA256.HashData(bytes)));

            var catalog = new ModelPriceCatalog(Load(bytes));
            Assert.Equal(snapshot.GetProperty("listings").GetInt32(), catalog.Listings.Count);
            Assert.Equal(snapshot.GetProperty("id").GetString(), snapshot.GetProperty("retrievedOn").GetString());
            var retrievedOn = DateOnly.Parse(snapshot.GetProperty("retrievedOn").GetString()!);
            Assert.All(catalog.Listings, listing => Assert.All(listing.History,
                price => Assert.True(price.VerifiedOn <= retrievedOn)));
        }
    }

    [Fact]
    public void EmbeddedCatalogIsTheCurrentSnapshot()
    {
        using var index = ReadIndex();
        var current = index.RootElement.GetProperty("current").GetString();
        var snapshot = index.RootElement.GetProperty("snapshots").EnumerateArray()
            .Single(item => item.GetProperty("id").GetString() == current);

        Assert.Equal(
            File.ReadAllBytes(SnapshotPath(snapshot.GetProperty("path").GetString()!)),
            File.ReadAllBytes(Path.Combine(RepositoryRoot(), "src/TokenEconomy/catalog/model-prices.json")));
        Assert.Equal(current, index.RootElement.GetProperty("snapshots").EnumerateArray()
            .Max(item => item.GetProperty("retrievedOn").GetString()));
    }

    [Fact]
    public void September29RefreshAddsSonnet55AndChangesNoSharedRate()
    {
        var previous = Load(File.ReadAllBytes(SnapshotPath("model-prices.2026-09-24.json"))).ToDictionary(item => item.ModelId);
        var current = Load(File.ReadAllBytes(SnapshotPath("model-prices.2026-09-29.json")));

        Assert.Equal([KnownModels.ClaudeSonnet55.Value],
            current.Select(item => item.ModelId).Except(previous.Keys));
        Assert.Empty(previous.Keys.Except(current.Select(item => item.ModelId)));
        foreach (var listing in current.Where(item => previous.ContainsKey(item.ModelId)))
        {
            var before = previous[listing.ModelId];
            Assert.Equal(before.DisplayName, listing.DisplayName);
            Assert.Equal(before.ReleaseDate, listing.ReleaseDate);
            Assert.Equal(Rates(before), Rates(listing));
        }

        Assert.Equal(new DateOnly(2026, 9, 24), previous[KnownModels.ClaudeOpus55.Value].History.Single().VerifiedOn);
        Assert.Equal(new DateOnly(2026, 9, 12), previous[KnownModels.Gpt6Astra.Value].History.Single().VerifiedOn);
    }

    [Fact]
    public void October4RefreshAddsOnlyGpt61Sol()
    {
        var previous = Load(File.ReadAllBytes(SnapshotPath("model-prices.2026-09-29.json"))).ToDictionary(item => item.ModelId);
        var current = Load(File.ReadAllBytes(SnapshotPath("model-prices.2026-10-04.json")));

        Assert.Equal([KnownModels.Gpt61Sol.Value], current.Select(item => item.ModelId).Except(previous.Keys));
        Assert.Empty(previous.Keys.Except(current.Select(item => item.ModelId)));
        foreach (var listing in current.Where(item => previous.ContainsKey(item.ModelId)))
        {
            var before = previous[listing.ModelId];
            Assert.Equal(before.DisplayName, listing.DisplayName);
            Assert.Equal(before.ReleaseDate, listing.ReleaseDate);
            Assert.Equal(Rates(before), Rates(listing));
        }
    }

    [Fact]
    public void DecemberRefreshPreservesEarlierGeminiTariffsAndAddsDatedChanges()
    {
        var previous = Load(File.ReadAllBytes(SnapshotPath("model-prices.2026-12-10.json")));
        var catalog = ModelPriceCatalog.Default;
        var cutover = new DateTime(2027, 1, 12, 0, 0, 0, DateTimeKind.Utc);
        foreach (var listing in previous.Where(item => item.Vendor == "google"))
        {
            foreach (var period in listing.History)
            {
                var price = catalog.ResolvePrice(listing.ModelId, period.ValidFrom).Price!;
                Assert.Equal(period with { ValidTo = price.ValidTo, SourceUrls = price.SourceUrls,
                    PromptSizeTiers = price.PromptSizeTiers }, price);
                Assert.Equal(period.SourceUrls, price.SourceUrls);
                Assert.Equal(period.PromptSizeTiers, price.PromptSizeTiers);
                Assert.Equal(period.ValidTo ?? (listing.ModelId.StartsWith("gemini-4-", StringComparison.Ordinal)
                    ? cutover.AddTicks(-1) : null), price.ValidTo);
            }
        }
    }

    [Theory]
    [InlineData("gemini-4-neon", 3.75)]
    [InlineData("gemini-4-hydrogen", 1.875)]
    [InlineData("gemini-4-carbon", 5)]
    [InlineData("gemini-4-argon", 5)]
    public void Gemini4PaidCacheWritesBeginAtTheAnnouncedCutover(string model, decimal writeRate)
    {
        var catalog = ModelPriceCatalog.Default;
        var cutover = new DateTime(2027, 1, 12, 0, 0, 0, DateTimeKind.Utc);
        var usage = new TokenUsage(0, 0, CacheRead: 1_000_000, CacheWrite: 1_000_000);
        var before = catalog.ResolvePrice(model, cutover.AddTicks(-1)).Price!;
        Assert.Null(before.CacheWritePerMTok);

        var cost = catalog.ComputeCost(model, usage, cutover);
        Assert.Equal(PriceStatus.Resolved, cost.Status);
        Assert.Equal(before.CacheReadPerMTok, cost.CacheReadCost);
        Assert.Equal(writeRate, cost.CacheWriteCost);
        Assert.Equal(PriceStatus.UnsupportedCacheRetention,
            catalog.ComputeCost(model, usage with { CacheWriteRetention = CacheWriteRetention.OneHour }, cutover).Status);
    }

    [Fact]
    public void Gemini31ProPreviewUsesWholeRequestPricingAbove200K()
    {
        var catalog = ModelPriceCatalog.Default;
        var at = new DateTime(2026, 12, 13, 0, 0, 0, DateTimeKind.Utc);
        var usage = new TokenUsage(100_000, 10_000, CacheRead: 100_000, PromptTokens: 200_000);
        Assert.Equal(.34m, catalog.ComputeCost(KnownModels.Gemini31ProPreview, usage, at).Total);
        Assert.Equal(.62m, catalog.ComputeCost(KnownModels.Gemini31ProPreview,
            usage with { PromptTokens = 200_001 }, at).Total);
    }

    [Theory]
    [InlineData(272_000, 8, 0.4, 10, 20, 40)]
    [InlineData(272_001, 16, 0.8, 20, 40, 60)]
    public void Gpt63AstraPricesTheWholeRequestAtTheApplicableTier(
        int promptTokens, decimal input, decimal read, decimal write, decimal twelveHourWrite, decimal output)
    {
        var catalog = ModelPriceCatalog.Default;
        var launch = new DateTime(2026, 12, 11, 0, 0, 0, DateTimeKind.Utc);
        var model = KnownModels.Gpt63Astra;
        var usage = new TokenUsage(100_000, 10_000, CacheRead: 100_000, CacheWrite: 50_000, PromptTokens: promptTokens);
        var cost = catalog.ComputeCost(model, usage, launch);
        Assert.Equal(PriceStatus.NoPriceForDate, catalog.ResolvePrice(model, launch.AddTicks(-1)).Status);
        Assert.Equal(PriceStatus.Resolved, cost.Status);
        Assert.Equal((input / 10, read / 10, write / 20, output / 100),
            (cost.InputCost, cost.CacheReadCost, cost.CacheWriteCost, cost.OutputCost));
        Assert.Equal(twelveHourWrite / 20,
            catalog.ComputeCost(model, usage with { CacheWriteRetention = CacheWriteRetention.TwelveHours }, launch).CacheWriteCost);
    }

    [Theory]
    [InlineData("glm-5.4", 1.4, 0.26, 4.4)]
    [InlineData("mimo-v2.6-pro", 0.435, 0.0036, 0.87)]
    [InlineData("mimo-v2.6-flash", 0.14, 0.0028, 0.28)]
    public void DirectApiInventoryHasDatedPricesWithoutFleetRoutes(string model, decimal input, decimal read, decimal output)
    {
        var catalog = ModelPriceCatalog.Default;
        var observed = new DateTime(2026, 12, 15, 0, 0, 0, DateTimeKind.Utc);
        var usage = new TokenUsage(1_000_000, 1_000_000, CacheRead: 1_000_000);
        Assert.Equal(PriceStatus.NoPriceForDate, catalog.ResolvePrice(model, observed.AddTicks(-1)).Status);
        Assert.Equal(input + read + output, catalog.ComputeCost(model, usage, observed).Total);
        Assert.Equal(ModelRouteResolutionStatus.UnknownModel,
            ModelRoutingKnowledgeBase.Default.Resolve(model, "medium").Status);
    }

    private static IEnumerable<string> Rates(ModelListing listing)
        => listing.History.Select(price =>
            $"{price.ValidFrom:O}|{price.InputPerMTok}|{price.CacheReadPerMTok}|{price.CacheWritePerMTok}|{price.OutputPerMTok}|{price.Currency}|{price.Unconfirmed}");

    private static List<ModelListing> Load(byte[] json)
        => JsonSerializer.Deserialize<List<ModelListing>>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;

    private static JsonDocument ReadIndex()
        => JsonDocument.Parse(File.ReadAllText(SnapshotPath("index.json")));

    private static string SnapshotPath(string fileName)
        => Path.Combine(RepositoryRoot(), SnapshotDirectory, fileName);

    private static string RepositoryRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "TokenEconomy.slnx")))
            directory = directory.Parent;
        return directory?.FullName ?? throw new InvalidOperationException("Repository root not found.");
    }
}
