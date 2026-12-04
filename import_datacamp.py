#!/usr/bin/env python3
"""Import factual metadata from DataCamp's public catalogue, preserving course IDs.

Use --source with a complete public search response and --checked-on YYYY-MM-DD
to refresh the sanitized snapshot. Without arguments, rebuild from that snapshot.
No descriptions, user records, credentials, or downloaded scripts are retained.
"""
import argparse
import json
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
SNAPSHOT = ROOT / "data" / "datacamp-catalog.json"
TOPICS = {
    "Programming": ("programming", "Software development"),
    "Artificial Intelligence": ("ai", "Artificial intelligence"),
    "Data Manipulation": ("manipulation", "Data manipulation"),
    "Data Literacy": ("literacy", "Data literacy"),
    "Machine Learning": ("ml", "Machine learning"),
    "Cloud": ("cloud", "Cloud computing"),
    "Data Visualization": ("visualization", "Data visualization"),
    "Data Warehouse": ("warehouse", "Data warehousing"),
    "Data Engineering": ("de", "Data engineering and SQL"),
    "Reporting": ("reporting", "Reporting and BI"),
    "Probability & Statistics": ("statistics", "Probability and statistics"),
    "Data Preparation": ("preparation", "Data preparation"),
    "Exploratory Data Analysis": ("eda", "Exploratory data analysis"),
    "Applied Finance": ("finance", "Applied finance"),
    "Data Management": ("management", "Data management"),
    "Other": ("other", "Other data skills"),
    "Leadership": ("leadership", "Leadership"),
    "Importing & Cleaning Data": ("cleaning", "Importing and cleaning data"),
}


def english(value):
    return value.get("en-US", "") if isinstance(value, dict) else value


def normalize(raw, checked_on):
    date.fromisoformat(checked_on)
    hits = raw["hits"]
    if not hits or len(hits) != raw["nbHits"] or not raw.get("exhaustiveNbHits"):
        raise ValueError("Refusing an empty, partial, or non-exhaustive catalogue response")
    rows = []
    for hit in hits:
        if english(hit["content_type"]) != "course" or "public" not in hit["visible_by"]:
            raise ValueError("Only public course records may be imported")
        levels = [v.lower() for v in hit["skill_level"] if v != "All"]
        if len(levels) != 1:
            raise ValueError("Unexpected skill level; inspect the source")
        url = hit["url"]
        url = url if url.startswith("https://") else "https://" + url
        rows.append({
            "id": str(hit["content_id"]), "name": english(hit["title"]), "url": url,
            "technologies": [english(v) for v in hit["technology_array"]],
            "topics": [english(v) for v in hit["topic_array"]],
            "level": "unspecified" if levels[0] == "undefined" else levels[0],
            "minutes": hit["duration_minutes"],
            "ai_tutor_minutes": hit.get("duration_minutes_ai_native_enabled") if hit.get("has_variant_ai_native") else None,
            "paid": hit["paid"],
        })
    return {
        "checked_on": checked_on,
        "source": "https://www.datacamp.com/courses-all",
        "learn_catalog": "https://app.datacamp.com/learn/courses",
        "method": "Complete public course search index used by DataCamp (production_global_search_v2); English metadata only.",
        "expected_count": raw["nbHits"],
        "courses": sorted(rows, key=lambda c: int(c["id"])),
    }


def validate(snapshot):
    date.fromisoformat(snapshot["checked_on"])
    rows = snapshot["courses"]
    if not rows or len(rows) != snapshot["expected_count"]:
        raise ValueError("Catalogue count does not match source total")
    for key in ("id", "url", "name"):
        if len({r[key].casefold() for r in rows}) != len(rows):
            raise ValueError(f"Duplicate catalogue {key}")
    for r in rows:
        url = urlparse(r["url"])
        if url.scheme != "https" or url.netloc != "app.datacamp.com" or not url.path.startswith("/learn/courses/"):
            raise ValueError(f"Unexpected course URL: {r['url']}")
        if not r["name"] or not r["id"].isdigit() or not r["technologies"] or not r["topics"]:
            raise ValueError("Incomplete course metadata")
        if r["level"] not in ("beginner", "intermediate", "advanced", "unspecified"):
            raise ValueError("Unknown course level")
        if not isinstance(r["paid"], bool) or not isinstance(r["minutes"], (int, float)) or r["minutes"] <= 0:
            raise ValueError("Invalid access flag or duration")
        if any(t not in TOPICS for t in r["topics"]):
            raise ValueError("New topic needs a mapping")


def duration(minutes):
    hours, mins = divmod(int(minutes), 60)
    return " ".join(v for v in (f"{hours} hr" if hours else "", f"{mins} min" if mins else "") if v)


def merge(data, snapshot):
    validate(snapshot)
    old = {c["datacamp_id"]: c for c in data["courses"] if c.get("catalog") == "datacamp"}
    missing = old.keys() - {r["id"] for r in snapshot["courses"]}
    if missing:
        raise ValueError(f"Review removed source IDs before updating: {sorted(missing)}")
    names = {c["name"].casefold(): c for c in data["courses"] if c["platform"] == "dc"}
    for r in snapshot["courses"]:
        c = old.get(r["id"]) or names.get(r["name"].casefold())
        if c is None:
            technology = ", ".join(r["technologies"])
            c = {
                "id": "dc-" + r["id"], "platform": "dc", "topic": TOPICS[r["topics"][0]][0],
                "core": False, "tracks": [],
                "why": f"Study {', '.join(r['topics']).lower()} with {technology}. See the syllabus and exercises on DataCamp.",
            }
            data["courses"].append(c)
        c.update({
            "name": r["name"], "url": r["url"], "level": r["level"],
            "cost": "sub" if r["paid"] else "free", "hours": duration(r["minutes"]),
            "cert": True, "certificate_type": "Statement of accomplishment",
            "resource_type": "Course", "catalog": "datacamp", "datacamp_id": r["id"],
            "technologies": r["technologies"], "provider_topics": r["topics"],
        })
        if r["ai_tutor_minutes"] and r["ai_tutor_minutes"] != r["minutes"]:
            c["hours"] += " (AI Tutor: " + duration(r["ai_tutor_minutes"]) + ")"
    used = {c["topic"] for c in data["courses"]}
    data["topics"].update({key: label for key, label in TOPICS.values() if key in used})
    for c in data["courses"]:
        if c["platform"] == "dc" and c.get("catalog") != "datacamp":
            c.setdefault("resource_type", "Project idea" if c["id"] == "p7c" else "Course bundle" if c["id"] == "p5f" else "Track")
    data.setdefault("catalogs", {})["datacamp"] = {
        "name": "DataCamp", "count": snapshot["expected_count"], "checked_on": snapshot["checked_on"],
        "source": snapshot["source"], "pricing": "https://www.datacamp.com/pricing",
        "certificate_source": "https://support.datacamp.com/en-us/articles/17753682-can-i-earn-cpd-credits-on-datacamp",
        "access_note": "Subscription courses may offer a free first chapter. AI Tutor access can require credits. Courses marked free are listed as free in DataCamp's catalogue; external tools or services may cost extra.",
        "certificate_note": "Complete the course to earn a statement of accomplishment. This is a course completion award, separate from DataCamp's professional certification exams. Check your plan's certificate access.",
    }
    # Replaying an older provider snapshot must not roll back later catalogue work.
    data["updated"] = max(data.get("updated", ""), snapshot["checked_on"])
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path)
    parser.add_argument("--checked-on")
    args = parser.parse_args()
    if args.source and not args.checked_on:
        parser.error("--checked-on is required with --source")
    snapshot = normalize(json.loads(args.source.read_text(encoding="utf-8")), args.checked_on) if args.source else json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    data = json.loads((ROOT / "courses.json").read_text(encoding="utf-8"))
    merge(data, snapshot)
    SNAPSHOT.parent.mkdir(exist_ok=True)
    SNAPSHOT.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (ROOT / "courses.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Imported {snapshot['expected_count']} DataCamp courses; {len(data['courses'])} total resources.")


if __name__ == "__main__":
    main()
