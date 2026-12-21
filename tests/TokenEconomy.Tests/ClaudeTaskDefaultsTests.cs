using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using TokenEconomy;
using Xunit;

namespace TokenEconomy.Tests;

/// <summary>TE-89: one answer for "which Claude model for a normal card?" in the routing policy and the effort dial.</summary>
public class ClaudeTaskDefaultsTests
{
    private static readonly ModelRoutingKnowledgeBase Knowledge = ModelRoutingKnowledgeBase.Default;

    [Theory]
    [InlineData("feature", "claude-opus-5-6", "medium", "feature-logic")]
    [InlineData("bug", "claude-opus-5-6", "medium", "feature-logic")]
    [InlineData("chore", "claude-opus-5-6", "low", "mechanical")]
    [InlineData("large", "claude-opus-5-6", "high", "hard")]
    public void ClaudeCodeDefaultsAreOpus56PerTaskTypeAtTheOpus55Levels(string taskType, string model, string level, string dialClass)
    {
        var task = Knowledge.CliTaskDefaultFor("claude-code", taskType)!;

        Assert.Equal((model, level, dialClass), (task.ModelId, task.ThinkingLevel, task.EffortDialWorkClass));
        // TE-124: owner decision of 2026-12-21 on vendor statements; no 5.6 fleet cohort exists yet.
        Assert.Equal(EvidenceClasses.Vendor, task.EvidenceClass);
        Assert.Equal(PolicyEvidenceStatus.Provisional, task.EvidenceStatus);
        Assert.Equal(new DateOnly(2026, 12, 21), Knowledge.CliTaskDefaults.Single(set => set.CliId == "claude-code").DecidedOn);
    }

    [Fact]
    public void EveryPolicyDefaultEqualsTheEffortDialPickAtTheDefaultPosition()
    {
        Assert.Equal(new[] { "claude-code", "codex" }, Knowledge.CliTaskDefaults.Select(set => set.CliId));
        foreach (var set in Knowledge.CliTaskDefaults)
        {
            var cli = set.CliId == "codex" ? DialCli.Codex : DialCli.Claude;
            Assert.Equal(EffortDial.Default.DefaultPosition, set.EffortDialPosition);
            Assert.Equal(new[] { "feature", "bug", "chore", "large" }, set.Tasks.Select(task => task.TaskType));
            foreach (var task in set.Tasks)
            {
                var pick = EffortDial.Default.Pick(set.EffortDialPosition, task.EffortDialWorkClass, cli, task.EffortDialConditions);
                Assert.Equal(task.ModelId, pick.Rung.ModelId);
                Assert.Equal(task.ThinkingLevel, pick.Rung.Effort.ToString().ToLowerInvariant());
            }
        }
        Assert.Equal("gpt-6.2-sol", Knowledge.CliTaskDefaultFor("codex", "feature")!.ModelId);
        Assert.Equal("xhigh", Knowledge.CliTaskDefaultFor("codex", "chore", coreScore: 70)!.ThinkingLevel);
        Assert.Equal("gpt-6.3-astra", Assert.Single(Knowledge.CliTaskDefaults.Single(set => set.CliId == "codex").Candidates).ModelId);
    }

    [Fact]
    public void SonnetIsATrialCandidateInBothCataloguesAndNeverADefault()
    {
        var set = Knowledge.CliTaskDefaults.Single(set => set.CliId == "claude-code");
        Assert.DoesNotContain(set.Tasks, task => task.ModelId is "claude-sonnet-5-5" or "claude-sonnet-5-6" or "claude-haiku-5-5");

        var candidate = Assert.Single(set.Candidates);
        Assert.Equal(("claude-sonnet-5-5-medium-trial", "claude-sonnet-5-5", "medium"), (candidate.Id, candidate.ModelId, candidate.ThinkingLevel));
        Assert.Equal(new[] { "feature", "bug" }, candidate.TaskTypes);
        Assert.Equal(EvidenceClasses.Measured, candidate.EvidenceClass);
        Assert.Contains(EffortDial.Default.FindWorkClass("feature-logic")!.Ladder(DialCli.Claude).Candidates,
            dial => dial.ModelId == "claude-sonnet-5-5" && dial.Effort == EffortLevel.Medium);
    }

    [Theory]
    [InlineData("bug", new[] { "unclearBug" }, null)]
    [InlineData("feature", new[] { "concurrency" }, null)]
    [InlineData("feature", new[] { "securityBoundary" }, null)]
    [InlineData("chore", new[] { "broadArchitecturalReconstruction" }, null)]
    [InlineData("feature", new string[0], 70)]
    [InlineData("bug", new string[0], 100)]
    public void HardCardsRunOpus56HighWhateverTheirTaskType(string taskType, string[] triggers, int? score)
    {
        var task = Knowledge.CliTaskDefaultFor("claude-code", taskType, triggers, score)!;

        Assert.Equal(("large", "claude-opus-5-6", "high"), (task.TaskType, task.ModelId, task.ThinkingLevel));
    }

    [Fact]
    public void NormalCardsStayOnTheirTaskTypeAndUnknownInputsHaveNoDefault()
    {
        Assert.Equal("medium", Knowledge.CliTaskDefaultFor("claude-code", "Feature", ["publicProtocol"], 69)!.ThinkingLevel);
        Assert.Equal("low", Knowledge.CliTaskDefaultFor("CLAUDE-CODE", "chore")!.ThinkingLevel);
        Assert.Null(Knowledge.CliTaskDefaultFor("antigravity", "feature"));
        Assert.Null(Knowledge.CliTaskDefaultFor("claude-code", "dossier"));
        Assert.Null(Knowledge.CliTaskDefaultFor("claude-code", "dossier", ["security"], 90));
        Assert.Null(Knowledge.CliTaskDefaultFor(null, "feature"));
    }

    [Fact]
    public void EffortDialLoaderRejectsALadderThatDisagreesWithThePolicyDefault()
    {
        var json = JsonNode.Parse(EffortDial.EmbeddedJson())!;
        var feature = json["workClasses"]!.AsArray().First(c => c!["id"]!.GetValue<string>() == "feature-logic")!;
        feature["ladders"]!["claude"]!["rungs"]![1]!["fromPosition"] = 40;

        var error = Assert.Throws<InvalidOperationException>(() => EffortDial.Parse(json.ToJsonString()));
        Assert.Contains("'claude-code/feature' is claude-opus-5-6 medium, but the effort dial picks claude-opus-5-6 high", error.Message);
    }

    [Fact]
    public void EffortDialLoaderRejectsAPolicyCandidateMissingFromTheDial()
    {
        var json = JsonNode.Parse(EffortDial.EmbeddedJson())!;
        var feature = json["workClasses"]!.AsArray().First(c => c!["id"]!.GetValue<string>() == "feature-logic")!;
        var candidates = feature["ladders"]!["claude"]!["candidates"]!.AsArray();
        candidates.Remove(candidates.First(c => c!["effort"]!.GetValue<string>() == "medium"));

        var error = Assert.Throws<InvalidOperationException>(() => EffortDial.Parse(json.ToJsonString()));
        Assert.Contains("'claude-sonnet-5-5-medium-trial' is not a recorded candidate", error.Message);
    }

    [Theory]
    [InlineData("modelId", "claude-fable-5-2", "does not resolve to a selectable core model")]
    [InlineData("modelId", "gpt-6-sol", "does not resolve to a selectable core model")]
    [InlineData("thinkingLevel", "ultra", "does not resolve to a selectable core model")]
    [InlineData("evidenceClass", "X", "unknown evidence class")]
    [InlineData("taskType", "chore", "repeated task type")]
    public void PolicyLoaderRejectsAnInvalidTaskDefault(string field, string value, string expected)
    {
        var json = PolicyJson();
        json["cliTaskDefaults"]![0]!["tasks"]![0]![field] = value;

        var error = Assert.Throws<InvalidOperationException>(() => LoadPolicy(json));
        Assert.Contains(expected, error.Message);
    }

    [Fact]
    public void PolicyLoaderRejectsUnknownHardTriggersAndCandidatesThatRepeatTheDefault()
    {
        var trigger = PolicyJson();
        trigger["cliTaskDefaults"]![0]!["hardCardTriggers"]!.AsArray().Add("feelsHard");
        Assert.Contains("policy vocabulary", Assert.Throws<InvalidOperationException>(() => LoadPolicy(trigger)).Message);

        var candidate = PolicyJson();
        candidate["cliTaskDefaults"]![0]!["candidates"]![0]!["modelId"] = "claude-opus-5-6";
        Assert.Contains("repeats a default", Assert.Throws<InvalidOperationException>(() => LoadPolicy(candidate)).Message);

        var hardType = PolicyJson();
        hardType["cliTaskDefaults"]![0]!["hardTaskType"] = "hard";
        Assert.Contains("no default for hard task type", Assert.Throws<InvalidOperationException>(() => LoadPolicy(hardType)).Message);
    }

    [Fact]
    public void PolicyAuthorityRecordsTheDatedDecisionAndTheMeasurementPlan()
    {
        var authority = File.ReadAllText(Path.Combine(RepositoryRoot(), Knowledge.Authority.RepositoryPath));
        var section = authority[authority.IndexOf("## Claude Code task defaults, 2026-12-08 (TE-89)", StringComparison.Ordinal)..];

        foreach (var fact in new[]
        {
            "2026-12-01", "50/51", "4.57 USD", "11.9 M tokens", "16/16", "1.58 USD", "69/76", "9.65 USD", "25.5 M tokens",
            "22.22", "14.30", "4 / 20 / 0.20", "2 / 10 / 0.10", "### How a card is marked hard",
            "### Measurement plan: Sonnet 5.5 medium against Opus 5.5 medium", "/api/projects/{p}/token-usage/...",
            "**Comparable cards.**", "**Threshold for switching.**", "at most 80% of Opus's",
        })
            Assert.Contains(fact, section);
        foreach (var trigger in Knowledge.CliTaskDefaults.Single(set => set.CliId == "claude-code").HardCardTriggers)
            Assert.Contains($"`{trigger}`", section);
    }

    private static JsonNode PolicyJson() =>
        JsonNode.Parse(File.ReadAllText(Path.Combine(RepositoryRoot(), "src/TokenEconomy/catalog/model-routing-policy.json")))!;

    private static ModelRoutingKnowledgeBase LoadPolicy(JsonNode json) =>
        JsonSerializer.Deserialize<ModelRoutingKnowledgeBase>(json.ToJsonString(), new JsonSerializerOptions(JsonSerializerDefaults.Web)
        {
            UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
            Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) },
        })!;

    private static string RepositoryRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "TokenEconomy.slnx")))
            directory = directory.Parent;
        return directory?.FullName ?? throw new InvalidOperationException("Repository root not found.");
    }
}
