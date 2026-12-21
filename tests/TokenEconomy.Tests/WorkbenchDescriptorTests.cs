using System.Text.Json;
using Xunit;

namespace TokenEconomy.Tests;

public class WorkbenchDescriptorTests
{
    [Fact]
    [Trait("Category", "Guard")]
    public void AllWorkbenchDescriptorsAreValid()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "TokenEconomy.slnx")))
            directory = directory.Parent;
        var root = directory?.FullName ?? throw new InvalidOperationException("Repository root not found.");

        var descriptors = Directory.GetFiles(Path.Combine(root, "docs"), "workbench.json", SearchOption.AllDirectories);
        Assert.NotEmpty(descriptors);

        string[] statuses = ["draft", "active", "decision-pending", "decided", "documented", "archived"];
        string[] phases = ["informational", "shaping", "testing", "decision-ready"];
        string[] requiredFields = ["id", "title", "summary", "entrypoint", "status", "phase", "updatedAt"];

        foreach (var descriptor in descriptors)
        {
            var path = Path.GetRelativePath(root, descriptor);
            using var document = JsonDocument.Parse(File.ReadAllText(descriptor));
            var manifest = document.RootElement;
            Assert.True(manifest.ValueKind == JsonValueKind.Object, $"{path}: expected a JSON object.");
            Assert.True(manifest.TryGetProperty("schemaVersion", out var version) &&
                version.ValueKind == JsonValueKind.Number && version.TryGetInt32(out var number) && number == 1,
                $"{path}: expected schemaVersion 1.");

            foreach (var field in requiredFields)
            {
                Assert.True(manifest.TryGetProperty(field, out var value) &&
                    value.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(value.GetString()),
                    $"{path}: missing or invalid required field '{field}'.");
            }

            var status = manifest.GetProperty("status").GetString();
            Assert.True(statuses.Contains(status), $"{path}: unsupported status '{status}'.");
            var phase = manifest.GetProperty("phase").GetString();
            Assert.True(phases.Contains(phase), $"{path}: unsupported phase '{phase}'.");

            var entrypoint = manifest.GetProperty("entrypoint").GetString()!;
            Assert.True(File.Exists(Path.Combine(Path.GetDirectoryName(descriptor)!, entrypoint)),
                $"{path}: entrypoint '{entrypoint}' does not exist.");
        }
    }
}
