namespace TokenEconomy;

/// <summary>
/// The compatibility token-efficiency matrix: policy-backed profiles joined to a
/// <see cref="ModelPriceCatalog"/> so cost is <i>derived</i> (never duplicated), plus an availability
/// ranking API. Use <see cref="ModelRoutingPolicy"/> to choose a correctness route before consulting
/// this price-aware menu. Pure and deterministic — no logging or I/O.
/// </summary>
/// <remarks>
/// <para>
/// This is the Selection axis of token-budget load management: "was kriege ich für meine Tokens?" It
/// ranks the models available <i>right now</i> for a task under the current budget pressure, each with a
/// rationale string for the orchestrator's decision event and the Lastverteilung view.
/// </para>
/// <para>
/// The matrix supplies a ranked compatibility menu after policy statuses and workflow roles are
/// applied. It cannot lower a route selected by <see cref="ModelRoutingPolicy"/>. Use
/// <see cref="Default"/> for the repository policy projection, or build one from host data.
/// </para>
/// </remarks>
public sealed class ModelEfficiencyMatrix
{
    private readonly ModelPriceCatalog _catalog;
    private readonly LanguageCapabilityCatalog _languageCatalog;
    private readonly List<ModelEfficiencyProfile> _profiles;
    private readonly Dictionary<string, ModelEfficiencyProfile> _byId;
    private readonly Dictionary<string, int> _order;   // canonical id -> declaration index (stable final tiebreak)

    /// <summary>Build a matrix over a pricing catalog from a set of profiles.</summary>
    /// <exception cref="ArgumentNullException"><paramref name="catalog"/> is null.</exception>
    /// <exception cref="ArgumentException">A profile has a blank id or no effort levels, its model id is not in the catalog, or two profiles resolve to the same catalog model.</exception>
    public ModelEfficiencyMatrix(ModelPriceCatalog catalog, IEnumerable<ModelEfficiencyProfile> profiles,
        LanguageCapabilityCatalog? languageCatalog = null)
    {
        _catalog = catalog ?? throw new ArgumentNullException(nameof(catalog));
        _languageCatalog = languageCatalog ?? LanguageCapabilityCatalog.Default;
        _profiles = [.. profiles];
        _byId = new Dictionary<string, ModelEfficiencyProfile>(StringComparer.Ordinal);
        _order = new Dictionary<string, int>(StringComparer.Ordinal);
        for (var i = 0; i < _profiles.Count; i++)
        {
            var profile = _profiles[i];
            if (string.IsNullOrWhiteSpace(profile.ModelId))
                throw new ArgumentException("A ModelEfficiencyProfile must have a non-empty ModelId.", nameof(profiles));
            if (profile.EffortLevels.Count == 0 && !profile.Restricted)
                throw new ArgumentException($"Model '{profile.ModelId}' must support at least one effort level.", nameof(profiles));

            var listing = catalog.Find(profile.ModelId)
                ?? throw new ArgumentException($"Model '{profile.ModelId}' has an efficiency profile but is not in the pricing catalog.", nameof(profiles));
            if (_byId.ContainsKey(listing.ModelId))
                throw new ArgumentException($"Duplicate efficiency profile for model '{listing.ModelId}'.", nameof(profiles));

            _byId[listing.ModelId] = profile;
            _order[listing.ModelId] = i;
        }
    }

    /// <summary>Every profile, in declaration order. Declaration order doubles as the curator's tiebreak preference.</summary>
    public IReadOnlyList<ModelEfficiencyProfile> Profiles => _profiles;

    /// <summary>The pricing catalog this matrix derives cost from.</summary>
    public ModelPriceCatalog Catalog => _catalog;

    /// <summary>The dated language evidence used for optional text constraints.</summary>
    public LanguageCapabilityCatalog LanguageCatalog => _languageCatalog;

    /// <summary>The default matrix: the seeded profiles over <see cref="ModelPriceCatalog.Default"/>.</summary>
    public static ModelEfficiencyMatrix Default { get; } = new(ModelPriceCatalog.Default, ModelEfficiencySeed.Profiles());

    /// <summary>Build the matrix from a policy snapshot composed with a chosen review-evidence report.</summary>
    public static ModelEfficiencyMatrix FromKnowledge(
        ModelRoutingKnowledgeBase knowledge, ModelPriceCatalog? catalog = null)
    {
        ArgumentNullException.ThrowIfNull(knowledge);
        return new(catalog ?? ModelPriceCatalog.Default, ModelEfficiencySeed.Profiles(knowledge));
    }

    /// <summary>The profile for a model id or alias, or null if the model has no profile. Case- and dot/dash-insensitive (via the catalog).</summary>
    public ModelEfficiencyProfile? Find(string? model)
    {
        var listing = _catalog.Find(model);
        return listing is not null && _byId.TryGetValue(listing.ModelId, out var profile) ? profile : null;
    }

    /// <summary>The profile for a typed model id, or null if the model has no profile.</summary>
    public ModelEfficiencyProfile? Find(ModelId model) => Find((string)model);

    /// <summary>The CLI that runs a model given its catalog vendor, or null when the vendor maps to no known CLI.</summary>
    public static Cli? CliForVendor(string? vendor) => vendor?.Trim().ToLowerInvariant() switch
    {
        "anthropic" => Cli.Claude,
        "openai" => Cli.Codex,
        "google" => Cli.Antigravity,
        _ => null,
    };

    /// <summary>The CLI that runs <paramref name="model"/>, or null when the model is unknown or its vendor maps to no CLI.</summary>
    public Cli? CliOf(string? model) => CliForVendor(_catalog.Find(model)?.Vendor);

    /// <summary>The CLI that runs a typed model id, or null when its vendor maps to no CLI.</summary>
    public Cli? CliOf(ModelId model) => CliOf((string)model);

    /// <summary>
    /// The <see cref="CostClass"/> for <paramref name="model"/> at <paramref name="atUtc"/>, derived by
    /// costing <see cref="EfficiencyPolicy.CostReferenceUsage"/> through the pricing catalog. An unknown
    /// or unpriced model returns <see cref="CostClass.Unknown"/>.
    /// </summary>
    public CostClass CostClassOf(string? model, DateTime atUtc)
        => EfficiencyPolicy.ClassifyCost(_catalog.ComputeCost(model, EfficiencyPolicy.CostReferenceUsage, atUtc).Total);

    /// <summary>The derived cost class for a typed model id at a UTC instant.</summary>
    public CostClass CostClassOf(ModelId model, DateTime atUtc) => CostClassOf((string)model, atUtc);

    /// <summary>The suitability of <paramref name="model"/> for <paramref name="taskClass"/>, or null when the model has no profile.</summary>
    public Suitability? SuitabilityOf(string? model, TaskClass taskClass)
    {
        var profile = Find(model);
        return profile is null ? null : SuitabilityFor(profile, taskClass);
    }

    /// <summary>The suitability of a typed model id for a task class, or null when it has no profile.</summary>
    public Suitability? SuitabilityOf(ModelId model, TaskClass taskClass) => SuitabilityOf((string)model, taskClass);

    /// <summary>
    /// The full matrix as inspectable rows at <paramref name="atUtc"/> — one <see cref="ModelEfficiencyRow"/>
    /// per profile with tier, derived cost class, effort levels and suitability for every task class.
    /// Includes restricted and deprecated models (flagged). GPT-5 price history remains available through the price catalog.
    /// </summary>
    public IReadOnlyList<ModelEfficiencyRow> Describe(DateTime atUtc)
    {
        var rows = new List<ModelEfficiencyRow>(_profiles.Count);
        foreach (var profile in _profiles)
        {
            if (ModelId.IsRetiredGpt5(profile.ModelId)) continue;
            var listing = _catalog.Find(profile.ModelId)!;   // validated in the constructor
            var breakdown = _catalog.ComputeCost(listing.ModelId, EfficiencyPolicy.CostReferenceUsage, atUtc);
            var suitability = new Dictionary<TaskClass, Suitability?>();
            foreach (var taskClass in Enum.GetValues<TaskClass>())
                suitability[taskClass] = SuitabilityFor(profile, taskClass);

            rows.Add(new ModelEfficiencyRow
            {
                ModelId = listing.ModelId,
                Vendor = listing.Vendor,
                Cli = CliForVendor(listing.Vendor),
                Tier = profile.Tier,
                CostClass = EfficiencyPolicy.ClassifyCost(breakdown.Total),
                EffortLevels = profile.EffortLevels,
                Suitability = suitability,
                Restricted = profile.Restricted,
                Deprecated = profile.Deprecated,
                RoutingStatus = profile.RoutingStatus,
                EvidenceStatus = profile.EvidenceStatus,
                Provisional = profile.Provisional,
                ReviewQuality = profile.ReviewQuality,
                CostUnconfirmed = breakdown.Unconfirmed,
                Note = profile.Note,
            });
        }
        return rows;
    }

    /// <summary>
    /// Rank policy-permitted core models available right now for <paramref name="taskClass"/> under
    /// <paramref name="budgetPressure"/>, restricted to the CLIs in <paramref name="availableClis"/>.
    /// Best candidate first; each carries a compatibility <see cref="ModelSuggestion.Score"/>, a suggested effort and a
    /// <see cref="ModelSuggestion.Rationale"/>. Unsupported, restricted, deprecated, and role-incompatible
    /// models are never suggested. This method does not replace score/floor routing.
    /// </summary>
    /// <param name="taskClass">The class of work the run performs.</param>
    /// <param name="budgetPressure">How hard the remaining budget constrains the choice.</param>
    /// <param name="availableClis">The CLIs with budget/quota right now; a model is a candidate only if its CLI is in this set. Null is treated as none.</param>
    /// <param name="atUtc">The instant whose prices drive the cost classes (prices have history).</param>
    /// <param name="requirement">Optional language thresholds. Tight/critical budgets rank passing rows by measured sample cost, then the established preference.</param>
    /// <returns>
    /// The qualifying candidates, best-first. An <b>empty</b> list means no model from the available CLIs
    /// qualifies — the caller should wait (with a visible reason) rather than launch, per the control loop.
    /// </returns>
    public IReadOnlyList<ModelSuggestion> SuggestModel(
        TaskClass taskClass,
        BudgetPressure budgetPressure,
        IEnumerable<Cli>? availableClis,
        DateTime atUtc,
        HumanFriendlyLanguageRequirement? requirement = null)
    {
        requirement?.Validate();
        var available = new HashSet<Cli>();
        if (availableClis is not null)
            available.UnionWith(availableClis);
        var desiredEffort = requirement?.ThinkingLevel ?? EfficiencyPolicy.SuggestedEffort(taskClass, budgetPressure);

        var candidates = new List<ModelSuggestion>();
        foreach (var profile in _profiles)
        {
            if (profile.Restricted || profile.Deprecated || profile.TestOnly
                || profile.RoutingStatus is ModelRoutingStatus.Restricted or ModelRoutingStatus.Deprecated or ModelRoutingStatus.Unsupported
                || profile.RoutingStatus == ModelRoutingStatus.FallbackOnly
                || !profile.WorkflowRoles.Contains(RoutingWorkflowRole.CoreTask))
                continue;

            var listing = _catalog.Find(profile.ModelId)!;   // validated in the constructor
            var cli = CliForVendor(listing.Vendor);
            if (cli is null || !available.Contains(cli.Value))
                continue;

            var suitability = SuitabilityFor(profile, taskClass);
            if (suitability is null)
                continue;

            var candidate = ConstrainLanguage(CreateSuggestion(listing.ModelId, cli.Value, profile,
                taskClass, budgetPressure, desiredEffort, suitability.Value, atUtc), requirement, atUtc);
            if (candidate is not null) candidates.Add(candidate);
        }

        candidates.Sort(requirement is not null && budgetPressure != BudgetPressure.Comfortable
            ? CompareLanguageCost : Compare);
        return candidates;
    }

    /// <summary>
    /// Describe one known, policy-permitted model with the same compatibility calculation used by
    /// <see cref="SuggestModel"/>. Unlike the ranked core menu, this also permits an explicitly
    /// fallback-only model or bounded-workflow model so a composed routing decision can retain one
    /// consistent <see cref="ModelSuggestion"/> worksheet. Restricted, deprecated, unsupported, and
    /// unknown models return <see langword="null"/>.
    /// </summary>
    public ModelSuggestion? EvaluateModel(
        string? model,
        TaskClass taskClass,
        BudgetPressure budgetPressure,
        DateTime atUtc,
        EffortLevel? desiredEffort = null,
        HumanFriendlyLanguageRequirement? requirement = null)
    {
        requirement?.Validate();
        var listing = _catalog.Find(model);
        var profile = Find(model);
        if (listing is null || profile is null || profile.Restricted || profile.Deprecated
            || profile.RoutingStatus is ModelRoutingStatus.Restricted or ModelRoutingStatus.Deprecated or ModelRoutingStatus.Unsupported)
            return null;
        var cli = CliForVendor(listing.Vendor);
        if (cli is null) return null;
        var suitability = SuitabilityFor(profile, taskClass);
        if (suitability is null) return null;
        return ConstrainLanguage(CreateSuggestion(listing.ModelId, cli.Value, profile, taskClass, budgetPressure,
            desiredEffort ?? requirement?.ThinkingLevel ?? EfficiencyPolicy.SuggestedEffort(taskClass, budgetPressure),
            suitability.Value, atUtc), requirement, atUtc);
    }

    /// <summary>Evaluate a typed model id through the same compatibility path as <see cref="SuggestModel"/>.</summary>
    public ModelSuggestion? EvaluateModel(
        ModelId model,
        TaskClass taskClass,
        BudgetPressure budgetPressure,
        DateTime atUtc,
        EffortLevel? desiredEffort = null,
        HumanFriendlyLanguageRequirement? requirement = null)
        => EvaluateModel((string)model, taskClass, budgetPressure, atUtc, desiredEffort, requirement);

    private ModelSuggestion? ConstrainLanguage(ModelSuggestion candidate,
        HumanFriendlyLanguageRequirement? requirement, DateTime atUtc)
    {
        if (requirement is null) return candidate;
        if (candidate.Suitability == Suitability.Underpowered) return null;
        var evidence = _languageCatalog.Find(candidate.ModelId, requirement.Language, candidate.SuggestedEffort, atUtc);
        if (!requirement.IsSatisfiedBy(evidence)) return null;
        return candidate with
        {
            LanguageCapability = evidence,
            Rationale = candidate.Rationale + $" Language {requirement.Language} meets the requested thresholds"
                + $" using {evidence!.Status} evidence '{evidence.Id}' dated {evidence.ObservedAtUtc:yyyy-MM-dd}.",
        };
    }

    private int CompareLanguageCost(ModelSuggestion a, ModelSuggestion b)
    {
        var aCost = a.LanguageCapability!.CostPerSampleUsd;
        var bCost = b.LanguageCapability!.CostPerSampleUsd;
        var known = (aCost is null ? 1 : 0).CompareTo(bCost is null ? 1 : 0);
        if (known != 0) return known;
        var cost = Nullable.Compare(aCost, bCost);
        return cost != 0 ? cost : Compare(a, b);
    }

    private ModelSuggestion CreateSuggestion(
        string modelId,
        Cli cli,
        ModelEfficiencyProfile profile,
        TaskClass taskClass,
        BudgetPressure budgetPressure,
        EffortLevel desiredEffort,
        Suitability suitability,
        DateTime atUtc)
    {
        var breakdown = _catalog.ComputeCost(modelId, EfficiencyPolicy.CostReferenceUsage, atUtc);
        var cost = EfficiencyPolicy.ClassifyCost(breakdown.Total);
        var effort = ClampEffort(desiredEffort, profile.EffortLevels);
        return new ModelSuggestion
        {
            ModelId = modelId,
            Cli = cli,
            Tier = profile.Tier,
            CostClass = cost,
            Suitability = suitability,
            SuggestedEffort = effort,
            Score = EfficiencyPolicy.Score(suitability, cost, budgetPressure),
            Rationale = BuildRationale(modelId, taskClass, budgetPressure, profile.Tier, suitability, cost, effort, profile.ReviewQuality),
            CostUnconfirmed = breakdown.Unconfirmed,
            EvidenceStatus = profile.EvidenceStatus,
            Provisional = profile.Provisional,
            ReviewQuality = taskClass == TaskClass.Review ? profile.ReviewQuality : null,
        };
    }

    /// <summary>Total order over candidates: score, then capability fit, then known-cost, then cheaper-cost, then declaration order.</summary>
    private int Compare(ModelSuggestion a, ModelSuggestion b)
    {
        var byScore = b.Score.CompareTo(a.Score);                    // higher score first
        if (byScore != 0) return byScore;

        var bySuit = b.Suitability.CompareTo(a.Suitability);         // better capability fit first
        if (bySuit != 0) return bySuit;

        var aUnknown = a.CostClass == CostClass.Unknown ? 1 : 0;     // known cost before unprojectable cost
        var bUnknown = b.CostClass == CostClass.Unknown ? 1 : 0;
        if (aUnknown != bUnknown) return aUnknown - bUnknown;

        var byCost = a.CostClass.CompareTo(b.CostClass);             // cheaper cost class first
        if (byCost != 0) return byCost;

        return _order[a.ModelId].CompareTo(_order[b.ModelId]);       // stable: curator's declaration order
    }

    /// <summary>Normalize a desired effort to an exact value in the model's possibly non-contiguous ladder.</summary>
    private static EffortLevel ClampEffort(EffortLevel desired, IReadOnlyList<EffortLevel> supported)
    {
        var ordered = supported.Distinct().Order().ToArray();
        if (desired <= ordered[0]) return ordered[0];
        return ordered.LastOrDefault(level => level <= desired, ordered[0]);
    }

    private static string BuildRationale(
        string modelId, TaskClass taskClass, BudgetPressure pressure,
        CapabilityTier tier, Suitability suitability, CostClass cost, EffortLevel effort,
        ModelReviewQualitySummary? reviewQuality)
    {
        var task = TaskLabel(taskClass);
        var fit = suitability switch
        {
            Suitability.Ideal => $"an ideal match for {task}",
            Suitability.Capable => $"a capable choice for {task}",
            Suitability.Overkill => $"more capability than {task} needs",
            Suitability.Underpowered => $"likely underpowered for {task}",
            _ => $"a candidate for {task}",
        };
        var costWord = cost switch
        {
            CostClass.Economy => "economy cost",
            CostClass.Standard => "standard cost",
            CostClass.Premium => "premium cost",
            CostClass.Unknown => "unpriced",
            _ => "unknown cost",
        };
        var tierWord = tier.ToString().ToLowerInvariant();
        var effortWord = effort.ToString().ToLowerInvariant();
        var evidence = taskClass == TaskClass.Review && reviewQuality is not null
            ? $" Based on {reviewQuality.RunCount} observational Quality Studio runs and {reviewQuality.AssessedFindingCount} sighted findings; this is not controlled evidence."
            : "";
        return $"{modelId}: {tierWord} tier, {fit}; {costWord}{PressureClause(pressure, cost)}. Suggested effort: {effortWord}.{evidence}";
    }

    /// <summary>The clause explaining how budget pressure weighed on this cost class (empty when budget is comfortable).</summary>
    private static string PressureClause(BudgetPressure pressure, CostClass cost)
    {
        if (pressure == BudgetPressure.Comfortable)
            return "";
        var word = pressure == BudgetPressure.Critical ? "critical" : "tight";
        return cost switch
        {
            CostClass.Economy => $" — favoured to conserve budget under {word} pressure",
            CostClass.Standard => $" — moderate spend under {word} pressure",
            CostClass.Premium => $" — penalised by {word} budget pressure",
            CostClass.Unknown => $" — deprioritised (cost not projectable) under {word} pressure",
            _ => $" under {word} pressure",
        };
    }

    private static string TaskLabel(TaskClass taskClass) => taskClass switch
    {
        TaskClass.HeavyDesign => "heavy-design work",
        TaskClass.Planning => "planning work",
        TaskClass.DecisionMaking => "decision-making work",
        TaskClass.Feature => "feature work",
        TaskClass.MechanicalChore => "mechanical-chore work",
        TaskClass.DocEdit => "doc-edit work",
        TaskClass.Research => "research work",
        TaskClass.Review => "review work",
        TaskClass.HtmlUiImplementation => "HTML/UI implementation",
        TaskClass.SourceCodeReview => "source-code review",
        TaskClass.SecurityAssessment => "security assessment",
        TaskClass.RedundancyDetection => "redundancy detection",
        TaskClass.GraphicalQualityJudgment => "graphical-quality judgment",
        TaskClass.ConsistencyChecking => "consistency checking",
        _ => "this work",
    };

    private static Suitability? SuitabilityFor(ModelEfficiencyProfile profile, TaskClass taskClass)
        => taskClass == TaskClass.Review
            ? profile.ReviewQuality is { EvidenceQuality: ReviewEvidenceQuality.ObservationalSupport } review
                ? review.Suitability
                : null
            : EfficiencyPolicy.SuitabilityFor(profile.Tier, taskClass);
}
