"""The production generator must use only the results and rates available on each date."""
import runpy
import unittest
from pathlib import Path


generator = runpy.run_path(str(Path(__file__).with_name("generate-website-data.py")))


class CapabilityHistoryTests(unittest.TestCase):
    def test_publication_release_tariff_changes_and_gap(self):
        def price(day, rate, until=None):
            return {"validFrom": f"2026-07-{day:02}T00:00:00Z", "validTo": until,
                    "inputPerMTok": rate, "outputPerMTok": rate * 5}

        def result(model, day, score, board=generator["PRICE_BENCHMARK"]):
            return {"benchmarkTypeId": board, "modelId": model, "id": model,
                    "publishedAt": f"2026-07-{day:02}", "score": score,
                    "sourceUrl": "https://example.org/result", "reasoningEffort": "max"}

        models = [
            {"modelId": "early", "releaseDate": "2026-07-01", "history": [price(1, 10)]},
            {"modelId": "later", "releaseDate": "2026-07-05",
             "history": [price(5, 20, "2026-07-06T23:59:59Z"), price(9, 5)]},
        ]
        rows = [result("early", 2, 50), result("later", 3, 80),
                result("early", 10, 100, "different-version"), result("early", 20, 90)]
        points = generator["create_capability_history"](models, rows, "2026-07-15")
        self.assertEqual([(p["date"], p["modelId"], p["usdPerPoint"]) for p in points],
                         [("2026-07-02", "early", 2 / 50), ("2026-07-05", "later", 4 / 80),
                          ("2026-07-07", "later", None), ("2026-07-09", "later", 1 / 80)])
        self.assertEqual(points[1]["publishedAt"], "2026-07-03")
        self.assertEqual(points[-1]["priceValidFrom"], models[1]["history"][1]["validFrom"])
