using System.Reflection;
using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace TokenEconomy;

#pragma warning disable CS1591 // Public members mirror the documented machine-readable policy fields.

/// <summary>Whether a known model may be used by the routing policy.</summary>
public enum ModelRoutingStatus
{
    Selectable,
    FallbackOnly,
    Unsupported,
    Restricted,
    Deprecated,
}

/// <summary>Strength and kind of evidence behind a policy fact.</summary>
public enum PolicyEvidenceStatus
{
    Unknown,
    Provisional,
    Observational,
    Observed,
    CorrectnessFloor,
}

/// <summary>A workflow role whose route has a distinct correctness contract.</summary>
public enum RoutingWorkflowRole
{
    CoreTask,
    BoundedPipelineDecision,
}

/// <summary>The explicit outcome of resolving a model and optional thinking level.</summary>
public enum ModelRouteResolutionStatus
{
    Resolved,
    UnknownModel,
    MissingThinkingLevel,
    UnknownThinkingLevel,
    UnsupportedThinkingLevel,
    UnsupportedModel,
    RestrictedModel,
    DeprecatedModel,
    CliVersionTooOld,
    WorkflowRoleMismatch,
}

/// <summary>Canonical policy authority, upstream provenance, and synchronization scope.</summary>
public sealed record ModelRoutingAuthority
{
    public required string RepositoryPath { get; init; }
    public required string UpstreamRepository { get; init; }
    public required string UpstreamPath { get; init; }
    public required string ContentSha256 { get; init; }
    public required string Synchronization { get; init; }
}

/// <summary>Provider and CLI pair known to the routing policy.</summary>
public sealed record ModelRoutingProvider
{
    public required string Id { get; init; }
    public required string CliId { get; init; }
    public required string CliLabel { get; init; }
    public required PolicyEvidenceStatus EvidenceStatus { get; init; }
}

/// <summary>One reasoning level in the cross-provider vocabulary.</summary>
public sealed record ModelThinkingLevel
{
    public required string Id { get; init; }
    public required int Rank { get; init; }
    public required PolicyEvidenceStatus EvidenceStatus { get; init; }
}

/// <summary>Canonical model identity and its reconciled routing, catalog, workflow, and evidence facts.</summary>
public sealed record ModelRoutingModel
{
    public required string CanonicalId { get; init; }
    public IReadOnlyList<string> Aliases { get; init; } = [];
    public required string ProviderId { get; init; }
    public required string CliId { get; init; }
    public required string PriceCatalogId { get; init; }
    public required string MediaCatalogModelId { get; init; }
    public required string TrustModelId { get; init; }
    public IReadOnlyList<string> SupportedThinkingLevels { get; init; } = [];
    /// <summary>Minimum documented CLI version for this model, when known.</summary>
    public string? MinimumCliVersion { get; init; }
    public required ModelRoutingStatus RoutingStatus { get; init; }
    public required PolicyEvidenceStatus EvidenceStatus { get; init; }
    public bool Provisional { get; init; }
    /// <summary>Selectable only through an explicit operator pin; excluded from automatic menus.</summary>
    public bool TestOnly { get; init; }
    public required CapabilityTier CapabilityTier { get; init; }
    public IReadOnlyList<RoutingWorkflowRole> WorkflowRoles { get; init; } = [];
    public required string Note { get; init; }
}

/// <summary>A policy route, including its score band when it belongs to the core-task ladder.</summary>
public sealed record ModelRoutingTier
{
    public required string Id { get; init; }
    public required string Label { get; init; }
    public required string ModelId { get; init; }
    public required string ThinkingLevel { get; init; }
    public required RoutingWorkflowRole WorkflowRole { get; init; }
    public int? MinimumScore { get; init; }
    public int? MaximumScore { get; init; }
    public required int Rank { get; init; }
    public required PolicyEvidenceStatus EvidenceStatus { get; init; }
    public IReadOnlyList<string> UseFor { get; init; } = [];
    public IReadOnlyList<string> DoNotUseFor { get; init; } = [];
}

/// <summary>An evidence-scoped equivalent-provider fallback that may replace only named policy routes.</summary>
public sealed record ModelProviderFallback
{
    public required string Id { get; init; }
    public IReadOnlyList<string> ForRouteIds { get; init; } = [];
    public IReadOnlyList<string> NotForRouteIds { get; init; } = [];
    public required string ModelId { get; init; }
    public required string ThinkingLevel { get; init; }
    public required PolicyEvidenceStatus EvidenceStatus { get; init; }
    public required bool Provisional { get; init; }
    public required string Note { get; init; }
}

/// <summary>
/// The default model and thinking level per task type for cards that run on one CLI. Each entry names the
/// effort-dial work class and conditions whose pick at <see cref="CliTaskDefaultSet.EffortDialPosition"/> it must
/// equal; the effort-dial loader refuses a catalogue in which the two disagree.
/// </summary>
public sealed record CliTaskDefaultSet
{
    public required string CliId { get; init; }
    public required DateOnly DecidedOn { get; init; }
    /// <summary>The effort-dial position these defaults reproduce; the dial's default position.</summary>
    public required int EffortDialPosition { get; init; }
    /// <summary>The task type a card runs as when it is marked hard, whatever its own task type.</summary>
    public required string HardTaskType { get; init; }
    /// <summary>Policy trigger tags that mark a card hard.</summary>
    public IReadOnlyList<string> HardCardTriggers { get; init; } = [];
    /// <summary>A card whose core score falls in this route's band is hard.</summary>
    public required string HardScoreRouteId { get; init; }
    public IReadOnlyList<CliTaskDefault> Tasks { get; init; } = [];
    /// <summary>Recorded alternatives under measurement; never selected automatically.</summary>
    public IReadOnlyList<CliTaskCandidate> Candidates { get; init; } = [];
}

/// <summary>One task type's default route on a CLI and the effort-dial pick it mirrors.</summary>
public sealed record CliTaskDefault
{
    public required string TaskType { get; init; }
    public required string ModelId { get; init; }
    public required string ThinkingLevel { get; init; }
    public required string EffortDialWorkClass { get; init; }
    public IReadOnlyList<string> EffortDialConditions { get; init; } = [];
    /// <summary>Token Economy evidence class (M, V, L, P or F) of the main evidence.</summary>
    public required string EvidenceClass { get; init; }
    public required PolicyEvidenceStatus EvidenceStatus { get; init; }
    public required string Note { get; init; }
}

/// <summary>An alternative recorded for measurement only; operators route trial cards to it explicitly.</summary>
public sealed record CliTaskCandidate
{
    public required string Id { get; init; }
    public IReadOnlyList<string> TaskTypes { get; init; } = [];
    public required string ModelId { get; init; }
    public required string ThinkingLevel { get; init; }
    public required string EvidenceClass { get; init; }
    public required PolicyEvidenceStatus EvidenceStatus { get; init; }
    public required string Note { get; init; }
}

/// <summary>A weighted policy scoring criterion.</summary>
public sealed record RoutingScoringCriterion
{
    public required string Id { get; init; }
    public required int MaximumPoints { get; init; }
}

/// <summary>A correctness trigger and the minimum core route it mandates.</summary>
public sealed record RoutingHardFloor
{
    public required string Id { get; init; }
    public required string MinimumRouteId { get; init; }
    public IReadOnlyList<string> Triggers { get; init; } = [];
}

/// <summary>Special routing behavior for bounded pipeline decisions.</summary>
public sealed record RoutingWorkflowConstraints
{
    public required string BoundedPipelineDefaultRouteId { get; init; }
    public required string AmbiguousOrUnboundedAuthorizingDecisionMinimumRouteId { get; init; }
    public IReadOnlyList<string> AuthorizingDecisionTriggers { get; init; } = [];
}

/// <summary>Semantic reissue escalation and stopping rules.</summary>
public sealed record RoutingReissueRules
{
    public IReadOnlyList<string> PromoteOn { get; init; } = [];
    public IReadOnlyList<string> DoNotPromoteOn { get; init; } = [];
    public required int EmpiricalConfidencePointsAfterSemanticFailure { get; init; }
    public required int MinimumCoreTierIncrease { get; init; }
    public required int StopAfterSemanticFailuresAtStrongerTier { get; init; }
}

/// <summary>Paths and invariants that reconcile routing with adjacent Token Economy catalogs.</summary>
public sealed record RoutingCatalogContracts
{
    public required string PriceCatalog { get; init; }
    public required string MediaCatalog { get; init; }
    public required string TrustEvidence { get; init; }
    public required string NamedModelTrustEvidenceStatus { get; init; }
    public required string HistoricalIncidentAttribution { get; init; }
    public required string GeneratedPublicView { get; init; }
    public required bool UnknownFactsRemainUnknown { get; init; }
    public required bool PriceAndQuotaMayNotLowerHardFloors { get; init; }
}

/// <summary>Result of resolving a requested model and thinking level without silent normalization.</summary>
public sealed record ModelRouteResolution
{
    public required ModelRouteResolutionStatus Status { get; init; }
    public ModelRoutingModel? Model { get; init; }
    public ModelThinkingLevel? ThinkingLevel { get; init; }
    public required string Reason { get; init; }
    public bool IsResolved => Status == ModelRouteResolutionStatus.Resolved;
}

/// <summary>
/// The single versioned machine-readable model-routing knowledge base. It owns identities, supported
/// thinking levels, policy routes, correctness floors, workflow constraints, and evidence status;
/// pricing and quota data are deliberately outside the route-selection method.
/// </summary>
public sealed class ModelRoutingKnowledgeBase
{
    private const string ResourceName = "TokenEconomy.catalog.model-routing-policy.json";
    private const string ReviewEvidenceResourceName = "TokenEconomy.catalog.review-evidence.json";
    private readonly Dictionary<string, ModelRoutingModel> _modelsByKey;
    private readonly Dictionary<string, ModelThinkingLevel> _thinkingById;
    private readonly Dictionary<string, ModelRoutingTier> _routesById;

    [JsonPropertyName("$schema")]
    public required string SchemaUri { get; init; }
    public required int SchemaVersion { get; init; }
    public required DateOnly PolicyVersion { get; init; }
    public required DateOnly EvidenceAsOfDate { get; init; }
    public required ModelRoutingAuthority Authority { get; init; }
    public IReadOnlyList<ModelRoutingProvider> Providers { get; init; } = [];
    public IReadOnlyList<ModelThinkingLevel> ThinkingLevels { get; init; } = [];
    public IReadOnlyList<ModelRoutingModel> Models { get; init; } = [];
    public IReadOnlyList<ModelRoutingTier> Routes { get; init; } = [];
    public IReadOnlyList<ModelProviderFallback> ProviderFallbacks { get; init; } = [];
    /// <summary>Per-CLI default model and thinking level per task type; agrees with the effort dial's default position.</summary>
    public IReadOnlyList<CliTaskDefaultSet> CliTaskDefaults { get; init; } = [];
    public IReadOnlyList<RoutingScoringCriterion> ScoringCriteria { get; init; } = [];
    public IReadOnlyList<RoutingHardFloor> HardFloors { get; init; } = [];
    public required RoutingWorkflowConstraints WorkflowConstraints { get; init; }
    public required RoutingReissueRules ReissueRules { get; init; }
    public required RoutingCatalogContracts CatalogContracts { get; init; }

    /// <summary>The review-evidence version composed into this knowledge snapshot.</summary>
    [JsonIgnore]
    public string ReviewEvidenceVersion { get; private set; } = "review-evidence-unavailable";

    /// <summary>Per-model Quality Studio review metrics; insufficient data retains a null suitability.</summary>
    [JsonIgnore]
    public IReadOnlyList<ModelReviewQualitySummary> ReviewQuality { get; private set; } = [];

    [JsonConstructor]
    [SetsRequiredMembers]
    public ModelRoutingKnowledgeBase(
        string schemaUri,
        int schemaVersion,
        DateOnly policyVersion,
        DateOnly evidenceAsOfDate,
        ModelRoutingAuthority authority,
        IReadOnlyList<ModelRoutingProvider> providers,
        IReadOnlyList<ModelThinkingLevel> thinkingLevels,
        IReadOnlyList<ModelRoutingModel> models,
        IReadOnlyList<ModelRoutingTier> routes,
        IReadOnlyList<ModelProviderFallback> providerFallbacks,
        IReadOnlyList<RoutingScoringCriterion> scoringCriteria,
        IReadOnlyList<RoutingHardFloor> hardFloors,
        RoutingWorkflowConstraints workflowConstraints,
        RoutingReissueRules reissueRules,
        RoutingCatalogContracts catalogContracts,
        IReadOnlyList<CliTaskDefaultSet>? cliTaskDefaults = null)
    {
        SchemaUri = schemaUri;
        SchemaVersion = schemaVersion;
        PolicyVersion = policyVersion;
        EvidenceAsOfDate = evidenceAsOfDate;
        Authority = authority;
        Providers = providers;
        ThinkingLevels = thinkingLevels;
        Models = models;
        Routes = routes;
        ProviderFallbacks = providerFallbacks;
        ScoringCriteria = scoringCriteria;
        HardFloors = hardFloors;
        WorkflowConstraints = workflowConstraints;
        ReissueRules = reissueRules;
        CatalogContracts = catalogContracts;
        CliTaskDefaults = cliTaskDefaults ?? [];

        _modelsByKey = new(StringComparer.Ordinal);
        _thinkingById = new(StringComparer.Ordinal);
        _routesById = new(StringComparer.Ordinal);
        ValidateAndIndex();
    }

    /// <summary>The embedded repository policy without any operational review-evidence composition.</summary>
    public static ModelRoutingKnowledgeBase PolicyOnly { get; } = LoadPolicy();

    /// <summary>The embedded repository policy composed with the committed review-evidence report.</summary>
    public static ModelRoutingKnowledgeBase Default => DefaultKnowledge.Value;

    private static Lazy<ModelRoutingKnowledgeBase> DefaultKnowledge { get; } = new(LoadDefault);

    /// <summary>Find a known model by canonical id or alias; unknown input returns null.</summary>
    public ModelRoutingModel? FindModel(string? model)
        => string.IsNullOrWhiteSpace(model) ? null : _modelsByKey.GetValueOrDefault(Normalize(model));

    /// <summary>Find a declared reasoning level; unknown input returns null.</summary>
    public ModelThinkingLevel? FindThinkingLevel(string? level)
        => string.IsNullOrWhiteSpace(level) ? null : _thinkingById.GetValueOrDefault(Normalize(level));

    /// <summary>Find a policy route by stable id.</summary>
    public ModelRoutingTier? FindRoute(string? routeId)
        => string.IsNullOrWhiteSpace(routeId) ? null : _routesById.GetValueOrDefault(Normalize(routeId));

    /// <summary>Return only explicitly qualified provider fallbacks for a route; an empty result means wait or request an override.</summary>
    public IReadOnlyList<ModelProviderFallback> FallbacksFor(string? routeId)
        => FindRoute(routeId) is not { } route
            ? []
            : ProviderFallbacks.Where(fallback => fallback.ForRouteIds.Contains(route.Id, StringComparer.Ordinal)).ToArray();

    /// <summary>
    /// The default model and thinking level for a card of <paramref name="taskType"/> on <paramref name="cliId"/>.
    /// A card is hard, and runs the set's <see cref="CliTaskDefaultSet.HardTaskType"/> default, when any of
    /// <paramref name="triggers"/> is a hard-card trigger or <paramref name="coreScore"/> falls in the hard score band.
    /// Returns null when the CLI or the task type has no default, hard or not; callers then use the score ladder.
    /// </summary>
    public CliTaskDefault? CliTaskDefaultFor(string? cliId, string? taskType, IEnumerable<string>? triggers = null, int? coreScore = null)
    {
        var set = CliTaskDefaults.FirstOrDefault(candidate => string.Equals(candidate.CliId, cliId?.Trim(), StringComparison.OrdinalIgnoreCase));
        var requested = set?.Tasks.FirstOrDefault(task => task.TaskType == taskType?.Trim().ToLowerInvariant());
        if (set is null || requested is null) return null;
        var hardRoute = FindRoute(set.HardScoreRouteId)!;
        var hard = (triggers ?? []).Any(trigger => set.HardCardTriggers.Contains(trigger, StringComparer.Ordinal))
            || coreScore >= hardRoute.MinimumScore && coreScore <= hardRoute.MaximumScore;
        return hard ? set.Tasks.First(task => task.TaskType == set.HardTaskType) : requested;
    }

    /// <summary>Return the review-quality summary for a known model or alias.</summary>
    public ModelReviewQualitySummary? ReviewQualityFor(string? model)
        => FindModel(model) is { } canonical
            ? ReviewQuality.FirstOrDefault(summary => summary.CanonicalModel == canonical.CanonicalId)
            : null;

    /// <summary>Compose a deterministic policy snapshot with one versioned Quality Studio evidence report.</summary>
    public ModelRoutingKnowledgeBase WithReviewEvidence(ReviewEvidenceReport report)
    {
        ArgumentNullException.ThrowIfNull(report);
        var copy = new ModelRoutingKnowledgeBase(
            SchemaUri, SchemaVersion, PolicyVersion, EvidenceAsOfDate, Authority, Providers, ThinkingLevels,
            Models, Routes, ProviderFallbacks, ScoringCriteria, HardFloors, WorkflowConstraints, ReissueRules,
            CatalogContracts, CliTaskDefaults);
        copy.AttachReviewEvidence(report);
        return copy;
    }

    /// <summary>
    /// Resolve a model and reasoning level canonically. Unsupported, restricted, deprecated, unknown,
    /// and workflow-incompatible inputs remain explicit and are never clamped to a different value.
    /// </summary>
    public ModelRouteResolution Resolve(string? model, string? thinkingLevel, RoutingWorkflowRole? workflowRole = null, Version? installedCliVersion = null)
    {
        var canonicalModel = FindModel(model);
        if (canonicalModel is null)
            return Unresolved(ModelRouteResolutionStatus.UnknownModel, $"Unknown model '{model ?? "<null>"}'.");

        var modelStatus = canonicalModel.RoutingStatus switch
        {
            ModelRoutingStatus.Unsupported => ModelRouteResolutionStatus.UnsupportedModel,
            ModelRoutingStatus.Restricted => ModelRouteResolutionStatus.RestrictedModel,
            ModelRoutingStatus.Deprecated => ModelRouteResolutionStatus.DeprecatedModel,
            _ => ModelRouteResolutionStatus.Resolved,
        };
        if (modelStatus != ModelRouteResolutionStatus.Resolved)
            return Unresolved(modelStatus, $"Model '{canonicalModel.CanonicalId}' is {canonicalModel.RoutingStatus.ToString().ToLowerInvariant()}.", canonicalModel);

        if (installedCliVersion is not null && canonicalModel.MinimumCliVersion is { } minimum
            && installedCliVersion.CompareTo(Version.Parse(minimum)) < 0)
            return Unresolved(ModelRouteResolutionStatus.CliVersionTooOld,
                $"Model '{canonicalModel.CanonicalId}' requires {canonicalModel.CliId} {minimum} or later; installed version is {installedCliVersion}.", canonicalModel);

        if (workflowRole is { } role && !canonicalModel.WorkflowRoles.Contains(role))
            return Unresolved(ModelRouteResolutionStatus.WorkflowRoleMismatch, $"Model '{canonicalModel.CanonicalId}' is not selectable for {role}.", canonicalModel);

        if (string.IsNullOrWhiteSpace(thinkingLevel))
            return Unresolved(ModelRouteResolutionStatus.MissingThinkingLevel, "A thinking level is required.", canonicalModel);

        var canonicalThinking = FindThinkingLevel(thinkingLevel);
        if (canonicalThinking is null)
            return Unresolved(ModelRouteResolutionStatus.UnknownThinkingLevel, $"Unknown thinking level '{thinkingLevel}'.", canonicalModel);

        if (!canonicalModel.SupportedThinkingLevels.Contains(canonicalThinking.Id, StringComparer.Ordinal))
            return Unresolved(ModelRouteResolutionStatus.UnsupportedThinkingLevel, $"Model '{canonicalModel.CanonicalId}' does not support '{canonicalThinking.Id}'.", canonicalModel, canonicalThinking);

        return new ModelRouteResolution
        {
            Status = ModelRouteResolutionStatus.Resolved,
            Model = canonicalModel,
            ThinkingLevel = canonicalThinking,
            Reason = $"Resolved to {canonicalModel.CanonicalId} / {canonicalThinking.Id} via {canonicalModel.CliId}.",
        };
    }

    private static ModelRouteResolution Unresolved(ModelRouteResolutionStatus status, string reason, ModelRoutingModel? model = null, ModelThinkingLevel? thinking = null)
        => new() { Status = status, Model = model, ThinkingLevel = thinking, Reason = reason };

    private void ValidateAndIndex()
    {
        if (SchemaVersion != 1) throw new InvalidOperationException($"Unsupported routing schema version {SchemaVersion}.");
        if (SchemaUri != "model-routing-policy.schema.json") throw new InvalidOperationException($"Unexpected routing schema '{SchemaUri}'.");
        if (ScoringCriteria.Sum(criterion => criterion.MaximumPoints) != 100)
            throw new InvalidOperationException("Routing scoring criteria must total 100 points.");
        var expectedCriteria = new[] { "correctnessRisk", "expectedScope", "contextDemand", "taskTypeAndUncertainty", "empiricalConfidence", "quotaAndCostHeadroom" };
        if (!ScoringCriteria.Select(criterion => criterion.Id).Order(StringComparer.Ordinal).SequenceEqual(expectedCriteria.Order(StringComparer.Ordinal), StringComparer.Ordinal))
            throw new InvalidOperationException("Routing scoring criteria must define each scorecard axis exactly once.");
        if (!CatalogContracts.UnknownFactsRemainUnknown || !CatalogContracts.PriceAndQuotaMayNotLowerHardFloors)
            throw new InvalidOperationException("Routing catalog safety invariants must be enabled.");

        foreach (var level in ThinkingLevels)
        {
            AddUnique(_thinkingById, level.Id, level, "thinking level");
            if (level.Rank < 0) throw new InvalidOperationException($"Thinking level '{level.Id}' has a negative rank.");
        }

        var providerPairs = Providers.ToDictionary(provider => provider.Id, StringComparer.Ordinal);
        foreach (var model in Models)
        {
            if (!providerPairs.TryGetValue(model.ProviderId, out var provider) || provider.CliId != model.CliId)
                throw new InvalidOperationException($"Model '{model.CanonicalId}' has an unknown provider/CLI pair.");
            AddUnique(_modelsByKey, model.CanonicalId, model, "model key");
            foreach (var alias in model.Aliases) AddUnique(_modelsByKey, alias, model, "model key");
            if (model.SupportedThinkingLevels.Count == 0 && model.RoutingStatus != ModelRoutingStatus.Restricted)
                throw new InvalidOperationException($"Model '{model.CanonicalId}' has no thinking levels.");
            foreach (var level in model.SupportedThinkingLevels)
                if (!_thinkingById.ContainsKey(Normalize(level)))
                    throw new InvalidOperationException($"Model '{model.CanonicalId}' references unknown thinking level '{level}'.");
            if (model.Provisional && model.EvidenceStatus != PolicyEvidenceStatus.Provisional)
                throw new InvalidOperationException($"Model '{model.CanonicalId}' is provisional without provisional evidence status.");
            if (model.MinimumCliVersion is { } minimum && (!Version.TryParse(minimum, out var parsed) || parsed.Major == 0 && parsed.Minor == 0))
                throw new InvalidOperationException($"Model '{model.CanonicalId}' has an invalid minimum CLI version '{minimum}'.");
        }

        foreach (var route in Routes)
        {
            AddUnique(_routesById, route.Id, route, "route id");
            var resolution = Resolve(route.ModelId, route.ThinkingLevel, route.WorkflowRole);
            if (!resolution.IsResolved)
                throw new InvalidOperationException($"Route '{route.Id}' does not resolve: {resolution.Reason}");
        }

        var core = Routes.Where(route => route.WorkflowRole == RoutingWorkflowRole.CoreTask).OrderBy(route => route.MinimumScore).ToArray();
        var nextScore = 0;
        foreach (var route in core)
        {
            if (route.MinimumScore != nextScore || route.MaximumScore is null || route.MaximumScore < route.MinimumScore)
                throw new InvalidOperationException("Core route score bands must be contiguous from 0 through 100.");
            nextScore = route.MaximumScore.Value + 1;
        }
        if (nextScore != 101) throw new InvalidOperationException("Core route score bands must end at 100.");

        foreach (var floor in HardFloors)
            if (FindRoute(floor.MinimumRouteId) is not { WorkflowRole: RoutingWorkflowRole.CoreTask })
                throw new InvalidOperationException($"Hard floor '{floor.Id}' references an unknown core route.");

        var fallbackIds = new HashSet<string>(StringComparer.Ordinal);
        foreach (var fallback in ProviderFallbacks)
        {
            if (!fallbackIds.Add(fallback.Id))
                throw new InvalidOperationException($"Duplicate provider fallback id '{fallback.Id}'.");
            if (fallback.ForRouteIds.Count == 0)
                throw new InvalidOperationException($"Provider fallback '{fallback.Id}' does not name an eligible route.");
            foreach (var routeId in fallback.ForRouteIds.Concat(fallback.NotForRouteIds))
                if (FindRoute(routeId) is null)
                    throw new InvalidOperationException($"Provider fallback '{fallback.Id}' references unknown route '{routeId}'.");
            var resolution = Resolve(fallback.ModelId, fallback.ThinkingLevel, RoutingWorkflowRole.CoreTask);
            if (!resolution.IsResolved || resolution.Model!.RoutingStatus != ModelRoutingStatus.FallbackOnly)
                throw new InvalidOperationException($"Provider fallback '{fallback.Id}' does not resolve to a fallback-only core model.");
        }

        ValidateCliTaskDefaults();
    }

    private void ValidateCliTaskDefaults()
    {
        var triggerVocabulary = HardFloors.SelectMany(floor => floor.Triggers)
            .Concat(Routes.SelectMany(route => route.UseFor.Concat(route.DoNotUseFor)))
            .ToHashSet(StringComparer.Ordinal);
        var cliIds = new HashSet<string>(StringComparer.Ordinal);
        foreach (var set in CliTaskDefaults)
        {
            if (!Providers.Any(provider => provider.CliId == set.CliId) || !cliIds.Add(set.CliId))
                throw new InvalidOperationException($"CLI task defaults for '{set.CliId}' name an unknown or repeated CLI.");
            if (set.EffortDialPosition is < 0 or > 100)
                throw new InvalidOperationException($"CLI task defaults for '{set.CliId}' have an effort-dial position outside 0..100.");
            if (FindRoute(set.HardScoreRouteId) is not { WorkflowRole: RoutingWorkflowRole.CoreTask })
                throw new InvalidOperationException($"CLI task defaults for '{set.CliId}' reference unknown hard-score route '{set.HardScoreRouteId}'.");
            if (set.HardCardTriggers.Count == 0 || set.HardCardTriggers.Any(trigger => !triggerVocabulary.Contains(trigger)))
                throw new InvalidOperationException($"CLI task defaults for '{set.CliId}' need hard-card triggers from the policy vocabulary.");
            var taskTypes = new HashSet<string>(StringComparer.Ordinal);
            foreach (var task in set.Tasks)
            {
                var label = $"CLI task default '{set.CliId}/{task.TaskType}'";
                if (string.IsNullOrWhiteSpace(task.TaskType) || task.TaskType != task.TaskType.Trim().ToLowerInvariant() || !taskTypes.Add(task.TaskType))
                    throw new InvalidOperationException($"{label} has a blank, non-canonical or repeated task type.");
                RequireSelectableOnCli(set.CliId, task.ModelId, task.ThinkingLevel, label);
                if (string.IsNullOrWhiteSpace(task.EffortDialWorkClass))
                    throw new InvalidOperationException($"{label} names no effort-dial work class.");
                if (!EvidenceClasses.IsKnown(task.EvidenceClass))
                    throw new InvalidOperationException($"{label} has unknown evidence class '{task.EvidenceClass}'.");
            }
            if (!taskTypes.Contains(set.HardTaskType))
                throw new InvalidOperationException($"CLI task defaults for '{set.CliId}' have no default for hard task type '{set.HardTaskType}'.");
            var candidateIds = new HashSet<string>(StringComparer.Ordinal);
            foreach (var candidate in set.Candidates)
            {
                var label = $"CLI task candidate '{candidate.Id}'";
                if (!candidateIds.Add(candidate.Id))
                    throw new InvalidOperationException($"{label} is repeated.");
                if (candidate.TaskTypes.Count == 0 || candidate.TaskTypes.Any(taskType => !taskTypes.Contains(taskType)))
                    throw new InvalidOperationException($"{label} names a task type without a default.");
                RequireSelectableOnCli(set.CliId, candidate.ModelId, candidate.ThinkingLevel, label);
                if (!EvidenceClasses.IsKnown(candidate.EvidenceClass))
                    throw new InvalidOperationException($"{label} has unknown evidence class '{candidate.EvidenceClass}'.");
                var model = FindModel(candidate.ModelId)!.CanonicalId;
                if (set.Tasks.Any(task => candidate.TaskTypes.Contains(task.TaskType) && FindModel(task.ModelId)!.CanonicalId == model
                    && FindThinkingLevel(task.ThinkingLevel)!.Id == FindThinkingLevel(candidate.ThinkingLevel)!.Id))
                    throw new InvalidOperationException($"{label} repeats a default it is meant to be measured against.");
            }
        }
    }

    private void RequireSelectableOnCli(string cliId, string modelId, string thinkingLevel, string label)
    {
        var resolution = Resolve(modelId, thinkingLevel, RoutingWorkflowRole.CoreTask);
        if (!resolution.IsResolved || resolution.Model!.RoutingStatus != ModelRoutingStatus.Selectable || resolution.Model.CliId != cliId)
            throw new InvalidOperationException($"{label} does not resolve to a selectable core model on '{cliId}': {resolution.Reason}");
    }

    private static void AddUnique<T>(Dictionary<string, T> index, string key, T value, string label)
    {
        var normalized = Normalize(key);
        if (normalized.Length == 0 || !index.TryAdd(normalized, value))
            throw new InvalidOperationException($"Duplicate or blank {label} '{key}'.");
    }

    private static string Normalize(string value) => value.Trim().ToLowerInvariant().Replace('.', '-');

    private static ModelRoutingKnowledgeBase LoadPolicy()
    {
        using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(ResourceName)
            ?? throw new InvalidOperationException($"Embedded routing policy '{ResourceName}' was not found.");
        var options = new JsonSerializerOptions(JsonSerializerDefaults.Web)
        {
            UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
            Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) },
        };
        return JsonSerializer.Deserialize<ModelRoutingKnowledgeBase>(stream, options)
            ?? throw new InvalidOperationException("Embedded routing policy contains no document.");
    }

    private static ModelRoutingKnowledgeBase LoadDefault()
    {
        using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(ReviewEvidenceResourceName)
            ?? throw new InvalidOperationException($"Embedded review evidence '{ReviewEvidenceResourceName}' was not found.");
        var options = QualityStudioReviewRunImporter.Options(writeIndented: false);
        var report = JsonSerializer.Deserialize<ReviewEvidenceReport>(stream, options)
            ?? throw new InvalidOperationException("Embedded review evidence contains no report.");
        return PolicyOnly.WithReviewEvidence(report);
    }

    private void AttachReviewEvidence(ReviewEvidenceReport report)
    {
        if (report.SchemaVersion != ReviewEvidenceReport.CurrentSchemaVersion
            || report.TaskClass != "review"
            || report.EvidenceStatus != PolicyEvidenceStatus.Observational)
            throw new InvalidOperationException("The review-evidence report is incompatible with this knowledge base.");
        var byModel = report.ModelSummaries.ToDictionary(summary => summary.CanonicalModel, StringComparer.Ordinal);
        if (byModel.Count != report.ModelSummaries.Count
            || byModel.Keys.Except(Models.Select(model => model.CanonicalId), StringComparer.Ordinal).Any()
            || Models.Any(model => !byModel.ContainsKey(model.CanonicalId)
                && !(model.TestOnly && model.RoutingStatus is ModelRoutingStatus.Unsupported or ModelRoutingStatus.Restricted)))
            throw new InvalidOperationException("Review evidence must contain exactly one summary for every knowledge-base model.");
        if (report.ModelSummaries.Any(summary => summary.TaskClass != "review"
            || summary.EvidenceQuality == ReviewEvidenceQuality.InsufficientEvidence && summary.Suitability is not null
            || summary.EvidenceQuality == ReviewEvidenceQuality.ObservationalSupport && summary.Suitability is null))
            throw new InvalidOperationException("Review evidence contains a contradictory suitability or task-class claim.");

        ReviewEvidenceVersion = report.EvidenceVersion;
        ReviewQuality = Models.Select(model => byModel.TryGetValue(model.CanonicalId, out var summary)
            ? summary
            : new ModelReviewQualitySummary
            {
                CanonicalModel = model.CanonicalId,
                RunCount = 0,
                FilesReviewed = 0,
                FindingsReported = 0,
                OutcomeAvailableRunCount = 0,
                ConfirmedFindings = 0,
                DismissedFindings = 0,
                AssessedFindingCount = 0,
                EvidenceStatus = PolicyEvidenceStatus.Unknown,
                EvidenceQuality = ReviewEvidenceQuality.InsufficientEvidence,
                GateFailures = ["No local review evidence for benchmark-only model"],
                Provenance = [],
            }).ToArray();
    }
}

#pragma warning restore CS1591
