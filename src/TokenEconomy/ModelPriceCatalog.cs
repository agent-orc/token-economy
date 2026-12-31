namespace TokenEconomy;

/// <summary>
/// The single library of per-model API prices, with history, plus the pure cost API over it.
/// A run's cost is computed with the price that was valid at the run's UTC timestamp
/// (<see cref="ResolvePrice(string, DateTime)"/> / <see cref="ComputeCost(string, TokenUsage, DateTime)"/>), so this replaces scattered hardcoded
/// price tables with one deterministic, unit-tested source of truth.
/// </summary>
/// <remarks>
/// The catalog is immutable and deterministic: the same inputs always yield the same result, and it
/// has no logging or I/O. Unknown or unpriced models are reported explicitly through
/// <see cref="PriceStatus"/> — never as a silent zero cost. Use <see cref="Default"/> for the seeded
/// catalog, or construct one from your own <see cref="ModelListing"/> set.
/// </remarks>
public sealed class ModelPriceCatalog
{
    private readonly List<ModelListing> _listings;
    private readonly Dictionary<string, ModelListing> _byKey;

    /// <summary>Build a catalog from a set of listings. Ids and aliases are indexed case- and dot/dash-insensitively.</summary>
    /// <exception cref="ArgumentException">A listing has a blank id, or two listings collide on the same normalized id/alias.</exception>
    public ModelPriceCatalog(IEnumerable<ModelListing> listings)
    {
        _listings = [.. listings];
        _byKey = new Dictionary<string, ModelListing>(StringComparer.Ordinal);
        foreach (var listing in _listings)
        {
            if (string.IsNullOrWhiteSpace(listing.ModelId))
                throw new ArgumentException("A ModelListing must have a non-empty ModelId.", nameof(listings));
            Index(listing.ModelId, listing);
            foreach (var alias in listing.Aliases)
                Index(alias, listing);
            ValidatePeriods(listing);
        }
    }

    private void Index(string key, ModelListing listing)
    {
        var normalized = Normalize(key);
        if (normalized.Length == 0) return;
        if (_byKey.TryGetValue(normalized, out var existing) && !ReferenceEquals(existing, listing))
            throw new ArgumentException($"Duplicate model key '{key}' (normalized '{normalized}').", nameof(listing));
        _byKey[normalized] = listing;
    }

    /// <summary>Every listing in the catalog, in the order supplied. The "list endpoint" for catalogs.</summary>
    public IReadOnlyList<ModelListing> Listings => _listings;

    /// <summary>The repository-backed catalog of known Claude and OpenAI GPT model families.</summary>
    public static ModelPriceCatalog Default { get; } = new(ModelPriceCatalogData.LoadDefault());

    /// <summary>Find the listing for a model id or alias, or null if it is not in the catalog. Case- and dot/dash-insensitive.</summary>
    public ModelListing? Find(string? model)
    {
        if (string.IsNullOrWhiteSpace(model)) return null;
        return _byKey.TryGetValue(Normalize(model), out var listing) ? listing : null;
    }

    /// <summary>Find the listing for a typed model id, or null if it is not in the catalog.</summary>
    public ModelListing? Find(ModelId model) => Find((string)model);

    /// <summary>
    /// Returns the complete dated price development for a model, ordered by period start. An
    /// unknown model returns an empty sequence; consumers can render this directly as a price-over-time view.
    /// </summary>
    public IReadOnlyList<ModelPrice> PriceDevelopment(string? model)
        => Find(model)?.History.OrderBy(price => price.ValidFrom).ToArray() ?? [];

    /// <summary>Returns the complete dated price development for a typed model id.</summary>
    public IReadOnlyList<ModelPrice> PriceDevelopment(ModelId model) => PriceDevelopment((string)model);

    /// <summary>
    /// Resolve the price in effect for <paramref name="model"/> at <paramref name="atUtc"/> (a UTC instant).
    /// The chosen entry is the one with the greatest <see cref="ModelPrice.ValidFrom"/> that is
    /// &lt;= <paramref name="atUtc"/> (the boundary is inclusive).
    /// </summary>
    public PriceResolution ResolvePrice(string? model, DateTime atUtc)
    {
        var listing = Find(model);
        if (listing is null)
            return new PriceResolution { Status = PriceStatus.UnknownModel };

        var price = SelectValid(listing.History, atUtc);
        return price is null
            ? new PriceResolution { Status = PriceStatus.NoPriceForDate, ModelId = listing.ModelId }
            : new PriceResolution { Status = PriceStatus.Resolved, ModelId = listing.ModelId, Price = price };
    }

    /// <summary>Resolve the price in effect for a typed model id at a UTC instant.</summary>
    public PriceResolution ResolvePrice(ModelId model, DateTime atUtc) => ResolvePrice((string)model, atUtc);

    /// <summary>
    /// Compute the cost of <paramref name="usage"/> for <paramref name="model"/> at <paramref name="atUtc"/>.
    /// Returns a per-component breakdown and a <see cref="CostBreakdown.Total"/>. When the model is unknown
    /// or has no price valid at that time, <see cref="CostBreakdown.Total"/> is null — never a silent zero.
    /// </summary>
    public CostBreakdown ComputeCost(string? model, TokenUsage usage, DateTime atUtc)
    {
        var resolution = ResolvePrice(model, atUtc);
        if (resolution.Price is null)
            return new CostBreakdown { Status = resolution.Status, ModelId = resolution.ModelId, Total = null };

        var price = resolution.Price;
        if (price.PromptSizeTiers.Count > 0 && usage.PromptTokens is null)
            return new CostBreakdown { Status = PriceStatus.AmbiguousPromptSize, ModelId = resolution.ModelId, Price = price, Total = null };
        if (usage.PromptTokens < 0)
            throw new ArgumentOutOfRangeException(nameof(usage), "PromptTokens must be non-negative.");
        var tier = price.PromptSizeTiers.Where(candidate => candidate.MinPromptTokens <= usage.PromptTokens)
            .MaxBy(candidate => candidate.MinPromptTokens);
        var inputRate = tier?.InputPerMTok ?? price.InputPerMTok;
        var input = CostOf(usage.Input, inputRate);
        var output = CostOf(usage.Output, tier?.OutputPerMTok ?? price.OutputPerMTok);
        // A missing cache rate falls back to the input rate so cache tokens are still priced, not dropped.
        var cacheReadRate = tier is null ? price.CacheReadPerMTok : tier.CacheReadPerMTok;
        var cacheRead = CostOf(usage.CacheRead, cacheReadRate ?? inputRate);
        decimal cacheWrite = 0;
        if (usage.CacheWrite > 0)
        {
            var cacheWriteRate = usage.CacheWriteRetention switch
            {
                _ when price.CacheWriteSupported == false => null,
                CacheWriteRetention.Default => (tier is null ? price.CacheWritePerMTok : tier.CacheWritePerMTok) ?? inputRate,
                CacheWriteRetention.OneHour => price.CacheWriteOneHourPerMTok,
                CacheWriteRetention.TwelveHours => price.CacheWriteTwelveHourPerMTok,
                _ => null,
            };
            if (tier is not null && usage.CacheWriteRetention != CacheWriteRetention.Default && cacheWriteRate is not null)
            {
                // A retention multiplier cannot be inferred relative to a free base tariff.
                cacheWriteRate = price.InputPerMTok == 0 ? null : cacheWriteRate * (inputRate / price.InputPerMTok);
            }
            if (cacheWriteRate is null)
                return new CostBreakdown { Status = PriceStatus.UnsupportedCacheRetention, ModelId = resolution.ModelId, Price = price, Total = null };
            cacheWrite = CostOf(usage.CacheWrite, cacheWriteRate.Value);
        }

        return new CostBreakdown
        {
            Status = PriceStatus.Resolved,
            ModelId = resolution.ModelId,
            Price = price,
            AppliedPromptSizeTier = tier,
            Caveat = ModelPrice.EstimatedListPricesCaveat,
            Currency = price.Currency,
            InputCost = input,
            OutputCost = output,
            CacheReadCost = cacheRead,
            CacheWriteCost = cacheWrite,
            Total = input + output + cacheRead + cacheWrite,
        };
    }

    /// <summary>Compute token cost for a typed model id at a UTC instant.</summary>
    public CostBreakdown ComputeCost(ModelId model, TokenUsage usage, DateTime atUtc) => ComputeCost((string)model, usage, atUtc);

    /// <summary>
    /// Convenience cost API for callers that report only input and output tokens. The execution
    /// timestamp is mandatory because list prices are resolved from their dated validity period.
    /// </summary>
    public CostBreakdown Cost(string? model, long tokensIn, long tokensOut, DateTime executedAt)
        => ComputeCost(model, new TokenUsage(tokensIn, tokensOut), executedAt);

    /// <summary>Compute input/output token cost for a typed model id at a UTC instant.</summary>
    public CostBreakdown Cost(ModelId model, long tokensIn, long tokensOut, DateTime executedAt) => Cost((string)model, tokensIn, tokensOut, executedAt);

    /// <summary>Cost of a token count at a per-MTok rate. Non-positive counts cost nothing.</summary>
    private static decimal CostOf(long tokens, decimal ratePerMTok)
        => tokens <= 0 ? 0m : tokens / 1_000_000m * ratePerMTok;

    /// <summary>The entry whose explicit validity period contains <paramref name="atUtc"/>, or null.</summary>
    private static ModelPrice? SelectValid(IReadOnlyList<ModelPrice> history, DateTime atUtc)
    {
        ModelPrice? best = null;
        foreach (var entry in history)
        {
            if (entry.ValidFrom <= atUtc && (entry.ValidTo is null || atUtc <= entry.ValidTo) &&
                (best is null || entry.ValidFrom > best.ValidFrom))
                best = entry;
        }
        return best;
    }

    /// <summary>Canonicalize a lookup key: trim, lowercase, and fold <c>.</c> to <c>-</c> so <c>gpt-5.6</c> and <c>gpt-5-6</c> match.</summary>
    private static string Normalize(string key)
        => key.Trim().ToLowerInvariant().Replace('.', '-');

    private static void ValidatePeriods(ModelListing listing)
    {
        foreach (var price in listing.History)
        {
            if (price.ValidTo is { } validTo && validTo < price.ValidFrom)
                throw new ArgumentException($"Model '{listing.ModelId}' has a price period ending before it starts.", nameof(listing));
            if (price.PromptSizeTiers.Any(tier => tier.MinPromptTokens <= 0)
                || price.PromptSizeTiers.Select(tier => tier.MinPromptTokens).Distinct().Count() != price.PromptSizeTiers.Count)
                throw new ArgumentException($"Model '{listing.ModelId}' has invalid prompt-size tiers.", nameof(listing));
        }

        var ordered = listing.History.OrderBy(price => price.ValidFrom).ToArray();
        var hasPreviousPeriod = false;
        DateTime? latestEnd = null;
        foreach (var price in ordered)
        {
            // Compare with the furthest end seen so far, not just the immediately preceding
            // entry: a short period nested in a long one must not hide a later overlap.
            if (hasPreviousPeriod && (latestEnd is null || price.ValidFrom <= latestEnd))
                throw new ArgumentException($"Model '{listing.ModelId}' has overlapping price periods.", nameof(listing));

            if (!hasPreviousPeriod || latestEnd is null || price.ValidTo is null || price.ValidTo > latestEnd)
                latestEnd = price.ValidTo;
            hasPreviousPeriod = true;
        }
    }
}
