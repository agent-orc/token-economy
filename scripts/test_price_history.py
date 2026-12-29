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


class HomepageBenchmarkTests(unittest.TestCase):
    def test_catalogue_restriction_marks_a_homepage_model(self):
        # Gemini 4 Carbon is restricted only in the price catalogue; the homepage chart must still skip it.
        def board():
            return {"name": "B", "short": "B", "unit": "%", "cost": "measured",
                    "rows": [["open", "max", 60, 1], ["closed", "high", 64, 6]],
                    "evidence": [{"sourceUrl": "https://example.org/a"}, {"sourceUrl": "https://example.org/a"}]}
        frontier = {"benchmarks": {"tb41": board(), "arc2": board(), "xpro": board()},
                    "models": {"open": ["Open", "a"], "closed": ["Closed", "b"], "atlas": ["Atlas", "b"]},
                    "modelIds": {"open": "model-open", "closed": "model-closed", "atlas": "model-atlas"},
                    "restricted": {"atlas": "Preview"}, "vendors": {}}
        frontier["benchmarks"]["xpro"]["rows"].append(["atlas", "max", 70, 9])
        frontier["benchmarks"]["xpro"]["evidence"].append({"sourceUrl": "https://example.org/b"})
        prices = {"models": [{"modelId": "model-open", "selectionStatus": "selectable"},
                             {"modelId": "model-closed", "selectionStatus": "restricted"}]}
        payload = generator["create_homepage_benchmark_payload"](frontier, prices)
        self.assertEqual(payload["restricted"], {"closed": True, "atlas": True})


class FrontierSelectionTests(unittest.TestCase):
    def test_arena_dataset_is_required_and_inherited_by_older_rows(self):
        board = {"displayRowIds": ["legacy", "updated"], "displayScoreOnlyIds": []}
        meta = {"benchmarks": {"arena": board}}
        legacy = self.row("legacy", "model-old", "2026-11-22")
        updated = self.row("updated", "model-new", "2026-12-28")
        for row in (legacy, updated):
            row["benchmarkTypeId"] = "cost-frontier-arena"
        updated["context"] = {"dataset": "text"}
        current = {"model-old", "model-new"}
        select = generator["select_frontier_rows"]
        with self.assertRaisesRegex(ValueError, "arena.*dataset"):
            select(meta, [legacy, updated], current)
        board["dataset"] = "text"
        self.assertEqual(select(meta, [legacy, updated], current)["arena"][0], [legacy, updated])
        for dataset in ("text_style_control", ""):
            with self.subTest(dataset=dataset), self.assertRaisesRegex(ValueError, "updated.*dataset"):
                updated["context"]["dataset"] = dataset
                select(meta, [legacy, updated], current)

    @staticmethod
    def row(row_id, model, published, setting="max", cost="measured", score=50):
        return {"id": row_id, "benchmarkTypeId": "cost-frontier-elo", "modelId": model, "reasoningEffort": setting,
                "settingLabel": setting, "publishedAt": published, "costSource": cost, "score": score}

    def meta(self, shown, score_only=(), **board):
        return {"modelIds": {"old": "model-old", "new": "model-new", "other": "model-other"},
                "boardSuccessors": {"old": "new"},
                "benchmarks": {"elo": {"displayRowIds": shown, "displayScoreOnlyIds": list(score_only), **board}}}

    def test_weaker_successor_leaves_the_stronger_predecessor_on_the_board(self):
        # GDPval-AA: Opus 5.5 max leads its successor Opus 5.6, so both stay selectable.
        results = [self.row("old-max", "model-old", "2026-12-15", score=1866.27),
                   self.row("old-xhigh", "model-old", "2026-12-15", setting="xhigh", score=1837.41),
                   self.row("new-max", "model-new", "2026-12-22", score=1765.79),
                   self.row("other", "model-other", "2026-12-22", score=1859.96)]
        current = {"model-old", "model-new", "model-other"}
        selection = generator["select_frontier_rows"](
            self.meta(["old-max", "old-xhigh", "new-max", "other"]), results, current)
        self.assertEqual({row["id"] for row in selection["elo"][0]}, {"old-max", "old-xhigh", "new-max", "other"})
        with self.assertRaisesRegex(ValueError, r"missing \['old-max', 'old-xhigh'\]"):
            generator["select_frontier_rows"](self.meta(["new-max", "other"]), results, current)
        # An equal best score lets the successor replace its predecessor.
        tied = [*results[:2], self.row("new-max", "model-new", "2026-12-22", score=1866.27), results[3]]
        selection = generator["select_frontier_rows"](self.meta(["new-max", "other"]), tied, current)
        self.assertEqual({row["id"] for row in selection["elo"][0]}, {"new-max", "other"})

    def test_score_only_predecessor_rows_stay_beside_a_stronger_successor(self):
        # AA Intelligence Index v5.1 publishes the 5.5 scores without cost beside the priced 5.6 rows.
        results = [self.row("old-max", "model-old", "2026-12-22", cost="unavailable", score=55.1),
                   self.row("new-max", "model-new", "2026-12-22", score=64.8),
                   self.row("other", "model-other", "2026-12-22", score=60)]
        current = {"model-old", "model-new", "model-other"}
        selection = generator["select_frontier_rows"](
            self.meta(["new-max", "other"], score_only=["old-max"]), results, current)
        self.assertEqual([row["id"] for row in selection["elo"][1]], ["old-max"])
        with self.assertRaisesRegex(ValueError, r"missing \['old-max'\]"):
            generator["select_frontier_rows"](self.meta(["new-max", "other"]), results, current)

    def test_window_keeps_unchanged_ratings_and_successor_replaces_predecessor(self):
        results = [self.row("other-oct", "model-other", "2026-10-28"),
                   self.row("other-dec15", "model-other", "2026-12-15"),
                   self.row("old-dec15", "model-old", "2026-12-15"),
                   self.row("changed-dec15", "model-other", "2026-12-15", setting="high"),
                   self.row("changed-dec22", "model-other", "2026-12-22", setting="high"),
                   self.row("new-dec22", "model-new", "2026-12-22")]
        current = {"model-old", "model-new", "model-other"}
        window = {"projectionSince": "2026-12-15", "projectionSnapshot": "2026-12-22"}
        selection = generator["select_frontier_rows"](
            self.meta(["other-dec15", "changed-dec22", "new-dec22"], **window), results, current)
        self.assertEqual({row["id"] for row in selection["elo"][0]}, {"other-dec15", "changed-dec22", "new-dec22"})
        # Without the successor's row, the predecessor stays on the board.
        without_successor = [row for row in results if row["id"] != "new-dec22"]
        selection = generator["select_frontier_rows"](
            self.meta(["other-dec15", "changed-dec22", "old-dec15"], **window), without_successor, current)
        self.assertEqual({row["id"] for row in selection["elo"][0]}, {"other-dec15", "changed-dec22", "old-dec15"})

    def test_snapshot_without_window_still_selects_exactly_one_date(self):
        results = [self.row("a", "model-other", "2026-12-15"), self.row("b", "model-old", "2026-12-22")]
        meta = self.meta(["b"], projectionSnapshot="2026-12-22")
        self.assertEqual([row["id"] for row in generator["select_frontier_rows"](
            meta, results, {"model-old", "model-new", "model-other"})["elo"][0]], ["b"])
        with self.assertRaisesRegex(ValueError, "window is invalid"):
            generator["select_frontier_rows"](self.meta(["b"], projectionSince="2026-12-23",
                                                         projectionSnapshot="2026-12-22"), results,
                                            {"model-old", "model-new", "model-other"})
