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


class HomepageUpdatesTests(unittest.TestCase):
    def test_projection_keeps_the_fields_the_homepage_reads(self):
        def period(day, rate, **extra):
            return {"validFrom": f"2026-07-{day:02}T00:00:00Z", "inputPerMTok": rate, "outputPerMTok": rate * 5,
                    "source": "long provenance", "sourceUrls": ["https://example.org"], **extra}

        prices = {"asOfUtc": "2026-07-20T00:00:00Z", "capabilityHistory": [], "models": [
            {"modelId": "single", "displayName": "Single", "note": "x", "history": [period(1, 1)]},
            {"modelId": "changed", "displayName": "Changed", "note": "x",
             "history": [period(1, 2), period(9, 2, promptSizeTiers=[{"above": 1}])]},
        ]}
        rung = {"id": "c.claude.m-high", "model": "m", "effort": "high", "from": 0, "to": 100,
                "evidence": ["e"], "cost": {"unit": "acceptedCard", "low": 1.5, "high": 2, "derivation": ["d"]}}
        dial = {"positions": {"min": 0, "max": 100, "default": 50}, "models": {"m": {"name": "M", "input": 1},
                                                                                "other": {"name": "O"}},
                "classes": [{"id": "other", "ladders": {}},
                            {"id": "feature-logic", "ladders": {"claude": {
                                "picks": [{"from": 0, "to": 100, "rung": rung["id"], "skipped": []}],
                                "rungs": [rung]}}}]}
        payload = generator["create_homepage_updates_payload"](prices, {"evidenceAsOfDate": "2026-07-19"}, dial)
        self.assertEqual(payload["priceHistory"], {"asOfUtc": "2026-07-20T00:00:00Z", "models": [
            {"modelId": "changed", "displayName": "Changed", "history": [
                {"validFrom": "2026-07-01T00:00:00Z", "inputPerMTok": 2, "outputPerMTok": 10},
                {"validFrom": "2026-07-09T00:00:00Z", "inputPerMTok": 2, "outputPerMTok": 10,
                 "promptSizeTiers": [{"above": 1}]}]}]})
        self.assertEqual(payload["routingPolicy"], {"evidenceAsOfDate": "2026-07-19"})
        self.assertEqual(payload["effortDial"], {
            "positions": {"default": 50}, "models": {"m": {"name": "M"}},
            "classes": [{"id": "feature-logic", "ladders": {"claude": {
                "picks": dial["classes"][1]["ladders"]["claude"]["picks"],
                "rungs": [{"id": rung["id"], "model": "m", "effort": "high",
                           "cost": {"unit": "acceptedCard", "low": 1.5, "high": 2}}]}}}]})

    def test_projection_refuses_a_dial_without_the_homepage_ladder(self):
        dial = {"positions": {"default": 50}, "models": {}, "classes": [{"id": "feature-logic", "ladders": {}}]}
        with self.assertRaises(ValueError):
            generator["create_homepage_updates_payload"]({"asOfUtc": "x", "models": []},
                                                         {"evidenceAsOfDate": "x"}, dial)
