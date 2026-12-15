using TokenEconomy;
using Xunit;

namespace TokenEconomy.Tests;

/// <summary>CLI thinking ladders verified on 2026-09-29 against Claude Code and Codex documentation and runner probes (TE-59).</summary>
public sealed class CliLadderRefreshTests
{
    [Theory]
    [InlineData("gpt-6-astra", "low,medium,high,xhigh,max,ultra")]
    [InlineData("gpt-6-sol", "low,medium,high,xhigh,max,ultra")]
    [InlineData("gpt-6-luna", "low,medium,high,xhigh,max")]
    [InlineData("gpt-5.6-sol", "low,medium,high,xhigh,max,ultra")]
    [InlineData("gpt-5.6-terra", "low,medium,high,xhigh,max,ultra")]
    [InlineData("gpt-5.6-luna", "low,medium,high,xhigh,max")]
    [InlineData("gpt-5.5", "low,medium,high,xhigh")]
    [InlineData("claude-fable-5-1", "low,medium,high,xhigh,max")]
    [InlineData("claude-opus-5-5", "low,medium,high,xhigh,max")]
    [InlineData("claude-sonnet-5-5", "low,medium,high,xhigh,max")]
    [InlineData("claude-sonnet-5", "low,medium,high,xhigh,max")]
    [InlineData("claude-opus-5", "low,medium,high,xhigh,max")]
    [InlineData("claude-opus-4-8", "low,medium,high,xhigh,max")]
    [InlineData("claude-opus-4-7", "low,medium,high,xhigh,max")]
    [InlineData("claude-sonnet-4-6", "low,medium,high,max")]
    public void LadderMatchesTheCliEvidence(string model, string levels)
        => Assert.Equal(levels.Split(','), ModelRoutingKnowledgeBase.Default.FindModel(model)!.SupportedThinkingLevels);

    [Fact]
    public void RetiredCodexChatGptModelsKeepHistoricalLaddersWithoutSelectableRoutes()
    {
        var knowledge = ModelRoutingKnowledgeBase.Default;

        Assert.Equal(ModelRouteResolutionStatus.UnsupportedModel, knowledge.Resolve("gpt-5.4-mini", "high").Status);
        Assert.Equal("gpt-6.2-sol", knowledge.FindRoute("sol-bounded-low")!.ModelId);
        Assert.Equal(ModelRouteResolutionStatus.UnsupportedModel, knowledge.Resolve("gpt-5.5", "medium").Status);
        Assert.Contains("do not support effort", knowledge.FindModel("claude-haiku-4-5")!.Note);
    }
}
