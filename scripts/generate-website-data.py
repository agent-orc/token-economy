#!/usr/bin/env python3
"""Build the deployable website data from append-only benchmark evidence.

The public site is static, so it cannot read files outside website/ after it is
deployed.  This command is the narrow bridge: it copies only the published
fields from benchmark JSON and validates that each raw run has its report.

Generated artifacts include:

* ``website/data/code-review.json`` — review studies and operational coverage, with separate metric definitions.
* ``website/data/price-history.json`` — all catalog prices, periods, and source provenance.
* ``website/data/benchmarks.json`` — the published A/B and capability studies.
* ``website/data/token-usage.json`` — one worked ``ComputeCost`` example plus
  the usage aggregates rendered on the Agent Studio evidence page (per model,
  per task class, per measured reissue count, and one measured session over
  time), each carrying the evidence path it came from. Dollar figures are list
  prices resolved from the dated repository price catalog; a model without a
  published price stays explicitly unpriced.
* ``website/data/model-efficiency-matrix.json`` — the public projection of
  ``ModelEfficiencyMatrix.Default.Describe(asOfUtc)`` from the same versioned
  policy and price inputs. A .NET test compares every published row with the
  real API result.
* ``website/data/task-class-recommendations.json`` — the versioned taxonomy,
  study-backed route, evidence, outcome cost, and downgrade boundary exposed
  by ``TaskClassRecommendationCatalog``.
* ``website/data/model-benchmark-matrix.json`` — external and internal
  benchmark evidence joined to the dated price catalog, with candidate rows
  and the declared fallback token assumption.
* ``website/data/language-capabilities.json`` — dated language observations,
  study inventory, threshold priors, and measured sample-cost/quality ratios.
* ``website/data/homepage-benchmarks.json`` — the three featured cost-frontier
  boards and the fields needed for the homepage chart and picks.
* ``website/data/homepage-updates.json`` — the homepage's projection of the
  price history, routing policy and effort dial: only the fields its fleet
  estimate and "Latest changes" list read, so the homepage stays within its
  JSON budget while the full public files keep their content.

Every number here is derived from checked-in evidence. Nothing is hand-authored,
so ``--check`` fails loudly when the committed site data no longer matches the
evidence.
"""
from __future__ import annotations

import argparse
import html
import json
import re
import statistics
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_EVEN
from pathlib import Path
from tempfile import NamedTemporaryFile
from language_evidence import validate_catalog, latest_records, refresh_priors
from website_modules import content_version, unversioned_imports, versioned_files


ROOT = Path(__file__).resolve().parents[1]
RESULTS = ROOT / "benchmarks" / "results"
OUTPUT = ROOT / "website" / "data" / "benchmarks.json"
USAGE_OUTPUT = ROOT / "website" / "data" / "token-usage.json"
MATRIX_OUTPUT = ROOT / "website" / "data" / "model-efficiency-matrix.json"
RECOMMENDATIONS_OUTPUT = ROOT / "website" / "data" / "task-class-recommendations.json"
BENCHMARK_MATRIX_OUTPUT = ROOT / "website" / "data" / "model-benchmark-matrix.json"
FRONTIER_OUTPUT = ROOT / "website" / "data" / "cost-frontier.json"
HOMEPAGE_OUTPUT = ROOT / "website" / "data" / "homepage-benchmarks.json"
HOMEPAGE_UPDATES_OUTPUT = ROOT / "website" / "data" / "homepage-updates.json"
EFFORT_DIAL_OUTPUT = ROOT / "website" / "data" / "effort-dial.json"
HOMEPAGE_RATE_FIELDS = ("inputPerMTok", "outputPerMTok", "cacheReadPerMTok", "cacheWritePerMTok",
                        "cacheWriteSupported", "cacheWriteOneHourPerMTok", "cacheWriteTwelveHourPerMTok",
                        "promptSizeTiers")
HOMEPAGE_FLEET_CLASS = "feature-logic"
HOMEPAGE_FLEET_LADDER = "claude"
FRONTIER_METADATA = ROOT / "src" / "TokenEconomy" / "catalog" / "cost-frontier-metadata.json"
FRONTIER_EXTERNAL_VENDORS = frozenset({"xai", "deepseek", "alibaba", "moonshot", "zai", "xiaomi", "mistral"})
PRICING_OUTPUT = ROOT / "website" / "data" / "price-history.json"
REVIEW_OUTPUT = ROOT / "website" / "data" / "code-review.json"
REVIEW_STUDIES = ROOT / "docs" / "analyses" / "code-review-studies-2026-09-12.json"
REVIEW_OPERATIONAL = ROOT / "results" / "routing-evidence" / "review" / "v1" / "review-evidence.json"
MATRIX_AS_OF_UTC = "2026-12-21T00:00:00Z"
BENCHMARK_AS_OF_UTC = "2026-12-29T00:00:00Z"

PRICE_CATALOG = ROOT / "src" / "TokenEconomy" / "catalog" / "model-prices.json"
ROUTING_POLICY = ROOT / "src" / "TokenEconomy" / "catalog" / "model-routing-policy.json"
TASK_CLASS_RECOMMENDATIONS = ROOT / "src" / "TokenEconomy" / "catalog" / "task-class-recommendations.json"
BENCHMARK_TYPES = ROOT / "src" / "TokenEconomy" / "catalog" / "benchmark-types.json"
MODEL_ASSESSMENTS = ROOT / "docs" / "analyses" / "model-assessments-2026-09-12.json"
BENCHMARK_RESULTS = ROOT / "src" / "TokenEconomy" / "catalog" / "benchmark-results.json"
DOCUMENT_RESULTS = RESULTS / "document-to-text" / "curated-hard-cases-v1"
CARD_BACKTEST = ROOT / "results" / "complexity-backtest" / "agent-studio-30-card-backtest.json"
SESSION_ANALYSIS = ROOT / "docs" / "analyses" / "long-vs-short-session-cost.md"
NAVIGATION_INCLUDE = ROOT / "website" / "_includes" / "site-navigation.html"
NAVIGATION_START = "<!-- site-navigation:start -->"
NAVIGATION_END = "<!-- site-navigation:end -->"

COMPONENTS = ("input", "output", "cacheRead", "cacheWrite")
CENT_MICRO = Decimal("0.000001")
RETIRED_GPT = re.compile(r"\bgpt-5(?:[.\-]|\b)", re.IGNORECASE)


def load(path: Path) -> dict:
    with path.open(encoding="utf-8") as source:
        return json.load(source)


def is_public_model(model_id: str) -> bool:
    return not RETIRED_GPT.match(model_id)


def public_benchmark_row(row: dict) -> dict:
    # Keep the scored model's evidence and link. A source excerpt can quote
    # comparison rows that do not belong in the public projection.
    if RETIRED_GPT.search(row.get("evidenceExcerpt") or ""):
        return {**row, "evidenceExcerpt": None}
    return row


def create_payload() -> dict:
    price_index = load_price_index(public=True)
    routing_index = load_routing_index()
    studies = []
    capability_studies = []
    for raw_path in sorted(RESULTS.rglob("*.json")):
        if raw_path.name.endswith((".report.json", ".capabilities.json")):
            continue
        raw = load(raw_path)
        # Other append-only evidence can live beside benchmark runs (for
        # example dashboard fixtures). It is intentionally outside this
        # public benchmark projection.
        if "setupId" not in raw and "corpusId" not in raw:
            continue
        report_path = raw_path.with_name(raw_path.stem + ".report.json")
        capabilities_path = raw_path.with_name(raw_path.stem + ".capabilities.json")
        if report_path.exists():
            report = load(report_path)
            if raw["setupId"] != report["setupId"] or raw["runId"] != report["runId"]:
                raise ValueError(f"Raw/report identity mismatch for {raw_path.relative_to(ROOT)}")
            raw_cases_by_variant = {}
            for case in raw["cases"]:
                usage = case["usage"]
                aggregate = raw_cases_by_variant.setdefault(case["variantId"], {
                    "model": case["model"],
                    "input": 0,
                    "output": 0,
                    "cacheRead": 0,
                    "cacheWrite": 0,
                    "tokenSamples": [],
                    "durationSamplesMs": [],
                })
                if aggregate["model"] != case["model"]:
                    raise ValueError(f"Variant maps to multiple models in {raw_path.relative_to(ROOT)}")
                for component in ("input", "output", "cacheRead", "cacheWrite"):
                    aggregate[component] += usage[component]
                aggregate["tokenSamples"].append(total_tokens(usage))
                aggregate["durationSamplesMs"].append(case["durationMs"])

            variants = []
            for variant in report["variants"]:
                raw_variant = raw_cases_by_variant.get(variant["variantId"])
                if raw_variant is None:
                    raise ValueError(f"Report variant missing raw cases in {raw_path.relative_to(ROOT)}")
                if not is_public_model(raw_variant["model"]):
                    continue
                projected = dict(variant)
                projected["averageOutcomeScore"] = variant.get("averageOutcomeScore")
                projected["averageMetrics"] = variant.get("averageMetrics", {})
                projected["costPerSuccessfulOutcomeUsd"] = variant.get("costPerSuccessfulOutcomeUsd")
                projected["model"] = raw_variant["model"]
                projected["usage"] = {
                    component: raw_variant[component] for component in COMPONENTS
                }
                projected["tokenRange"] = {
                    "minimum": min(raw_variant["tokenSamples"]),
                    "maximum": max(raw_variant["tokenSamples"]),
                }
                projected["durationRangeMs"] = {
                    "minimum": min(raw_variant["durationSamplesMs"]),
                    "maximum": max(raw_variant["durationSamplesMs"]),
                }
                projected.update(model_annotation(projected["model"], routing_index))
                variants.append(projected)
            if not variants:
                continue
            comparison_complete = len(variants) == len(report["variants"])
            studies.append({
                "setupId": raw["setupId"], "runId": raw["runId"],
                "startedAtUtc": raw["startedAtUtc"], "completedAtUtc": raw["completedAtUtc"],
                "comparisonComplete": comparison_complete,
                "winner": report["winner"] if comparison_complete else None,
                "winnerReason": report["winnerReason"] if comparison_complete else "Showing the published variants from this run.",
                "primaryMetric": report.get("primaryMetric"),
                "qualityDelta": report["qualityDelta"] if comparison_complete else None,
                "costDeltaUsd": report["costDeltaUsd"] if comparison_complete else None,
                "variants": variants,
            })
        elif capabilities_path.exists():
            capabilities = load(capabilities_path)
            if raw["runId"] != capabilities["runId"] or raw["corpusId"] != capabilities["corpusId"]:
                raise ValueError(f"Raw/capability identity mismatch for {raw_path.relative_to(ROOT)}")
            capability_studies.append({
                "corpusId": raw["corpusId"], "runId": raw["runId"],
                "startedAtUtc": raw["startedAtUtc"], "completedAtUtc": raw["completedAtUtc"],
                # Raw benchmark evidence is append-only, but the public projection
                # must not present models absent from the current catalog as real
                # capability measurements.
                "capabilities": project_capabilities(
                    raw, capabilities, price_index, routing_index),
            })
        else:
            raise ValueError(f"Missing derived result for {raw_path.relative_to(ROOT)}")
    studies.sort(key=lambda study: study["startedAtUtc"], reverse=True)
    capability_studies.sort(key=lambda study: study["startedAtUtc"], reverse=True)
    return {"schemaVersion": 3, "generatedAtUtc": datetime.now(timezone.utc).isoformat(), "studies": studies, "capabilityStudies": capability_studies}


# ---------------------------------------------------------------------------
# Token-usage aggregates for the website charts.
#
# The price arithmetic below mirrors ModelPriceCatalog.ComputeCost: greatest
# ValidFrom not after the instant, inclusive ValidTo, cache rates falling back
# to the input rate, and an explicit status instead of a silent zero.
# WebsiteTokenUsageDataTests re-costs the committed artifact through the real
# library, so the two implementations cannot drift apart unnoticed.
# ---------------------------------------------------------------------------


def parse_utc(text: str) -> datetime:
    """Parse a catalog/evidence UTC stamp, tolerating .NET's 7-digit fractions."""
    normalized = re.sub(r"(\.\d{6})\d+", r"\1", text.strip().replace("Z", "+00:00"))
    parsed = datetime.fromisoformat(normalized)
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def normalize_model_key(model: str) -> str:
    return model.strip().lower().replace(".", "-")


def load_price_index(*, public: bool = False) -> dict[str, dict]:
    index: dict[str, dict] = {}
    for listing in load(PRICE_CATALOG):
        if public and not is_public_model(listing["modelId"]):
            continue
        for key in [listing["modelId"], *listing.get("aliases", [])]:
            index[normalize_model_key(key)] = listing
    return index


def load_routing_index() -> dict[str, dict]:
    """Current policy status by canonical model id and alias.

    Benchmark evidence remains dated and append-only. Lifecycle annotations are
    deliberately current so a historical success cannot make a retired model
    appear selectable on the public site.
    """
    index: dict[str, dict] = {}
    today = datetime.now(timezone.utc).date()
    for model in load(ROUTING_POLICY)["models"]:
        status = model["routingStatus"]
        lifecycle = None
        retirement = re.search(r"\bRetires\s+(\d{4}-\d{2}-\d{2})\b", model.get("note", ""), re.I)
        if status == "deprecated":
            lifecycle = "retired" if retirement and datetime.fromisoformat(retirement.group(1)).date() <= today \
                else "deprecated"
        annotation = {
            "canonicalModel": model["canonicalId"],
            "routingStatus": status,
            "lifecycleStatus": lifecycle,
            "lifecycleNote": model.get("note") if lifecycle else None,
        }
        for key in [model["canonicalId"], *model.get("aliases", [])]:
            index[normalize_model_key(key)] = annotation
    return index


def model_annotation(model: str, routing_index: dict[str, dict]) -> dict:
    annotation = routing_index.get(normalize_model_key(model))
    if annotation is None:
        raise ValueError(f"Published model '{model}' is missing from the routing policy")
    return dict(annotation)


def infrastructure_failure(case: dict) -> bool:
    outcome = case.get("outcome")
    return outcome == "InfrastructureFailure" or (outcome is None and case["exitCode"] != 0)


def project_capabilities(
        raw: dict, capabilities: dict, price_index: dict[str, dict],
        routing_index: dict[str, dict]) -> list[dict]:
    """Re-derive public levels so legacy CLI crashes cannot read as misses."""
    raw_groups: dict[tuple[str, str], list[dict]] = {}
    for case in raw["cases"]:
        raw_groups.setdefault((case["model"], case["documentType"]), []).append(case)

    projected = []
    for row in capabilities["capabilities"]:
        if normalize_model_key(row["model"]) not in price_index:
            continue
        cases = raw_groups.get((row["model"], row["documentType"]), [])
        if not cases:
            raise ValueError(
                f"Capability row has no raw cases: {row['model']} / {row['documentType']}")
        infrastructure = sum(1 for case in cases if infrastructure_failure(case))
        attempted_cases = [case for case in cases if not infrastructure_failure(case)]
        passed = sum(1 for case in attempted_cases if case["succeeded"])
        attempted = len(attempted_cases)
        if attempted == 0:
            level = "NotAttempted"
            success_rate = None
        elif passed == 0:
            level = "NotDemonstrated"
            success_rate = 0
        elif passed == attempted and infrastructure == 0:
            level = "Demonstrated"
            success_rate = 1
        else:
            level = "Partial"
            success_rate = passed / attempted

        item = dict(row)
        item.update({
            "level": level,
            "casesAttempted": attempted,
            "casesPassed": passed,
            "infrastructureFailures": infrastructure,
            "successRate": success_rate,
        })
        item.update(model_annotation(item["model"], routing_index))
        projected.append(item)
    return projected


def money(value: Decimal) -> float:
    """Round like Math.Round(value, 6) so the C# cross-check compares equal."""
    return float(value.quantize(CENT_MICRO, rounding=ROUND_HALF_EVEN))


def compute_cost(index: dict[str, dict], model: str, usage: dict[str, int], at_utc: datetime) -> dict:
    """Cost one usage tuple at list price, or report why it has no price."""
    listing = index.get(normalize_model_key(model))
    if listing is None:
        return {"status": "UnknownModel", "totalUsd": None}
    price = None
    for entry in listing.get("history", []):
        valid_from = parse_utc(entry["validFrom"])
        valid_to = parse_utc(entry["validTo"]) if entry.get("validTo") else None
        if valid_from <= at_utc and (valid_to is None or at_utc <= valid_to) \
                and (price is None or valid_from > parse_utc(price["validFrom"])):
            price = entry
    if price is None:
        return {"status": "NoPriceForDate", "totalUsd": None}

    tiers = price.get("promptSizeTiers", [])
    if tiers and usage.get("promptTokens") is None:
        return {"status": "AmbiguousPromptSize", "totalUsd": None}
    tariff = select_prompt_size_tier(tiers, usage.get("promptTokens")) or price
    input_rate = tariff["inputPerMTok"]
    cache_read_rate = tariff.get("cacheReadPerMTok")
    cache_write_rate = tariff.get("cacheWritePerMTok")
    rates = {
        "input": Decimal(str(input_rate)),
        "output": Decimal(str(tariff["outputPerMTok"])),
        "cacheRead": Decimal(str(input_rate if cache_read_rate is None else cache_read_rate)),
        "cacheWrite": Decimal(str(input_rate if cache_write_rate is None else cache_write_rate)),
    }
    costs = {
        component: Decimal(max(usage[component], 0)) / Decimal(1_000_000) * rates[component]
        for component in COMPONENTS
    }
    return {
        "status": "Resolved",
        "currency": price.get("currency", "USD"),
        "unconfirmed": bool(price.get("unconfirmed", False)),
        "totalUsd": money(sum(costs.values(), Decimal(0))),
        "components": {component: money(costs[component]) for component in COMPONENTS},
    }


def select_prompt_size_tier(tiers: list[dict], prompt_tokens: int | None) -> dict | None:
    """Return the highest prompt-size tier the prompt reaches, like ModelPriceCatalog.ComputeCost."""
    if not tiers or prompt_tokens is None:
        return None
    return max((tier for tier in tiers if tier["minPromptTokens"] <= prompt_tokens),
               key=lambda tier: tier["minPromptTokens"], default=None)


def benchmark_usage(assumption: dict[str, int]) -> dict[str, int]:
    """Cost the declared task as one request: its prompt is fresh input plus cache reads and writes."""
    return {**assumption, "promptTokens": assumption["input"] + assumption["cacheRead"] + assumption["cacheWrite"]}


def benchmark_price_tier(price: dict, usage: dict[str, int], derived: dict) -> dict | None:
    """Name the prompt-size tier that priced the declared assumption, like ModelBenchmarkCell.PriceTier."""
    tiers = price.get("promptSizeTiers") or []
    if derived.get("totalUsd") is None or not tiers:
        return None
    applied = select_prompt_size_tier(tiers, usage["promptTokens"])
    return {"name": "standard" if applied is None else "longPrompt",
            "promptTokens": usage["promptTokens"],
            "fromPromptTokens": None if applied is None else applied["minPromptTokens"]}


def benchmark_cheaper(candidate: dict, reference: dict) -> bool:
    """Compare cost per task only with cost per task, like ModelBenchmarkMatrix.FindCandidates."""
    return (candidate["costPerTaskUsd"] is not None and reference["costPerTaskUsd"] is not None
            and candidate["costPerTaskUsd"] < reference["costPerTaskUsd"])


def resolve_price(index: dict[str, dict], model: str, at_utc: datetime) -> dict:
    """Expose the same dated price row used by compute_cost without copying it into evidence."""
    listing = index.get(normalize_model_key(model))
    if listing is None:
        return {"status": "UnknownModel"}
    selected = None
    for entry in listing.get("history", []):
        valid_from = parse_utc(entry["validFrom"])
        valid_to = parse_utc(entry["validTo"]) if entry.get("validTo") else None
        if valid_from <= at_utc and (valid_to is None or at_utc <= valid_to) \
                and (selected is None or valid_from > parse_utc(selected["validFrom"])):
            selected = entry
    if selected is None:
        return {"status": "NoPriceForDate"}
    return {
        "status": "Resolved",
        "currency": selected.get("currency", "USD"),
        "inputPerMTok": selected["inputPerMTok"],
        "outputPerMTok": selected["outputPerMTok"],
        "cacheReadPerMTok": selected.get("cacheReadPerMTok"),
        "cacheWritePerMTok": selected.get("cacheWritePerMTok"),
        "promptSizeTiers": selected.get("promptSizeTiers", []),
        "validFromUtc": selected["validFrom"],
        "unconfirmed": bool(selected.get("unconfirmed", False)),
    }


def empty_usage() -> dict[str, int]:
    return {component: 0 for component in COMPONENTS}


def add_usage(target: dict[str, int], usage: dict[str, int]) -> None:
    for component in COMPONENTS:
        target[component] += usage[component]


def total_tokens(usage: dict[str, int]) -> int:
    return sum(usage[component] for component in COMPONENTS)


def latest_document_run(index: dict[str, dict]) -> tuple[Path, dict, dict]:
    candidates = [
        path for path in DOCUMENT_RESULTS.glob("*.json")
        if not path.name.endswith((".capabilities.json", ".report.json"))
    ]
    for path in sorted(candidates, reverse=True):
        run = load(path)
        at_utc = parse_utc(run["startedAtUtc"])
        for case in run["cases"]:
            if (case["succeeded"] and total_tokens(case["usage"]) > 0
                    and compute_cost(index, case["model"], case["usage"], at_utc)["status"] == "Resolved"):
                return path, run, case
    raise ValueError(f"No document benchmark run has a successful priced public case below {DOCUMENT_RESULTS.relative_to(ROOT)}")


def create_worked_example(index: dict[str, dict], document_run: Path, run: dict, case: dict) -> dict:
    """A single real case that demonstrates the library's dated cost path."""
    model = case["model"]
    at_utc = parse_utc(run["startedAtUtc"])
    cost = compute_cost(index, model, case["usage"], at_utc)
    price = resolve_price(index, model, at_utc)
    if cost["status"] != "Resolved" or price["status"] != "Resolved":
        raise ValueError(f"Worked example model '{model}' has no price at {at_utc:%Y-%m-%d}")

    return {
        "source": {
            "evidencePath": str(document_run.relative_to(ROOT)).replace("\\", "/"),
            "corpusId": run["corpusId"],
            "runId": run["runId"],
            "caseId": case["caseId"],
        },
        "model": model,
        "atUtc": run["startedAtUtc"],
        "usage": case["usage"],
        "tokens": total_tokens(case["usage"]),
        "price": price,
        "cost": cost,
    }


def create_document_usage(index: dict[str, dict], document_run: Path, run: dict) -> tuple[dict, dict]:
    """Per-model and per-document-type usage from the capability corpus run.

    This is the widest measured slice in the repository: every model attempts
    every document class once, so model and task class are directly comparable.
    """
    cases = [
        case for case in run["cases"]
        if normalize_model_key(case["model"]) in index
    ]
    priced_at = parse_utc(run["startedAtUtc"])
    evidence = str(document_run.relative_to(ROOT)).replace("\\", "/")

    by_model: dict[str, dict] = {}
    by_type: dict[str, dict] = {}
    failed_usage = empty_usage()
    failed_with_usage = 0
    without_usage = 0
    for case in cases:
        recorded = total_tokens(case["usage"]) > 0
        without_usage += 0 if recorded else 1
        failed_infrastructure = infrastructure_failure(case)
        for group, key in ((by_model, case["model"]), (by_type, case["documentType"])):
            bucket = group.setdefault(key, {
                "cases": 0, "casesPassed": 0, "casesWithUsage": 0,
                "infrastructureFailures": 0, "usage": empty_usage(),
            })
            bucket["cases"] += 1
            bucket["casesPassed"] += 1 if case["succeeded"] else 0
            bucket["casesWithUsage"] += 1 if recorded else 0
            bucket["infrastructureFailures"] += 1 if failed_infrastructure else 0
            add_usage(bucket["usage"], case["usage"])
        if not case["succeeded"] and recorded:
            failed_with_usage += 1
            add_usage(failed_usage, case["usage"])

    models = sorted(
        (
            {
                "model": model,
                **bucket,
                "tokens": total_tokens(bucket["usage"]),
                "cost": compute_cost(index, model, bucket["usage"], priced_at),
            }
            for model, bucket in by_model.items()
        ),
        key=lambda row: (-row["tokens"], row["model"]),
    )
    # Corpus order, not token order: the classes are a fixed, comparable set.
    types = [
        {"documentType": name, **bucket, "tokens": total_tokens(bucket["usage"])}
        for name, bucket in by_type.items()
    ]

    run_usage = empty_usage()
    for bucket in by_model.values():
        add_usage(run_usage, bucket["usage"])

    source = {
        "corpusId": run["corpusId"], "runId": run["runId"],
        "startedAtUtc": run["startedAtUtc"], "completedAtUtc": run["completedAtUtc"],
        "evidencePath": evidence, "pricedAtUtc": run["startedAtUtc"],
        "cases": len(cases),
        "casesPassed": sum(1 for case in cases if case["succeeded"]),
        # Cases whose CLI never started record no tokens at all; they carry no
        # token or cost information and must not read as an efficient model.
        "casesWithUsage": len(cases) - without_usage,
        "casesWithoutUsage": without_usage,
        "usage": run_usage, "tokens": total_tokens(run_usage),
        "failedCasesWithUsage": failed_with_usage,
        "failedCaseTokens": total_tokens(failed_usage),
        "infrastructureFailures": sum(1 for case in cases if infrastructure_failure(case)),
        "pricedModels": sum(
            1 for row in models if row["cost"]["status"] == "Resolved" and row["tokens"] > 0),
    }
    return {"source": source, "models": models}, {"source": source, "documentTypes": types}


def create_card_usage() -> dict:
    """Observed token totals per card task class and per measured reissue count.

    Reissues are the backtest's attempt proxy (measured entry count minus one),
    not a semantic retry classification, and the raw card totals over-count
    cached Codex input — so these rows stay in tokens and are never costed.
    """
    backtest = load(CARD_BACKTEST)
    rows = backtest["rows"]

    by_type: dict[str, dict] = {}
    for row in rows:
        bucket = by_type.setdefault(row["TaskType"], {"cards": 0, "tokens": 0, "reissues": 0, "samples": []})
        bucket["cards"] += 1
        bucket["tokens"] += row["ActualTokens"]
        bucket["reissues"] += row["ActualReissues"]
        bucket["samples"].append(row["ActualTokens"])

    task_types = sorted(
        (
            {
                "taskType": name, "cards": bucket["cards"], "tokens": bucket["tokens"],
                "medianTokens": int(statistics.median(bucket["samples"])),
                "reissues": bucket["reissues"],
            }
            for name, bucket in by_type.items()
        ),
        key=lambda row: (-row["tokens"], row["taskType"]),
    )

    labels = ["0", "1", "2", "3+"]
    buckets = {label: {"reissues": label, "cards": 0, "tokens": 0} for label in labels}
    for row in rows:
        label = labels[min(row["ActualReissues"], 3)]
        buckets[label]["cards"] += 1
        buckets[label]["tokens"] += row["ActualTokens"]

    tokens = sum(row["ActualTokens"] for row in rows)
    reissued_tokens = sum(row["ActualTokens"] for row in rows if row["ActualReissues"] > 0)
    return {
        "source": {
            "evidencePath": str(CARD_BACKTEST.relative_to(ROOT)).replace("\\", "/"),
            "generatedAtUtc": backtest["generatedAtUtc"],
            "selection": backtest["source"]["selection"],
            "reissueMeasurement": backtest["measurement"]["reissues"],
            "cards": len(rows), "tokens": tokens,
            "reissuedCards": sum(1 for row in rows if row["ActualReissues"] > 0),
            "reissuedTokens": reissued_tokens,
        },
        "taskTypes": task_types,
        "reissueBuckets": [buckets[label] for label in labels],
    }


def create_session_usage(index: dict[str, dict]) -> dict:
    """The one measured multi-turn session in the repository, turn by turn.

    Parsed out of the analysis document that owns the query contract, so the
    chart cannot drift from the prose. The parser is deliberately strict: an
    edit that changes the table shape fails the data build instead of silently
    publishing stale turns.
    """
    text = SESSION_ANALYSIS.read_text(encoding="utf-8")
    section = re.search(r"### 5\.1 (.+?)\n(.*?)\n### ", text, re.S)
    if section is None:
        raise ValueError(f"Section 5.1 not found in {SESSION_ANALYSIS.relative_to(ROOT)}")
    body = section.group(2)

    model = re.search(r"real `([a-z0-9.\-]+)` session\s*`?([0-9a-f-]{36})`?", body, re.S)
    if model is None:
        raise ValueError("Section 5.1 no longer states its model and session id")

    turns = []
    for row in re.finditer(
        r"^\|\s*(\d+)\s*\|\s*([\d]{4}-[\d]{2}-[\d]{2} [\d:]{8})\s*\|[^|]*\|"
        r"\s*([\d,]+)\s*\|\s*([\d,]+)\s*\|\s*([\d,]+)\s*\|\s*([\d,]+)\s*\|\s*\$([\d.]+)\s*\|",
        body, re.M,
    ):
        turn, completed, fresh, cache_read, cache_write, output, documented = row.groups()
        usage = {
            "input": int(fresh.replace(",", "")), "output": int(output.replace(",", "")),
            "cacheRead": int(cache_read.replace(",", "")), "cacheWrite": int(cache_write.replace(",", "")),
        }
        at_utc = parse_utc(completed.replace(" ", "T") + "Z")
        cost = compute_cost(index, model.group(1), usage, at_utc)
        if cost["status"] != "Resolved":
            raise ValueError(f"Session model '{model.group(1)}' has no catalog price at {at_utc:%Y-%m-%d}")
        # The document publishes its own list-price column. Recompute it from the
        # catalog and refuse to publish a chart that disagrees with the prose.
        if abs(Decimal(str(cost["totalUsd"])) - Decimal(documented)) > CENT_MICRO / 2:
            raise ValueError(
                f"Turn {turn} cost {cost['totalUsd']} disagrees with the documented ${documented}")
        turns.append({
            "turn": int(turn), "completedAtUtc": at_utc.isoformat().replace("+00:00", "Z"),
            "usage": usage, "tokens": total_tokens(usage),
            "costUsd": cost["totalUsd"], "costComponents": cost["components"],
        })
    if len(turns) < 2:
        raise ValueError("Section 5.1 no longer contains a multi-turn table")

    totals = empty_usage()
    for turn in turns:
        add_usage(totals, turn["usage"])
    cost_total = sum(Decimal(str(turn["costUsd"])) for turn in turns)
    cache_write_cost = sum(Decimal(str(turn["costComponents"]["cacheWrite"])) for turn in turns)
    return {
        "source": {
            "evidencePath": str(SESSION_ANALYSIS.relative_to(ROOT)).replace("\\", "/"),
            "title": section.group(1).strip(),
            "model": model.group(1), "sessionId": model.group(2),
            "reproducibility": "Read-only Agent Studio bus query; the raw responses are not checked in.",
        },
        "turns": turns,
        "totals": {
            "usage": totals, "tokens": total_tokens(totals),
            "costUsd": money(cost_total),
            "cacheWriteCostUsd": money(cache_write_cost),
            "cacheWriteCostShare": float((cache_write_cost / cost_total).quantize(Decimal("0.0001"))),
            "spanHours": round(
                (parse_utc(turns[-1]["completedAtUtc"]) - parse_utc(turns[0]["completedAtUtc"])).total_seconds() / 3600,
                2),
        },
    }


def create_usage_payload() -> dict:
    index = load_price_index(public=True)
    document_run, run, example = latest_document_run(index)
    by_model, by_document_type = create_document_usage(index, document_run, run)
    return {
        "schemaVersion": 2,
        "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "priceCatalogPath": str(PRICE_CATALOG.relative_to(ROOT)).replace("\\", "/"),
        "workedExample": create_worked_example(index, document_run, run, example),
        "byModel": by_model,
        "byDocumentType": by_document_type,
        "byCard": create_card_usage(),
        "session": create_session_usage(index),
    }


def matrix_context(model, listing, policy, as_of):
    """Keep policy permission, task evidence, and external measurements separate."""
    model_id = listing['modelId']
    benchmark_types = {item['id']: item for item in load(BENCHMARK_TYPES)['records']}
    benchmark_as_of = as_of.date().isoformat()
    latest = {}
    for record in load(BENCHMARK_RESULTS)['records']:
        if record["benchmarkTypeId"].startswith("cost-frontier-"):
            continue  # Explorer-only evidence never changes the existing policy matrix.
        if (record['modelId'] != model_id or record['publishedAt'] > benchmark_as_of
                or RETIRED_GPT.search(record['sourceUrl'])):
            continue
        key = (record['benchmarkTypeId'], record['reasoningEffort'])
        if key not in latest or record['publishedAt'] > latest[key]['publishedAt']:
            latest[key] = public_benchmark_row(record)
    external = []
    for record in latest.values():
        benchmark = benchmark_types[record['benchmarkTypeId']]
        external.append({
            'id': record['id'], 'benchmarkId': benchmark['id'],
            'name': benchmark['name'], 'version': benchmark['version'],
            'unit': benchmark['unit'], 'maximumScore': benchmark.get('maximumScore'),
            'effort': record['reasoningEffort'], 'score': record['score'],
            'publishedAt': record['publishedAt'], 'sourceUrl': record['sourceUrl'],
            'confidence': record['confidence'],
            **({'evidenceClass': record['evidenceClass']} if 'evidenceClass' in record else {}),
            'evidenceStatus': record.get('evidenceStatus', 'unknown'),
            'sampleContext': record.get('evidenceExcerpt') if record['confidence'] == 'ownRun' else None,
            'secondaryMetrics': record.get('secondaryMetrics', {}),
            'context': record.get('context'),
            'evidenceExcerpt': record.get('evidenceExcerpt'),
        })
    external.sort(key=lambda item: (item['publishedAt'], item['benchmarkId'], item['effort']), reverse=True)
    recommendation_data = load(TASK_CLASS_RECOMMENDATIONS)
    studies = []
    study_items = []
    for item in recommendation_data['recommendations']:
        study_items.append(item)
        if item.get('historicalBaseline') and is_public_model(item['historicalBaseline']['recommended']['model']):
            study_items.append({**item, **item['historicalBaseline'],
                                'label': item['label'] + ' (historical baseline)',
                                'equivalentRoutes': [], 'downgrade': None})
    for item in study_items:
        routes = [item['recommended'], *item.get('equivalentRoutes', [])]
        if item.get('downgrade'):
            routes.append(item['downgrade'])
        matching = [route for route in routes if route['model'] == model_id]
        if not matching:
            continue
        primary = item['recommended']['model'] == model_id
        studies.append({
            'id': item['id'], 'label': item['label'], 'status': item['status'],
            'efforts': sorted({route['thinkingLevel'] for route in matching}),
            'primaryRecommendation': primary,
            'scenarioCount': item['scenarioCount'],
            'outcomeRate': item['outcomeRate'] if primary else None,
            'costPerSuccessfulOutcome': item['costPerSuccessfulOutcome'] if primary else None,
            'benchmarkStatus': item['benchmarkStatus'],
            'references': [e['reference'] for e in item['evidence']],
        })
    routes = [{
        'effort': route['thinkingLevel'], 'role': route['workflowRole'],
        'minimumTaskScore': route.get('minimumScore'),
        'maximumTaskScore': route.get('maximumScore'),
    } for route in policy['routes'] if route['modelId'] == model_id]
    fallbacks = [{'effort': route['thinkingLevel'], 'forRoutes': route['forRouteIds']}
                 for route in policy['providerFallbacks'] if route['modelId'] == model_id]
    return {
        'displayName': listing.get('displayName', model_id),
        'releaseDate': listing.get('releaseDate'),
        'releaseDateSource': listing.get('releaseDateSource'),
        'policy': {
            'version': policy['policyVersion'], 'evidenceAsOfDate': policy['evidenceAsOfDate'],
            'reason': model.get('note'), 'workflowRoles': model.get('workflowRoles', []),
            'routes': routes, 'fallbacks': fallbacks,
        },
        'evidence': {
            'external': external, 'taskStudies': studies,
            'assessment': next((item for item in load(MODEL_ASSESSMENTS)['models'] if item['modelId'] == model_id), None) if MODEL_ASSESSMENTS.exists() else None,
            'taskStudiesAsOfDate': recommendation_data['evidenceAsOfDate'],
        },
    }



def create_matrix_payload() -> dict:
    """Project Describe() from its policy and catalog inputs for the static site."""
    price_index = load_price_index(public=True)
    policy = load(ROUTING_POLICY)
    as_of = parse_utc(MATRIX_AS_OF_UTC)
    suitability = {
        "light": {
            "heavyDesign": "underpowered", "planning": "underpowered", "decisionMaking": "underpowered", "feature": "underpowered",
            "mechanicalChore": "ideal", "docEdit": "ideal",
            "research": "underpowered", "review": None,
            "htmlUiImplementation": "underpowered", "sourceCodeReview": "underpowered",
            "securityAssessment": "underpowered", "redundancyDetection": "underpowered",
            "graphicalQualityJudgment": None, "consistencyChecking": None,
        },
        "balanced": {
            "heavyDesign": "capable", "planning": "underpowered", "decisionMaking": "underpowered", "feature": "ideal",
            "mechanicalChore": "capable", "docEdit": "capable",
            "research": "ideal", "review": None,
            "htmlUiImplementation": "capable", "sourceCodeReview": "ideal",
            "securityAssessment": "underpowered", "redundancyDetection": "capable",
            "graphicalQualityJudgment": None, "consistencyChecking": None,
        },
        "frontier": {
            "heavyDesign": "ideal", "planning": "ideal", "decisionMaking": "ideal", "feature": "capable",
            "mechanicalChore": "overkill", "docEdit": "overkill",
            "research": "capable", "review": None,
            "htmlUiImplementation": "ideal", "sourceCodeReview": "overkill",
            "securityAssessment": "ideal", "redundancyDetection": "ideal",
            "graphicalQualityJudgment": None, "consistencyChecking": None,
        },
    }
    rows = []
    for model in policy["models"]:
        if not is_public_model(model["canonicalId"]):
            continue
        listing = price_index.get(normalize_model_key(model["priceCatalogId"]))
        if listing is None:
            raise ValueError(
                f"Matrix model '{model['priceCatalogId']}' is missing from the price catalog")
        reference = {"input": 1_000_000, "output": 200_000, "cacheRead": 0, "cacheWrite": 0,
                     "promptTokens": 20_000}
        cost = compute_cost(price_index, listing["modelId"], reference, as_of)
        price = resolve_price(price_index, listing["modelId"], as_of)
        total = cost["totalUsd"]
        cost_class = "unknown" if total is None else "economy" if total < 4 else "standard" if total < 8 else "premium"
        if price["status"] == "Resolved":
            matrix_price = {
                "status": "resolved",
                "currency": price["currency"],
                "inputPerMTok": price["inputPerMTok"],
                "outputPerMTok": price["outputPerMTok"],
                # ModelPriceCatalog.ComputeCost bills a missing cache-read rate at
                # the input rate. Publish that effective rate so the table always
                # shows a concrete cached-input price when a price is resolved.
                "cachedInputPerMTok": price["cacheReadPerMTok"]
                if price["cacheReadPerMTok"] is not None else price["inputPerMTok"],
                "cachedInputUsesInputFallback": price["cacheReadPerMTok"] is None,
                "validFromUtc": price["validFromUtc"],
                "promptSizeTiers": price["promptSizeTiers"],
                "unconfirmed": price["unconfirmed"],
            }
        else:
            matrix_price = {"status": "noPriceInCatalog"}
        status = model["routingStatus"]
        rows.append({
            **matrix_context(model, listing, policy, as_of),
            "modelId": listing["modelId"],
            "vendor": listing.get("vendor"),
            "cli": {"anthropic": "claude", "openai": "codex", "google": "antigravity"}.get(listing.get("vendor")),
            "tier": model["capabilityTier"],
            "costClass": cost_class,
            "price": matrix_price,
            "effortLevels": ["xHigh" if level == "xhigh" else level for level in model["supportedThinkingLevels"]],
            "suitability": suitability[model["capabilityTier"]],
            "restricted": status == "restricted",
            "deprecated": status == "deprecated",
            "costUnconfirmed": cost.get("unconfirmed", False),
            "selectionStatus": status,
            "evidenceStatus": model["evidenceStatus"],
            "provisional": model["provisional"],
            "testOnly": model.get("testOnly", False),
        })

    # Direct API inventory is published in price history. Every price in effect
    # for a fleet vendor must also have a known cost class in the routing matrix.
    fleet_vendors = {provider["id"] for provider in policy["providers"]}
    rows_by_model = {row["modelId"]: row for row in rows}
    generation_utc = datetime.now(timezone.utc)
    for listing in load(PRICE_CATALOG):
        if listing.get("vendor") not in fleet_vendors:
            continue
        current_price = resolve_price(price_index, listing["modelId"], generation_utc)
        if current_price["status"] != "Resolved":
            continue
        row = rows_by_model.get(listing["modelId"])
        if row is None or row["costClass"] == "unknown":
            raise ValueError(
                f"Catalog model '{listing['modelId']}' has a price valid at generation time "
                f"but the website matrix has an unknown cost class; advance MATRIX_AS_OF_UTC")
    return {
        "schemaVersion": 2,
        "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "asOfUtc": MATRIX_AS_OF_UTC,
        "source": "ModelEfficiencyMatrix.Default.Describe(asOfUtc)",
        "priceCatalogPath": str(PRICE_CATALOG.relative_to(ROOT)).replace("\\", "/"),
        "routingPolicyPath": str(ROUTING_POLICY.relative_to(ROOT)).replace("\\", "/"),
        "rows": rows,
    }


def create_benchmark_matrix_payload() -> dict:
    """Join append-only benchmark rows to dated catalog prices for the public matrix."""
    type_document = load(BENCHMARK_TYPES)
    result_document = load(BENCHMARK_RESULTS)
    price_index = load_price_index()
    as_of = parse_utc(BENCHMARK_AS_OF_UTC)
    as_of_date = as_of.date()
    assumption = {"input": 100_000, "output": 10_000, "cacheRead": 0, "cacheWrite": 0}
    total_assumed_tokens = total_tokens(assumption)
    usage = benchmark_usage(assumption)
    default_id = "artificial-analysis-intelligence-index-v4.3.2"
    references = {default_id: {"modelId": "gpt-6-luna", "effort": "max"}}
    test_only = {model["canonicalId"] for model in load(ROUTING_POLICY)["models"] if model.get("testOnly")}
    matrices = []
    for benchmark_type in type_document["records"]:
        if benchmark_type["id"].startswith("cost-frontier-") or RETIRED_GPT.search(benchmark_type["methodologyUrl"]):
            continue  # This explorer retains named rungs and chart-read costs separately.
        type_id = benchmark_type["id"]
        source_rows = [row for row in result_document["records"] if row["benchmarkTypeId"] == type_id]
        groups: dict[tuple[str, str], list[dict]] = {}
        for row in source_rows:
            if (is_public_model(row["modelId"]) and not RETIRED_GPT.search(row["sourceUrl"])
                    and datetime.fromisoformat(row["publishedAt"]).date() <= as_of_date):
                groups.setdefault((row["modelId"], row["reasoningEffort"]), []).append(public_benchmark_row(row))
        cells = []
        for (model, effort), evidence in groups.items():
            evidence.sort(key=lambda row: row["sourceUrl"])
            evidence.sort(key=lambda row: (row["publishedAt"], row["retrievedAt"]), reverse=True)
            selected = evidence[0]
            cost_source = selected.get("costSource")
            reported = selected.get("secondaryMetrics", {}).get("costPerTaskUsd")
            published = None if cost_source == "chartRead" else reported
            derived = compute_cost(price_index, model, usage, as_of)
            if cost_source == "unavailable":
                cost, basis = None, "unavailable"
            elif reported is not None:
                cost = reported
                basis = "chartRead" if cost_source == "chartRead" else "publishedPerTask"
            else:
                cost = derived.get("totalUsd")
                basis = "declaredTokenAssumption" if cost is not None else "unavailable"
            price = resolve_price(price_index, model, as_of)
            blended = None if derived.get("totalUsd") is None else money(
                Decimal(str(derived["totalUsd"])) / Decimal(total_assumed_tokens) * Decimal(1_000_000))
            age = (as_of_date - datetime.fromisoformat(selected["publishedAt"]).date()).days
            cells.append({
                "modelId": model,
                "effort": effort,
                "score": selected["score"],
                "scoreIsNormalized": False,
                "prices": price,
                "publishedInputTokensPerTask": selected.get("secondaryMetrics", {}).get("inputTokensPerTask"),
                "publishedOutputTokensPerTask": selected.get("secondaryMetrics", {}).get("outputTokensPerTask"),
                "publishedCostPerTaskUsd": published,
                "costPerTaskUsd": cost,
                "costBasis": basis,
                "blendedPricePerMillionTokensUsd": blended,
                "priceTier": benchmark_price_tier(price, usage, derived),
                "scorePerDollar": None if not cost or benchmark_type["direction"] == "lowerIsBetter" else float(
                    (Decimal(str(selected["score"])) / Decimal(str(cost))).quantize(CENT_MICRO, rounding=ROUND_HALF_EVEN)),
                "scoreDeltaToReference": None,
                "costDeltaToReferenceUsd": None,
                "evidenceAgeDays": age,
                "stale": age > 90,
                "evidence": evidence,
            })
        effort_order = {name: index for index, name in enumerate(
            ["minimal", "low", "medium", "high", "xHigh", "ultra", "max", "unspecified"])}
        cells.sort(key=lambda cell: (cell["modelId"], effort_order[cell["effort"]]))
        reference = references.get(type_id)
        reference_cell = next((cell for cell in cells if reference and
            cell["modelId"] == reference["modelId"] and cell["effort"] == reference["effort"]), None)
        if reference_cell:
            for cell in cells:
                cell["scoreDeltaToReference"] = float(
                    Decimal(str(cell["score"])) - Decimal(str(reference_cell["score"])))
                if cell["costPerTaskUsd"] is not None and reference_cell["costPerTaskUsd"] is not None:
                    cell["costDeltaToReferenceUsd"] = money(
                        Decimal(str(cell["costPerTaskUsd"])) - Decimal(str(reference_cell["costPerTaskUsd"])))
        candidates = [] if reference_cell is None else [
            cell for cell in cells
            if cell is not reference_cell and cell["modelId"] not in test_only and (
                cell["score"] <= reference_cell["score"] if benchmark_type["direction"] == "lowerIsBetter"
                else cell["score"] >= reference_cell["score"])
            and benchmark_cheaper(cell, reference_cell)
        ]
        candidates.sort(key=lambda cell: (
            cell["score"] if benchmark_type["direction"] == "lowerIsBetter" else -cell["score"],
            cell["costPerTaskUsd"] if cell["costPerTaskUsd"] is not None else float("inf"),
            cell["modelId"], effort_order[cell["effort"]]))
        matrices.append({
            **benchmark_type,
            "reference": reference if reference_cell else None,
            "cells": cells,
            "candidates": [{"modelId": cell["modelId"], "effort": cell["effort"],
                "score": cell["score"], "costPerTaskUsd": cell["costPerTaskUsd"],
                "evidence": [{**row,
                    "evidenceAgeDays": max(0, (as_of_date - datetime.fromisoformat(row["publishedAt"]).date()).days),
                    "stale": (as_of_date - datetime.fromisoformat(row["publishedAt"]).date()).days > 90}
                    for row in cell["evidence"]]} for cell in candidates],
        })

    default_matrix = next(matrix for matrix in matrices if matrix["id"] == default_id)
    challenger = next(cell for cell in default_matrix["cells"] if cell["modelId"] == "gpt-6-sol" and cell["effort"] == "max")
    reference = next(cell for cell in default_matrix["cells"] if cell["modelId"] == "gpt-6-luna" and cell["effort"] == "max")
    better = challenger["score"] > reference["score"]
    cheaper = challenger["costPerTaskUsd"] < reference["costPerTaskUsd"]
    return {
        "schemaVersion": 1,
        "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "asOfUtc": BENCHMARK_AS_OF_UTC,
        "defaultBenchmarkTypeId": default_id,
        "source": {
            "benchmarkTypes": BENCHMARK_TYPES.relative_to(ROOT).as_posix(),
            "benchmarkResults": BENCHMARK_RESULTS.relative_to(ROOT).as_posix(),
            "priceCatalog": PRICE_CATALOG.relative_to(ROOT).as_posix(),
        },
        "tokenAssumption": {
            **assumption,
            "note": "Used only when the selected evidence row has no published cost per task."
        },
        "provenanceFacts": [
            {"label": "Price catalog snapshot", "date": MATRIX_AS_OF_UTC[:10], "path": PRICE_CATALOG.relative_to(ROOT).as_posix()},
            {"label": "Benchmark definitions captured through", "date": max(row["capturedAt"] for row in type_document["records"] if not row["id"].startswith("cost-frontier-")), "path": BENCHMARK_TYPES.relative_to(ROOT).as_posix()},
            {"label": "Benchmark results retrieved through", "date": max(row["retrievedAt"] for row in result_document["records"] if not row["benchmarkTypeId"].startswith("cost-frontier-")), "path": BENCHMARK_RESULTS.relative_to(ROOT).as_posix()},
        ],
        "drivingQuestion": {
            "question": "Is gpt-6-sol at API max better and cheaper than gpt-6-luna at API max on Intelligence Index v4.3.2?",
            "benchmarkTypeId": default_id,
            "challenger": {"modelId": "gpt-6-sol", "effort": "max"},
            "reference": {"modelId": "gpt-6-luna", "effort": "max"},
            "better": better,
            "cheaper": cheaper,
            "answer": "Better on this score, but not cheaper per published task or per token." if better and not cheaper else
                "Better and cheaper on this evidence." if better and cheaper else "The evidence does not establish both claims.",
        },
        "modelAssessments": load(MODEL_ASSESSMENTS)["models"] if MODEL_ASSESSMENTS.exists() else [],
        "benchmarkTypes": matrices,
    }


def create_recommendation_payload() -> dict:
    """Validate and publish the library's task-class recommendation source."""
    document = load(TASK_CLASS_RECOMMENDATIONS)
    price_index = load_price_index()
    measured = []
    for item in document["recommendations"]:
        measured.append(item)
        if item.get("historicalBaseline"):
            measured.append({"id": item["id"], **item["historicalBaseline"]})
        routes = [item["recommended"], *item.get("equivalentRoutes", []), *item.get("gpt6Candidates", [])]
        for route in routes:
            route["priceAsOfDate"] = document["evidenceAsOfDate"]
            route["price"] = resolve_price(price_index, route["model"],
                                           parse_utc(document["evidenceAsOfDate"] + "T00:00:00Z"))
    for recommendation in measured:
        if recommendation["status"] not in {"controlledPilot", "controlledCodingEvidence"}:
            continue
        raw_paths = [
            ROOT / line["reference"] for line in recommendation["evidence"]
            if line["evidenceKind"] == "controlled" and line["reference"].endswith(".json")
        ]
        if len(raw_paths) != recommendation["scenarioCount"]:
            raise ValueError(f"{recommendation['id']} scenario count disagrees with controlled evidence")
        runs = [load(path) for path in raw_paths]
        cases = [case for run in runs for case in run["cases"]]
        if len(cases) != recommendation["attemptCount"]:
            raise ValueError(f"{recommendation['id']} attempt count disagrees with controlled evidence")
        route = recommendation["recommended"]
        selected = [
            (run, case) for run in runs for case in run["cases"]
            if case["model"] == route["model"]
            and (case.get("thinkingLevel") or "").lower().replace("-", "")
                == route["thinkingLevel"].lower().replace("-", "")
        ]
        successes = sum(1 for _run, case in selected if case["succeeded"])
        measured_rate = successes / len(selected) if selected else None
        if measured_rate is None or abs(measured_rate - recommendation["outcomeRate"]) > 0.000001:
            raise ValueError(f"{recommendation['id']} outcome rate disagrees with controlled evidence")
        cost = recommendation.get("costPerSuccessfulOutcome")
        if cost and cost["amountUsd"] is not None:
            total = Decimal(0)
            for run, case in selected:
                if case.get("costUsd") is not None:
                    total += Decimal(str(case["costUsd"]))
                else:
                    priced = compute_cost(
                        price_index, case["model"], case["usage"], parse_utc(run["startedAtUtc"]))
                    if priced["status"] != "Resolved":
                        raise ValueError(f"{recommendation['id']} contains unpriced controlled usage")
                    total += Decimal(str(priced["totalUsd"]))
            measured_cost = money(total / successes) if successes else None
            if measured_cost != cost["amountUsd"]:
                raise ValueError(
                    f"{recommendation['id']} cost/outcome {cost['amountUsd']} disagrees with {measured_cost}")
    for item in document["recommendations"]:
        baseline = item.get("historicalBaseline")
        if baseline and not is_public_model(baseline["recommended"]["model"]):
            del item["historicalBaseline"]
    payload = dict(document)
    payload["generatedAtUtc"] = datetime.now(timezone.utc).isoformat()
    payload["source"] = str(TASK_CLASS_RECOMMENDATIONS.relative_to(ROOT)).replace("\\", "/")
    return payload


PRICE_BENCHMARK = "terminal-bench-v2.1-aa-intelligence-harness"


def create_capability_history(models: list[dict], results: list[dict], through: str) -> list[dict]:
    """Reprice the highest published score at release, publication and tariff boundaries."""
    listings = {model["modelId"]: model for model in models}
    index = {normalize_model_key(key): model for key, model in listings.items()}
    ranked = sorted((row for row in results if row["benchmarkTypeId"] == PRICE_BENCHMARK
                     and row["modelId"] in listings and row["score"] > 0),
                    key=lambda row: (-row["score"], row["modelId"], row["id"]))
    dates = {row["publishedAt"] for row in ranked}
    for model_id in {row["modelId"] for row in ranked}:
        model = listings[model_id]
        if model["releaseDate"]:
            dates.add(model["releaseDate"])
        for price in model["history"]:
            dates.add(price["validFrom"][:10])
            if price.get("validTo"):
                dates.add((parse_utc(price["validTo"]).date() + timedelta(days=1)).isoformat())

    points = []
    previous = None
    for day in sorted(d for d in dates if d <= through):
        winner = next((row for row in ranked if row["publishedAt"] <= day
                       and listings[row["modelId"]]["releaseDate"]
                       and listings[row["modelId"]]["releaseDate"] <= day), None)
        if winner is None:
            continue
        model_id = winner["modelId"]
        instant = parse_utc(day)
        price = resolve_price(index, model_id, instant)
        key = (winner["id"], price.get("validFromUtc"))
        if key == previous:
            continue
        previous = key
        cost = compute_cost(index, model_id, CAPABILITY_USAGE, instant)["totalUsd"]
        points.append({"date": day, "modelId": model_id, "resultId": winner["id"],
                       "publishedAt": winner["publishedAt"], "sourceUrl": winner["sourceUrl"],
                       "effort": winner["reasoningEffort"], "score": winner["score"],
                       "priceValidFrom": key[1], "basketUsd": cost,
                       "usdPerPoint": cost / winner["score"] if cost is not None else None})
    return points


# One short-context request, the same basket used by the dated price comparison.
CAPABILITY_USAGE = {"input": 100_000, "output": 20_000, "cacheRead": 0, "cacheWrite": 0,
                    "promptTokens": 100_000}


def create_price_history_payload() -> dict:
    """Project every price period without inventing dates or dropping provenance."""
    listings = [listing for listing in load(PRICE_CATALOG) if is_public_model(listing["modelId"])]
    verified_dates = [price["verifiedOn"] for listing in listings
                      for price in listing.get("history", []) if price.get("verifiedOn")]
    policy = load(ROUTING_POLICY)
    profiles = {profile["canonicalId"]: profile for profile in policy["models"]}
    models = []
    for listing in listings:
        history = sorted(listing.get("history", []), key=lambda price: price["validFrom"])
        if not history and not (listing.get("availability") == "restricted" and listing.get("releasePost")):
            raise ValueError(f"Price history missing for {listing['modelId']}")
        for price in history:
            if not price.get("sourceUrls") or not price.get("verifiedOn") or not price.get("validFromBasis"):
                raise ValueError(f"Price provenance missing for {listing['modelId']}")
        profile = profiles.get(listing["modelId"], {})
        models.append({
            "modelId": listing["modelId"], "displayName": listing.get("displayName", listing["modelId"]),
            "vendor": listing.get("vendor"), "releaseDate": listing.get("releaseDate"),
            "releaseDateSource": listing.get("releaseDateSource"), "note": listing.get("note"),
            "lifecycleStatus": listing.get("lifecycleStatus"),
            "selectionStatus": profile.get("routingStatus", "unsupported"),
            "testOnly": profile.get("testOnly", False),
            "deprecated": profile.get("routingStatus") == "deprecated", "history": history,
        })
    benchmark = next(row for row in load(BENCHMARK_TYPES)["records"] if row["id"] == PRICE_BENCHMARK)
    return {
        "schemaVersion": 1, "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "asOfUtc": f"{max(verified_dates)}T00:00:00Z", "currency": "USD", "unit": "per-million-tokens",
        "source": PRICE_CATALOG.relative_to(ROOT).as_posix(),
        "scope": "Direct-provider standard text-token rates, including catalogued prompt-size tiers and provider-default cache writes. Alternate cache retention is separately priced; restricted announcement-only models may be unpriced.",
        "coverage": {"catalogModels": len(models), "pricedModels": sum(bool(m["history"]) for m in models),
                     "pricePeriods": sum(len(m["history"]) for m in models)},
        "models": models,
        "capabilityHistory": {
            "benchmarkId": PRICE_BENCHMARK, "benchmark": benchmark["name"], "unit": benchmark["unit"],
            "methodologyUrl": benchmark["methodologyUrl"], "usage": CAPABILITY_USAGE,
            "points": create_capability_history(models, load(BENCHMARK_RESULTS)["records"], max(verified_dates)),
        },
    }


def create_code_review_payload() -> dict:
    """Publish direct review metrics without collapsing different study configurations."""
    types = [entry for entry in load(BENCHMARK_TYPES)["records"]
             if entry["capabilityClass"] == "codeReview"
             and not entry["id"].startswith("cost-frontier-")]
    type_ids = {entry["id"] for entry in types}
    records = [entry for entry in load(BENCHMARK_RESULTS)["records"]
               if entry["benchmarkTypeId"] in type_ids
               and entry["publishedAt"] <= BENCHMARK_AS_OF_UTC[:10]]
    record_ids = {entry["id"] for entry in records}
    studies = load(REVIEW_STUDIES)["studies"]
    referenced = set()
    for study in studies:
        missing = set(study["evidenceIds"]) - record_ids
        if missing:
            raise ValueError(f"Review study {study['id']} references missing measurements: {sorted(missing)}")
        referenced.update(study["evidenceIds"])
    if referenced != record_ids:
        raise ValueError("Every direct review measurement must belong to a documented study")
    records = [public_benchmark_row(entry) for entry in records
               if is_public_model(entry["modelId"]) and not RETIRED_GPT.search(entry["sourceUrl"])]
    record_ids = {entry["id"] for entry in records}
    type_ids = {entry["benchmarkTypeId"] for entry in records}
    studies = [{**study,
                "evidenceIds": [key for key in study["evidenceIds"] if key in record_ids],
                "sourceUrls": [url for url in study["sourceUrls"] if not RETIRED_GPT.search(url)]}
               for study in studies if record_ids.intersection(study["evidenceIds"])]
    operational = load(REVIEW_OPERATIONAL)
    operational["modelSummaries"] = [row for row in operational["modelSummaries"]
                                     if is_public_model(row["canonicalModel"])]
    return {
        "schemaVersion": 1,
        "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "asOfUtc": BENCHMARK_AS_OF_UTC,
        "source": {"benchmarkTypes": BENCHMARK_TYPES.relative_to(ROOT).as_posix(),
                   "benchmarkResults": BENCHMARK_RESULTS.relative_to(ROOT).as_posix(),
                   "studies": REVIEW_STUDIES.relative_to(ROOT).as_posix(),
                   "operationalEvidence": REVIEW_OPERATIONAL.relative_to(ROOT).as_posix()},
        "benchmarkTypes": [entry for entry in types if entry["id"] in type_ids],
        "records": records,
        "studies": studies,
        "models": [{"modelId": entry["modelId"], "displayName": entry.get("displayName", entry["modelId"])}
                   for entry in load(PRICE_CATALOG) if is_public_model(entry["modelId"])],
        "operational": operational,
    }


def canonical(value: dict) -> str:
    # generatedAt changes by design; checking compares the evidence-derived body.
    value = dict(value)
    value.pop("generatedAtUtc", None)
    return json.dumps(value, sort_keys=True, separators=(",", ":"))


def create_language_payload() -> dict:
    document = load(ROOT / "src/TokenEconomy/catalog/language-capabilities.json")
    validate_catalog(document, check_mirrors=True)
    recommendations = load(TASK_CLASS_RECOMMENDATIONS)
    refreshed = refresh_priors(document, recommendations)
    if refreshed.get("languagePriors") != recommendations.get("languagePriors"):
        raise ValueError("Language task priors are stale; rerun the language evidence importer")
    return project_language_payload(document, recommendations)


def project_language_payload(document: dict, recommendations: dict) -> dict:
    """Pure projection, also exercised with measured test fixtures without publishing them."""
    document = {**document, "records": [row for row in document["records"] if is_public_model(row["modelId"])]}
    selected = latest_records(document)
    return {
        **document,
        "source": "src/TokenEconomy/catalog/language-capabilities.json",
        "selectedRecordIds": [r["id"] for r in selected],
        "languagePriors": [{**prior, "candidates": [row for row in prior["candidates"] if is_public_model(row["modelId"])]}
                           for prior in recommendations.get("languagePriors", [])],
        "costQuality": [{
            "recordId": r["id"], "modelId": r["modelId"], "language": r["language"],
            "thinkingLevel": r["thinkingLevel"], "status": r["status"],
            "overall": r["overall"], "costPerSampleUsd": r["costPerSampleUsd"],
            "costPerQualityPointUsd": r["costPerSampleUsd"] / r["overall"]
            if r["overall"] is not None and r["overall"] > 0 and r["costPerSampleUsd"] is not None else None,
        } for r in selected],
    }


def succeeded_on_board(row: dict, board_rows: list[dict], successors: dict[str, str]) -> bool:
    """A successor replaces a priced predecessor row only where it is at least as good.

    The comparison uses each model's best row on the board, so a predecessor that
    still leads at its strongest setting stays selectable. Score-only rows carry
    no cost and never move a cost line, so they stay as same-version context.
    Mirrored by withoutSucceeded in website/finder/selection.mjs.
    """
    successor = successors.get(row["modelId"])
    if successor is None or row.get("costSource") == "unavailable":
        return False
    def best(model: str) -> float | None:
        return max((other["score"] for other in board_rows if other["modelId"] == model), default=None)
    successor_best = best(successor)
    return successor_best is not None and successor_best >= best(row["modelId"])


def select_frontier_rows(meta: dict, results: list[dict], current_ids: set[str]) -> dict:
    """Select all eligible observations for each board from the append-only catalogue."""
    by_id = {row["id"]: row for row in results}
    parked = set(meta.get("parkedBenchmarks", {}))
    if parked & set(meta["benchmarks"]):
        raise ValueError("A parked frontier benchmark cannot also be displayed")
    successors = {meta["modelIds"][old]: meta["modelIds"][new]
                  for old, new in meta.get("boardSuccessors", {}).items()}
    if not (set(successors) | set(successors.values())) <= current_ids:
        raise ValueError("Frontier board successors must link Atlas models with a current catalogue listing")
    selected_ids = []
    covered_types = {"cost-frontier-" + short for short in parked}
    selection = {}
    for short, definition in meta["benchmarks"].items():
        type_ids = {"cost-frontier-" + short}
        if source_type := definition.get("sourceTypeId"):
            type_ids.add(source_type)
        covered_types.update(type_ids)
        priced_ids = definition["displayRowIds"]
        score_only_ids = definition["displayScoreOnlyIds"]
        selected_ids.extend(priced_ids + score_only_ids)
        # A dated view of a changing scale (Elo) shows one snapshot. With projectionSince, a value
        # unchanged since an earlier snapshot keeps its first observation: the latest row per
        # model and setting published from projectionSince through projectionSnapshot is shown.
        snapshot = definition.get("projectionSnapshot")
        since = definition.get("projectionSince", snapshot)
        if since is not None and (snapshot is None or since > snapshot):
            raise ValueError(f"Frontier projection window is invalid for {short}")
        eligible = [row for row in results
                    if row["benchmarkTypeId"] in type_ids and row["modelId"] in current_ids
                    and (snapshot is None or since <= row["publishedAt"] <= snapshot)]
        if short == "arena":
            dataset = definition.get("dataset")
            if dataset != "text":
                raise ValueError("The arena board must declare the text dataset")
            for row in eligible:
                row_dataset = row.get("context", {}).get("dataset", dataset)
                if row_dataset != dataset:
                    raise ValueError(f"{row['id']} names dataset {row_dataset!r}, expected {dataset!r} for arena")
        if snapshot is not None:
            latest = {}
            for row in sorted(eligible, key=lambda row: row["publishedAt"]):
                latest[(row["modelId"], row.get("settingLabel") or row["reasoningEffort"])] = row
            eligible = list(latest.values())
        expected = {row["id"] for row in eligible if not succeeded_on_board(row, eligible, successors)}
        chosen = set(priced_ids + score_only_ids)
        if expected != chosen:
            raise ValueError(f"Invalid frontier row selection for {short}: "
                             f"missing {sorted(expected - chosen)[:5]}, unexpected {sorted(chosen - expected)[:5]}")
        priced = [by_id[row_id] for row_id in priced_ids]
        score_only = [by_id[row_id] for row_id in score_only_ids]
        cost_sources = {row["costSource"] for row in priced}
        if (len(cost_sources) != 1 or "unavailable" in cost_sources
                or any(row["costSource"] != "unavailable" for row in score_only)):
            raise ValueError(f"Frontier cost selection disagrees with evidence: {short}")
        selection[short] = (priced, score_only, cost_sources.pop())
    if len(selected_ids) != len(set(selected_ids)):
        raise ValueError("Frontier catalog rows must each be selected at most once")
    unassigned = {row["benchmarkTypeId"] for row in results
                  if row["benchmarkTypeId"].startswith("cost-frontier-") and row["modelId"] in current_ids
                  and row["benchmarkTypeId"] not in covered_types}
    if unassigned:
        raise ValueError(f"Current-model frontier benchmarks must be displayed or parked: {sorted(unassigned)}")
    return selection


def create_cost_frontier_payload() -> dict:
    """Project the interactive explorer from dated catalog prices and evidence."""
    meta = load(FRONTIER_METADATA)
    prices = load_price_index()
    results = load(BENCHMARK_RESULTS)["records"]
    as_of = parse_utc(meta["asOf"] + "T00:00:00Z")
    model_ids = meta["modelIds"]
    if not all(map(is_public_model, model_ids.values())):
        raise ValueError("GPT-5 models are excluded from the Atlas")
    current_ids = {model_id for short, model_id in model_ids.items()
                   if (prices.get(normalize_model_key(model_id)) or meta.get("externalModels", {}).get(short) or {})
                   .get("lifecycleStatus") == "current"}
    selection = select_frontier_rows(meta, results, current_ids)
    short_by_model = {model_id: short for short, model_id in model_ids.items()}
    if len(short_by_model) != len(model_ids):
        raise ValueError("Frontier model IDs must be unique")
    models = {}
    restricted = {}
    current = set()
    for short, model_id in model_ids.items():
        listing = prices.get(normalize_model_key(model_id))
        external = meta.get("externalModels", {}).get(short)
        if listing is None and external is None:
            raise ValueError(f"Missing frontier model: {model_id}")
        source = listing or external
        lifecycle = source.get("lifecycleStatus")
        if lifecycle not in ("current", "superseded"):
            raise ValueError(f"Missing frontier lifecycle status: {model_id}")
        if lifecycle != "current":
            continue
        current.add(short)
        price = resolve_price(prices, model_id, as_of)
        vendor = source.get("vendor")
        if vendor not in meta["vendors"] and vendor not in FRONTIER_EXTERNAL_VENDORS:
            raise ValueError(f"Unknown frontier vendor: {vendor}")
        vendor_group = vendor if vendor in meta["vendors"] else "other"
        models[short] = [source["displayName"], vendor_group]
        if price["status"] == "Resolved":
            models[short].extend([price["inputPerMTok"], price["outputPerMTok"]])
        elif short in meta.get("externalPriceClaims", {}):
            claim = meta["externalPriceClaims"][short]
            models[short].extend([claim["inputPerMTok"], claim["outputPerMTok"]])
        if source.get("availability") == "restricted":
            restricted[short] = source.get("availabilityNote", "Not generally available")
    benches = {}
    used_models = set()
    for short, definition in meta["benchmarks"].items():
        priced_rows, score_only_rows, cost_source = selection[short]
        projected = {key: value for key, value in definition.items()
                     if key not in ("displayRowIds", "displayScoreOnlyIds", "minimumPricedModels",
                                    "sourceTypeId", "projectionSnapshot", "projectionSince")}
        projected["rows"] = []
        projected["evidence"] = []
        projected["noCost"] = []
        projected["scoreOnlyEvidence"] = []
        projected["cost"] = cost_source
        for row in priced_rows + score_only_rows:
            model = short_by_model.get(row["modelId"])
            if model not in current:
                raise ValueError(f"Superseded or unknown frontier model: {row['id']}")
            used_models.add(model)
            public_row = public_benchmark_row(row)
            fact = {key: public_row[key] for key in
                ("id", "sourceUrl", "publishedAt", "retrievedAt", "evidenceExcerpt", "confidence", "costSource")}
            if "evidenceClass" in row:
                fact["evidenceClass"] = row["evidenceClass"]
            fact["stale"] = (as_of.date() - datetime.fromisoformat(row["publishedAt"][:10]).date()).days > 90
            if row.get("costSource") == "unavailable":
                projected["noCost"].append([row["scoreOnlyLabel"], row["score"]])
                projected["scoreOnlyEvidence"].append({**fact, "modelId": row["modelId"],
                                                      "setting": row.get("settingLabel") or row["reasoningEffort"]})
                continue
            cost = row.get("secondaryMetrics", {}).get("costPerTaskUsd")
            entry = [model, row["settingLabel"], row["score"]]
            if cost is not None:
                entry.append(cost)
            projected["rows"].append(entry)
            projected["evidence"].append(fact)
        projected["stale"] = (as_of.date() - datetime.fromisoformat(definition["date"]).date()).days > 90
        benches[short] = projected
    # Predecessors can still supply points on older boards. The missing-model
    # list represents their successors.
    lineup = current - set(meta.get("boardSuccessors", {}))
    gaps = set(meta.get("currentModelGaps", []))
    if not gaps <= lineup or lineup - used_models - gaps:
        raise ValueError(f"Current frontier models lack chart or gap coverage: {sorted(lineup - used_models - gaps)}")
    for short, bench in benches.items():
        priced = {row[0] for row in bench["rows"]}
        minimum = meta["benchmarks"][short].get("minimumPricedModels", 2)
        if minimum not in (1, 2) or len(priced) < minimum:
            raise ValueError(f"Frontier benchmark has fewer than {minimum} priced current models: {bench['short']}")
        if minimum == 1 and not bench["noCost"]:
            raise ValueError(f"Single-priced-model chart needs score-only context: {bench['short']}")
    releases = []
    def release_post(short: str) -> dict | None:
        listing = prices.get(normalize_model_key(model_ids[short]))
        return (listing or meta.get("externalModels", {}).get(short) or {}).get("releasePost")

    for short in meta["releaseOrder"]:
        if short not in current:
            raise ValueError(f"Superseded frontier release: {short}")
        post = release_post(short)
        if post is None:
            raise ValueError(f"Missing frontier release post: {short}")
        same_post = [key for key in model_ids if key in current
                     if (release_post(key) or {}).get("url") == post["url"]]
        releases.append({"ms": same_post, "l": models[short][1], "d": post["date"],
                         "approx": post["approximate"], "t": post["title"],
                         "u": post["url"], "c": None if RETIRED_GPT.search(post["claim"]) else post["claim"]})
    return {**{key: value for key, value in meta.items() if key not in
               ("modelIds", "benchmarks", "releaseOrder", "externalModels", "externalPriceClaims",
                "parkedBenchmarks", "boardSuccessors")},
            "models": models, "modelIds": {key: model_ids[key] for key in models},
            "benchmarks": benches, "restricted": restricted,
            "releases": releases,
            "current": sorted(lineup),
            # Views outside the Atlas boards apply the same rule: a predecessor's priced rows leave
            # a board only when its successor has a row there with an equal or higher best score.
            "boardSuccessors": dict(meta.get("boardSuccessors", {})),
            "schemaVersion": 1}


def create_homepage_benchmark_payload(frontier: dict, prices: dict) -> dict:
    """Keep row order and source links from the Atlas while omitting its editorial data.

    A model is restricted when the Atlas marks it or the price catalogue lists it as
    restricted.
    """
    catalogue_restricted = {model["modelId"] for model in prices["models"]
                            if model.get("selectionStatus") == "restricted"}
    boards = {}
    models = {}
    for board_id in ("tb41", "arc2", "xpro"):
        board = frontier["benchmarks"][board_id]
        if board["cost"] != "measured":
            raise ValueError(f"Homepage benchmark {board_id} needs measured costs")
        source_indexes = {}
        evidence = []
        for row, fact in zip(board["rows"], board["evidence"], strict=True):
            model_id = row[0]
            models[model_id] = frontier["models"][model_id][:2]
            url = fact["sourceUrl"]
            evidence.append(source_indexes.setdefault(url, len(source_indexes)))
        fields = ("name", "short", "unit", "yLabel", "date", "url", "cost", "elo", "rows")
        boards[board_id] = {key: board[key] for key in fields if key in board}
        boards[board_id].update(sources=list(source_indexes), evidence=evidence)
    return {
        "benchmarks": boards,
        "models": models,
        "restricted": {model_id: True for model_id in models if frontier["restricted"].get(model_id)
                       or frontier["modelIds"][model_id] in catalogue_restricted},
        "vendors": frontier["vendors"],
    }


def create_homepage_updates_payload(prices: dict, policy: dict, dial: dict) -> dict:
    """Project the public price, policy and dial files onto the fields the homepage reads.

    The shapes match the public files, so ``website/site/core.js`` evaluates the
    same price-change rule and dial pick as before over a smaller download.
    """
    models = []
    for model in prices["models"]:
        # A single period cannot produce a price change on the homepage.
        if len(model["history"]) < 2:
            continue
        history = [{"validFrom": period["validFrom"],
                    **{key: period[key] for key in HOMEPAGE_RATE_FIELDS if key in period}}
                   for period in model["history"]]
        models.append({"modelId": model["modelId"], "displayName": model["displayName"], "history": history})
    fleet = next((c for c in dial["classes"] if c["id"] == HOMEPAGE_FLEET_CLASS), None)
    if fleet is None or HOMEPAGE_FLEET_LADDER not in fleet["ladders"]:
        raise ValueError(f"Effort dial lacks the homepage ladder {HOMEPAGE_FLEET_CLASS}/{HOMEPAGE_FLEET_LADDER}")
    ladder = fleet["ladders"][HOMEPAGE_FLEET_LADDER]
    rungs = [{"id": rung["id"], "model": rung["model"], "effort": rung["effort"],
              "cost": {key: rung["cost"][key] for key in ("unit", "low", "high")}}
             for rung in ladder["rungs"]]
    for rung in rungs:
        if rung["model"] not in dial["models"]:
            raise ValueError(f"Effort dial rung {rung['id']} names unknown model {rung['model']}")
    return {
        "schemaVersion": 1,
        "priceHistory": {"asOfUtc": prices["asOfUtc"], "models": models},
        "routingPolicy": {"evidenceAsOfDate": policy["evidenceAsOfDate"]},
        "effortDial": {
            "positions": {"default": dial["positions"]["default"]},
            "models": {rung["model"]: {"name": dial["models"][rung["model"]]["name"]} for rung in rungs},
            "classes": [{"id": HOMEPAGE_FLEET_CLASS, "ladders": {HOMEPAGE_FLEET_LADDER: {
                "picks": ladder["picks"], "rungs": rungs}}}],
        },
    }


SITE = ROOT / "website"
FINDER_POLICY = PRICE_CATALOG.with_name("finder-policy.json")
ROUTING_BENCHMARKS = PRICE_CATALOG.with_name("routing-benchmarks.json")
SITE_DATA = SITE / "site/data.js"


def create_site_payload(
    frontier: dict, prices: dict, matrix: dict, recommendations: dict, context: dict, dial: dict
) -> dict:
    """Project the catalogue into the compact rows read by the static views."""
    finder = load(FINDER_POLICY)

    def text(s: str) -> str:
        return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s or ""))).strip()

    def url(s: str) -> str:
        return (re.findall(r"https?://[^\s;,)]+", s or "") or [""])[0].rstrip(".")

    # Total cost and number of trials per setting on Terminal-Bench 4.1, for "How it works"
    runs = {}
    for r in matrix["rows"]:
        for e in r["evidence"]["external"]:
            c = e.get("context") or {}
            if e["benchmarkId"].startswith("terminal-bench-v4.1") and c.get("totalCostUsd"):
                runs[(r["modelId"], e["effort"])] = [
                    c["trialCount"],
                    c["totalCostUsd"],
                    e["sourceUrl"],
                    e["publishedAt"],
                ]
    ids = frontier["modelIds"]
    category = {b: c["id"] for c in frontier["categories"] for b in c["benches"]}
    boards = {}
    for board_id, board in frontier["benchmarks"].items():
        rule = finder["boards"].get(board_id, {})
        rows = board["rows"]
        boards[board_id] = dict(
            name=board["name"],
            short=board.get("short") or board["name"],
            cat=category.get(board_id),
            unit=board["unit"],
            per=board["per"],
            date=board["date"],
            url=board["url"],
            what=text(board["what"]),
            cost=rule.get("cost", "publishedTask"),
            pages=rule.get("pagesPerAttempt"),
            rows=rows,
        )
        if board_id == "tb41":
            boards[board_id]["runs"] = {f"{k}:{e}": runs[(ids[k], e)] for k, e, *_ in rows if (ids[k], e) in runs}
    prices_by_id = {m["modelId"]: m for m in prices["models"]}
    rel = {m: r["d"] for r in frontier["releases"] for m in r["ms"]}

    def history(m: dict) -> list:
        return [
            [
                p["validFrom"][:10],
                p["inputPerMTok"],
                p["outputPerMTok"],
                p.get("cacheReadPerMTok"),
                p.get("cacheWritePerMTok"),
                (p.get("sourceUrls") or [url(p.get("source"))])[0],
                p.get("verifiedOn"),
            ]
            for p in m.get("history", [])
        ]

    scored = {r[0] for b in boards.values() for r in b["rows"]}
    models = {}
    for k, v in frontier["models"].items():
        name, vendor, i, o = (list(v) + [None, None])[:4]
        m = prices_by_id.get(ids[k], {})
        models[k] = dict(
            id=ids[k],
            name=name,
            vendor=vendor,
            inp=i,
            out=o,
            restricted=k in frontier["restricted"] or m.get("selectionStatus") == "restricted",
            why=frontier["restricted"].get(k),
            test=bool(m.get("testOnly")),
            scored=k in scored,
            rel=m.get("releaseDate") or rel.get(k),
            life=m.get("lifecycleStatus"),
            hist=history(m),
        )
    for i, m in prices_by_id.items():
        if i in ids.values():
            continue
        h = history(m)
        models[i] = dict(
            id=i,
            name=m["displayName"],
            vendor=m["vendor"] if m["vendor"] in frontier["vendors"] else "other",
            inp=h[-1][1] if h else None,
            out=h[-1][2] if h else None,
            restricted=m.get("selectionStatus") == "restricted",
            why=None,
            test=bool(m.get("testOnly")),
            scored=False,
            rel=m.get("releaseDate"),
            life=m.get("lifecycleStatus") or m.get("selectionStatus"),
            hist=h,
        )

    # Keep the raw settings and evidence IDs for finder/selection.mjs. Its
    # successor and tie rules depend on unrounded scores and row identity.
    for key, board in frontier["benchmarks"].items():
        if key not in finder["boards"]:
            continue
        for field in ("evidence", "scoreOnlyEvidence"):
            boards[key][field] = [
                {k: row[k] for k in ("id", "sourceUrl", "modelId", "setting") if k in row}
                for row in board[field]
            ]
        boards[key]["noCost"] = board["noCost"]
    creative = []
    for entry in dial["creativeBoards"]:
        key = entry["bench"]
        if key not in finder["boards"]:
            continue
        creative.append(dict(bench=key, rows=entry["rows"]))
        meta = dial["benchmarks"][key]
        boards[key] = dict(
            name=meta["name"],
            short=meta["name"],
            cat="creative",
            unit=finder["boards"][key]["unit"],
            per="task",
            date=meta["date"],
            url=meta["methodology"],
            what=text(entry["judged"]),
            cost=finder["boards"][key]["cost"],
        )
    creative_rows = {
        i: {k: dial["rows"][i][k] for k in ("model", "effort", "score")}
        for entry in creative
        for i in entry["rows"]
    }
    for task in finder["tasks"]:
        if task["board"] not in boards or task["board"] not in finder["boards"]:
            raise ValueError(f"Missing finder board for {task['id']}")
    atlas = {k: frontier[k] for k in ("modelIds", "boardSuccessors", "current", "restricted")}

    missions = [
        {
            **{k: m[k] for k in ("t", "bench", "budget", "opts", "choices", "check") if k in m},
            "brief": text(m["brief"]),
            "lesson": text(m["lesson"]),
        }
        for m in frontier["missions"]
    ]
    insights = [
        dict(t=i["t"], hint=text(i["hint"]), b=i["b"], m=i["on"].get("m"), e=i["on"].get("e"), x=text(i["x"]))
        for i in frontier["insights"]
    ]
    releases = [dict(d=r["d"], m=r["ms"], c=text(r["c"]), u=r["u"]) for r in frontier["releases"]]
    routes = [
        dict(
            label=t["label"],
            family=t["family"],
            what=t["definition"],
            model=t["recommended"]["model"],
            level=t["recommended"]["thinkingLevel"],
            never=t["neverDowngradeWhen"],
            why=t["rationale"],
        )
        for t in recommendations["recommendations"]
    ]
    session = dict(
        presets=[{k: p[k] for k in ("id", "title", "question", "parameters")} for p in context["presets"]],
        policies={k: [v["ttlMinutes"], v["minimumCacheTokens"]] for k, v in context["cachePolicies"].items()},
    )
    return dict(
        asOf=frontier["asOf"],
        pricesAsOf=prices["asOfUtc"][:10],
        vendors={k: [v[0]] for k, v in frontier["vendors"].items()},
        categories=[[c["id"], c["name"]] for c in frontier["categories"]] + [["creative", "Creative"]],
        models=models,
        boards=boards,
        tasks=finder["tasks"],
        difficulties=finder["difficulties"],
        rules=finder["boards"],
        atlas=atlas,
        creative=dict(creativeBoards=creative, rows=creative_rows),
        legacySourceClasses=finder["legacySourceClasses"],
        missions=missions,
        insights=insights,
        releases=releases,
        routes=routes,
        session=session,
    )


def routing_benchmarks(site: dict) -> dict:
    """Embed the same unrounded settings as the finder, before date and successor filters."""
    atlas = site["atlas"]
    models = {key: {field: model[field] for field in ("id", "vendor", "out", "rel", "restricted", "test")}
              for key, model in site["models"].items() if key in atlas["modelIds"]}
    keys = {model["id"]: key for key, model in models.items()}
    creative = {entry["bench"]: entry["rows"] for entry in site["creative"]["creativeBoards"]}
    boards = {}
    for key in site["rules"]:
        board = site["boards"][key]
        rows = []

        def add(model, effort, score, price, evidence_id, score_only=False):
            if model in models:
                rows.append(dict(model=model, effort=effort, score=score, price=price,
                                 id=evidence_id, scoreOnly=score_only))

        for row, fact in zip(board.get("rows", []), board.get("evidence", []), strict=True):
            model, effort, score, *price = row
            add(model, effort, score, price[0] if price else None, fact["id"])
        for (_, score), fact in zip(board.get("noCost", []), board.get("scoreOnlyEvidence", []), strict=True):
            add(keys.get(fact["modelId"]), fact["setting"], score, None, fact["id"], True)
        for row_id in creative.get(key, []):
            row = site["creative"]["rows"][row_id]
            add(keys.get(row["model"]), row["effort"], row["score"], None, row_id)
        boards[key] = dict(date=board["date"], rows=rows)
    return dict(pricesAsOf=site["pricesAsOf"], models=models, successors=atlas["boardSuccessors"], boards=boards)


def homepage_assets(payload: dict) -> list[tuple[Path, bytes]]:
    data = (
        "// Generated from website/data\nwindow.TE = "
        + json.dumps(payload, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
        + ";\n"
    ).encode()
    index = SITE / "index.html"
    page = index.read_text(encoding="utf-8")

    linked = set()

    def version(match: re.Match) -> str:
        path = SITE / match[1]
        linked.add(path)
        content = data if path == SITE_DATA else path.read_bytes()
        return match[1] + "?v=" + content_version(content)

    hashed = re.sub(r'(?<=")(site/[a-z0-9-]+\.(?:js|css))(?:\?[^"]*)?(?=")', version, page)
    required = {p for p in SITE_DATA.parent.iterdir() if p.suffix in (".js", ".css")} | {SITE_DATA}
    if required - linked:
        raise ValueError(f"Missing asset links in index.html: {sorted(p.name for p in required - linked)}")
    return [(SITE_DATA, data), (index, hashed.encode())]


def publish_asset(path: Path, content: bytes, check: bool) -> None:
    if path.exists() and path.read_bytes() == content:
        return
    if check:
        raise SystemExit(f"{path.relative_to(ROOT)} is stale; run scripts/generate-website-data.py")
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as temp:
        staged = Path(temp.name)
    try:
        staged.write_bytes(content)
        staged.chmod(path.stat().st_mode if path.exists() else 0o644)
        staged.replace(path)
    finally:
        staged.unlink(missing_ok=True)


def publish_module_versions(site: Path, check: bool) -> None:
    """Version every local module import; with ``check``, reject a missing or stale hash instead."""
    if check and (missing := unversioned_imports(site)):
        raise SystemExit("Module imports without a content hash; run scripts/generate-website-data.py:\n"
                         + "\n".join(missing))
    for path, content in versioned_files(site):
        publish_asset(path, content, check)


def validate_site_navigation() -> None:
    """Keep the copied static-site header in sync with its canonical include."""
    expected = NAVIGATION_INCLUDE.read_text(encoding="utf-8").strip()
    if not expected.startswith(NAVIGATION_START) or not expected.endswith(NAVIGATION_END):
        raise ValueError("The canonical site navigation is missing its drift-check markers")
    failures = []
    for page in sorted(SITE.rglob("*.html")):
        # The homepage has its own responsive header and hash router.
        if "_includes" in page.parts or page == SITE / "index.html":
            continue
        content = page.read_text(encoding="utf-8")
        if '<script src="../redirect.js"></script>' in content and '<meta http-equiv="refresh"' in content:
            continue
        start = content.find(NAVIGATION_START)
        end = content.find(NAVIGATION_END)
        actual = "" if start < 0 or end < 0 else content[start:end + len(NAVIGATION_END)].strip()
        if actual != expected:
            failures.append(page.relative_to(ROOT).as_posix())
    if failures:
        joined = ", ".join(failures)
        raise SystemExit(
            f"Website navigation drifted in {joined}; copy website/_includes/site-navigation.html exactly")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="fail when committed site data is stale")
    args = parser.parse_args()
    validate_site_navigation()
    payload = create_payload()
    usage_payload = create_usage_payload()
    matrix_payload = create_matrix_payload()
    benchmark_matrix_payload = create_benchmark_matrix_payload()
    frontier_payload = create_cost_frontier_payload()
    recommendation_payload = create_recommendation_payload()
    context_payload = load(ROOT / "src/TokenEconomy/catalog/context-cost-evidence.json")
    evidence_ids = {e["id"] for e in context_payload["evidence"]}
    if len(evidence_ids) != len(context_payload["evidence"]):
        raise ValueError("Context-cost evidence IDs must be unique")
    for entry in context_payload["evidence"]:
        for field in ("sourceUrl", "retrievedOn", "excerpt", "conditions", "confidence", "kind"):
            if not entry.get(field):
                raise ValueError(f"Missing context-cost provenance: {entry['id']} / {field}")
    for preset in context_payload["presets"]:
        if not set(preset["evidenceIds"]) <= evidence_ids:
            raise ValueError(f"Unresolved scenario evidence: {preset['id']}")
    for policy in context_payload["cachePolicies"].values():
        if policy["evidenceId"] not in evidence_ids:
            raise ValueError("Unresolved cache-policy evidence")
    public_policy = load(ROUTING_POLICY)
    public_policy["models"] = [model for model in public_policy["models"] if is_public_model(model["canonicalId"])]
    context_payload["models"] = [
        {"modelId": m["canonicalId"], "reasoningLevels": m["supportedThinkingLevels"],
         "routingStatus": m["routingStatus"], "note": m.get("note", "")}
        for m in public_policy["models"] if m["canonicalId"] in context_payload["cachePolicies"]
    ]
    prices = create_price_history_payload()
    artifacts = (
        (ROOT / "website/data/routing-policy.json", public_policy),
        (ROOT / "website/data/language-capabilities.json", create_language_payload()),
        (ROOT / "website/data/context-cost.json", context_payload),
        (PRICING_OUTPUT, prices),
        (REVIEW_OUTPUT, create_code_review_payload()),
        (OUTPUT, payload),
        (USAGE_OUTPUT, usage_payload),
        (MATRIX_OUTPUT, matrix_payload),
        (BENCHMARK_MATRIX_OUTPUT, benchmark_matrix_payload),
        (FRONTIER_OUTPUT, frontier_payload),
        (HOMEPAGE_OUTPUT, create_homepage_benchmark_payload(frontier_payload, prices)),
        (HOMEPAGE_UPDATES_OUTPUT, create_homepage_updates_payload(prices, public_policy, load(EFFORT_DIAL_OUTPUT))),
        (RECOMMENDATIONS_OUTPUT, recommendation_payload),
    )
    for path, data in artifacts:
        if "gpt-5" in json.dumps(data).lower():
            raise SystemExit(f"{path.relative_to(ROOT)} contains a retired model reference")
    site_payload = create_site_payload(
        frontier_payload, prices, matrix_payload, recommendation_payload, context_payload, load(EFFORT_DIAL_OUTPUT)
    )
    artifacts += ((ROUTING_BENCHMARKS, routing_benchmarks(site_payload)),)
    if RETIRED_GPT.search(json.dumps(site_payload)):
        raise SystemExit("Homepage data contains a retired model reference")
    verified_day = prices["asOfUtc"][:10]
    for page in sorted(SITE.rglob("*.html")):
        content = page.read_text(encoding="utf-8")
        dated = re.sub(r"<time data-price-verified>[^<]*</time>",
                       f"<time data-price-verified>{verified_day}</time>", content)
        if dated != content:
            publish_asset(page, dated.encode(), args.check)
    # The homepage hashes cover its modules after their own imports are versioned.
    publish_module_versions(SITE, args.check)
    assets = [(SITE / "finder/policy.json", FINDER_POLICY.read_bytes()), *homepage_assets(site_payload)]
    if args.check:
        for path, content in assets:
            publish_asset(path, content, True)
        for path, expected in artifacts:
            name = path.relative_to(ROOT).as_posix()
            if not path.exists() or canonical(load(path)) != canonical(expected):
                raise SystemExit(f"{name} is stale; run scripts/generate-website-data.py")
        print("Website data, homepage asset versions and module versions are current.")
        return
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    for path, value in artifacts:
        # Keep the generated artifacts byte-stable across Windows and Unix runners.
        compact = path in (HOMEPAGE_OUTPUT, HOMEPAGE_UPDATES_OUTPUT, ROUTING_BENCHMARKS)
        formatting = {"separators": (",", ":")} if compact else {"indent": 2}
        path.write_bytes((json.dumps(value, **formatting) + "\n").encode("utf-8"))
    for path, content in assets:
        publish_asset(path, content, False)
    print(f"Wrote {OUTPUT.relative_to(ROOT).as_posix()} with {len(payload['studies'])} study/studies.")
    print(
        f"Wrote {USAGE_OUTPUT.relative_to(ROOT).as_posix()} with "
        f"{len(usage_payload['byModel']['models'])} models, "
        f"{len(usage_payload['byCard']['taskTypes'])} card task classes, and "
        f"{len(usage_payload['session']['turns'])} session turns.")
    print(
        f"Wrote {MATRIX_OUTPUT.relative_to(ROOT).as_posix()} with "
        f"{len(matrix_payload['rows'])} model-efficiency rows as of "
        f"{matrix_payload['asOfUtc']}.")
    print(
        f"Wrote {BENCHMARK_MATRIX_OUTPUT.relative_to(ROOT).as_posix()} with "
        f"{len(benchmark_matrix_payload['benchmarkTypes'])} benchmark types as of "
        f"{benchmark_matrix_payload['asOfUtc']}.")
    print(
        f"Wrote {RECOMMENDATIONS_OUTPUT.relative_to(ROOT).as_posix()} with "
        f"{len(recommendation_payload['recommendations'])} task classes.")


if __name__ == "__main__":
    main()
