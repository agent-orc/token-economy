"""The website benchmark matrix must cost tiered tariffs and compare only costs per task (TE-130)."""
import runpy
import unittest
from pathlib import Path


generator = runpy.run_path(str(Path(__file__).with_name("generate-website-data.py")))


class BenchmarkMatrixCostTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.payload = generator["create_benchmark_matrix_payload"]()

    def cell(self, board, model, effort):
        matrix = next(item for item in self.payload["benchmarkTypes"] if item["id"] == board)
        return next(cell for cell in matrix["cells"] if cell["modelId"] == model and cell["effort"] == effort)

    def test_tiered_gpt6_models_have_a_cost_with_the_named_tier(self):
        # Same example as ModelBenchmarkMatrixTests.PromptSizeTieredGpt6ModelsAreCostedAtTheNamedTierOfTheDeclaredPrompt.
        for model, effort, cost in [("gpt-6-astra", "unspecified", 1.5),
                                    ("gpt-6-luna", "max", 0.015),
                                    ("gpt-6-sol", "max", 0.3)]:
            cell = self.cell("deepswe-v1.1", model, effort)
            self.assertTrue(cell["prices"]["promptSizeTiers"], model)
            self.assertEqual(cell["costBasis"], "declaredTokenAssumption", model)
            self.assertEqual(cell["costPerTaskUsd"], cost, model)
            self.assertIsNotNone(cell["blendedPricePerMillionTokensUsd"], model)
            self.assertEqual(cell["priceTier"],
                             {"name": "standard", "promptTokens": 100_000, "fromPromptTokens": None}, model)

    def test_long_declared_prompt_selects_the_long_prompt_tier(self):
        usage = generator["benchmark_usage"]({"input": 200_000, "output": 10_000, "cacheRead": 72_001, "cacheWrite": 0})
        price = {"promptSizeTiers": [{"minPromptTokens": 272001}]}
        self.assertEqual(generator["benchmark_price_tier"](price, usage, {"totalUsd": 1.0}),
                         {"name": "longPrompt", "promptTokens": 272_001, "fromPromptTokens": 272001})
        self.assertIsNone(generator["benchmark_price_tier"]({"promptSizeTiers": []}, usage, {"totalUsd": 1.0}))

    def test_higher_cost_per_task_is_not_cheaper_despite_lower_list_price(self):
        cheaper = generator["benchmark_cheaper"]
        current = {"costPerTaskUsd": 1.0, "blendedPricePerMillionTokensUsd": 5.0}
        self.assertFalse(cheaper({"costPerTaskUsd": 3.0, "blendedPricePerMillionTokensUsd": 2.0}, current))
        self.assertTrue(cheaper({"costPerTaskUsd": 0.5, "blendedPricePerMillionTokensUsd": 6.0}, current))
        self.assertFalse(cheaper({"costPerTaskUsd": None, "blendedPricePerMillionTokensUsd": 1.0}, current))


if __name__ == "__main__":
    unittest.main()
