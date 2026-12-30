namespace TokenEconomy;

#pragma warning disable CS1591 // Public records mirror the routing decision and its audit rows.

/// <summary>Quota for a provider. Missing providers are excluded.</summary>
public enum ProviderCapacity { Excluded, Free, Low, Exhausted }

/// <summary>Provider IDs are catalogue vendors. An optional pin specifies a model and thinking level.</summary>
public sealed record RoutingCapacity(
    IReadOnlyDictionary<string, ProviderCapacity> Providers,
    OperatorModelRoutePin? OperatorPin = null);

/// <summary>A measured setting. Ranking cost uses the benchmark task or, on unpriced boards, one million output tokens.</summary>
public sealed record RoutingSetting(
    string EvidenceId, string ModelId, string Provider, string? CliId, string? Effort, string Setting,
    decimal Score, decimal? CostPerBenchmarkTaskUsd, decimal? OutputPerMillionUsd,
    decimal? RankingCostUsd, bool MeetsTarget, bool Available, string? RejectionReason)
{
    public bool Qualifies => Available && MeetsTarget && RankingCostUsd.HasValue;
}

/// <summary>Frozen comparison with the target and one explanation per alternative. Wait has no selected setting.</summary>
public sealed record BenchmarkRoutingResult(
    ModelRoutingDisposition Disposition, TaskComplexityLevel Band, string BenchmarkId,
    DateOnly BenchmarkDate, DateOnly PriceDate, decimal? TargetScore, RoutingSetting? Selected,
    int QualifyingCount, bool Pinned, string Reason, IReadOnlyList<RoutingSetting> Settings)
{
    public bool PinBelowTarget => Pinned && Selected is { MeetsTarget: false };
}

public sealed partial class ModelRouter
{
    /// <summary>Choose the least expensive available setting meeting the assessment's benchmark target.</summary>
    public BenchmarkRoutingResult Route(RoutingAssessment assessment, RoutingCapacity capacity, DateTime asOfUtc)
        => Route(assessment, capacity, asOfUtc, RoutingCatalogue.Default);

    internal BenchmarkRoutingResult Route(
        RoutingAssessment assessment, RoutingCapacity capacity, DateTime asOfUtc, RoutingCatalogue catalogue)
    {
        ArgumentNullException.ThrowIfNull(assessment);
        ArgumentNullException.ThrowIfNull(capacity);
        ArgumentNullException.ThrowIfNull(capacity.Providers);
        if (asOfUtc.Kind != DateTimeKind.Utc)
            throw new ArgumentException("Supply a UTC release cutoff.", nameof(asOfUtc));
        if (capacity.Providers.Any(pair => string.IsNullOrWhiteSpace(pair.Key) || !Enum.IsDefined(pair.Value)))
            throw new ArgumentException("Supply a provider ID and known quota state.", nameof(capacity));
        var pin = capacity.OperatorPin;
        if (pin != null && string.IsNullOrWhiteSpace(pin.ModelId))
            throw new ArgumentException("A pin requires a model ID.", nameof(capacity));

        var finder = FinderPolicy.Default;
        var work = assessment.WorkId ?? "feature-logic";
        var task = finder.Tasks.Single(task => task.Id == work);
        var board = catalogue.Boards[task.Board];
        var rule = finder.Boards[task.Board];
        var rows = catalogue.Settings(board, DateOnly.FromDateTime(asOfUtc));
        var best = rows.Where(row => catalogue.Models[row.Model].Accessible).Max(row => (decimal?)row.Score);
        var target = assessment.Band switch
        {
            TaskComplexityLevel.Trivial => best * 0.6m,
            TaskComplexityLevel.Standard => best * 0.8m,
            TaskComplexityLevel.Demanding => best * 0.9m,
            TaskComplexityLevel.Critical => best - 3,
            _ => throw new ArgumentOutOfRangeException(nameof(assessment)),
        };
        var priced = rows.Any(row => rule.TaskCost(row) != null);
        var settings = rows.Select(Evaluate).ToArray();
        var qualified = settings.Where(row => row.Qualifies);
        var candidates = pin is null ? qualified : settings.Where(row =>
            row.Available && row.ModelId == pin.ModelId &&
            (string.IsNullOrWhiteSpace(pin.ThinkingLevel) || row.Effort == pin.ThinkingLevel || row.Setting == pin.ThinkingLevel));
        var selected = candidates.OrderBy(row => row.RankingCostUsd ?? decimal.MaxValue).ThenByDescending(row => row.Score)
            .ThenBy(row => row.EvidenceId, StringComparer.Ordinal).FirstOrDefault();

        var winner = selected is null ? null : selected with { RejectionReason = null };
        var reason = winner switch
        {
            null when pin != null => "The pinned setting is unavailable on this benchmark with the supplied capacity.",
            null when best is null => "No unrestricted model has a released setting on this benchmark.",
            null when settings.Any(row => row.Available && row.MeetsTarget) =>
                "Settings reach the target, but none has a comparable price.",
            null => "No permitted provider with quota has a setting at the target.",
            _ when pin != null && !winner.MeetsTarget => "Operator pin selected below target.",
            _ when pin != null => "Operator pin selected.",
            _ when priced => "Lowest quota-adjusted benchmark task cost at the target.",
            _ => "Lowest quota-adjusted output list price at the target.",
        };
        var audit = settings.Select(Explain).ToArray();
        return new BenchmarkRoutingResult(
            winner == null ? ModelRoutingDisposition.Wait : ModelRoutingDisposition.Selected,
            assessment.Band, task.Board, board.Date, catalogue.PricesAsOf, target, winner,
            qualified.Count(), pin != null, reason, Array.AsReadOnly(audit));

        RoutingSetting Explain(RoutingSetting row)
        {
            if (winner != null && row == selected) return winner;
            if (row.RejectionReason != null) return row;
            if (pin != null) return row with { RejectionReason = "Operator pin" };
            if (winner is null) throw new InvalidOperationException("A qualifying setting must have a winner.");
            var rejection = row.RankingCostUsd > winner.RankingCostUsd ? "Higher quota-adjusted cost" :
                row.Score < winner.Score ? "Lower score at equal cost" : "Evidence ID tie-break";
            return row with { RejectionReason = rejection };
        }

        RoutingSetting Evaluate(BenchmarkRow row)
        {
            var model = catalogue.Models[row.Model];
            var quota = capacity.Providers.GetValueOrDefault(model.Vendor);
            var cost = rule.TaskCost(row);
            var comparison = priced ? cost : model.Out;
            var meets = row.Score >= target;
            var unavailable = model.Restricted ? "Restricted access" :
                model.Test ? "Test only" :
                quota == ProviderCapacity.Excluded ? "Provider excluded" :
                quota == ProviderCapacity.Exhausted ? "Quota used up" : null;
            var why = unavailable ?? (comparison == null ? "No comparable price" :
                !meets ? "Below target" : null);
            var cli = _knowledge.Providers.FirstOrDefault(provider => provider.Id == model.Vendor)?.CliId;
            var level = row.Effort.Split(' ')[^1];
            var effort = level switch
            {
                "minimal" or "low" or "medium" or "high" or "xhigh" or "max" or "ultra" or "none" => level,
                _ => null,
            };
            return new RoutingSetting(row.Id, model.Id, model.Vendor, cli, effort, row.Effort, row.Score,
                cost, model.Out, comparison * (quota == ProviderCapacity.Low ? 2 : 1), meets, unavailable == null, why);
        }
    }
}
