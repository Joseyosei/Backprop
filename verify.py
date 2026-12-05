#!/usr/bin/env python3
"""Integrity check for the Backprop data files. Exits non-zero on any problem."""
import json, re, sys, pathlib
from datetime import date

root = pathlib.Path(__file__).parent
sys.path.insert(0, str(root))
from import_datacamp import validate as validate_catalog, merge as merge_catalog
problems = []

d = json.loads((root / "courses.json").read_text(encoding="utf-8"))
u = json.loads((root / "universities.json").read_text(encoding="utf-8"))

FREE = ("free", "audit", "beta", "freecert")
ids = set()

for c in d["courses"]:
    tag = c.get("id", "?")
    if tag in ids:
        problems.append(f"{tag}: duplicate id")
    ids.add(tag)
    for field in ("name", "platform", "topic", "cost", "hours", "url", "why", "level"):
        if not c.get(field) and c.get(field) is not False:
            problems.append(f"{tag}: missing {field}")
    if c["platform"] not in d["platforms"]:
        problems.append(f"{tag}: unknown platform {c['platform']}")
    if c["topic"] not in d["topics"]:
        problems.append(f"{tag}: unknown topic {c['topic']}")
    if c["cost"] not in d["costs"]:
        problems.append(f"{tag}: unknown cost {c['cost']}")
    if not re.match(r"^https://", c["url"]):
        problems.append(f"{tag}: url is not https: {c['url']}")
    if c["level"] not in ("beginner", "intermediate", "advanced", "unspecified"):
        problems.append(f"{tag}: bad level {c['level']}")
    if not isinstance(c.get("tracks"), list) or (not c["tracks"] and c.get("catalog") != "datacamp"):
        problems.append(f"{tag}: missing tracks")
    if len(c["why"]) < 40:
        problems.append(f"{tag}: why is too short to be useful")
    for track in c['tracks']:
        if track not in d['tracks']:
            problems.append(f"{tag}: unknown track {track}")
    if 'fde' in c['tracks'] or c.get('verified_on') or any(d['tracks'].get(t, {}).get('featured') for t in c['tracks']):
        for field in ('verified_on', 'sources', 'prerequisites', 'cost_note', 'certificate_note', 'resource_type'):
            if not c.get(field):
                problems.append(f"{tag}: missing source detail {field}")
        try:
            date.fromisoformat(c.get('verified_on', ''))
        except ValueError:
            problems.append(f"{tag}: invalid verification date")
        if c['url'] not in c.get('sources', []):
            problems.append(f"{tag}: course page is missing from sources")
        for source in c.get('sources', []):
            if not source.startswith('https://'):
                problems.append(f"{tag}: non-HTTPS source")

try:
    snapshot = json.loads((root / "data" / "datacamp-catalog.json").read_text(encoding="utf-8"))
    validate_catalog(snapshot)
    catalog_courses = [c for c in d["courses"] if c.get("catalog") == "datacamp"]
    if len(catalog_courses) != snapshot["expected_count"]:
        problems.append("DataCamp: imported count differs from complete source snapshot")
    if {c.get("datacamp_id") for c in catalog_courses} != {c["id"] for c in snapshot["courses"]}:
        problems.append("DataCamp: source coverage mismatch")
    if len({c["url"] for c in catalog_courses}) != len(catalog_courses):
        problems.append("DataCamp: duplicate course URL")
    expected = merge_catalog(json.loads(json.dumps(d)), snapshot)
    if expected != d:
        problems.append("DataCamp metadata is stale; run import_datacamp.py")
except (ValueError, KeyError, TypeError) as error:
    problems.append(f"DataCamp snapshot: {error}")

for key, track in d['tracks'].items():
    if 'stages' not in track:
        continue
    path_ids = []
    for stage in track['stages']:
        for field in ('name', 'intro', 'courses', 'deliverable'):
            if not stage.get(field):
                problems.append(f"{key}: stage missing {field}")
        path_ids.extend(stage.get('courses', []))
    expected = {c['id'] for c in d['courses'] if key in c['tracks']}
    if set(path_ids) != expected or len(path_ids) != len(set(path_ids)):
        problems.append(f"{key}: stages must include every track course exactly once")

for k in d["topics"]:
    if not any(c["topic"] == k for c in d["courses"]):
        problems.append(f"topic {k} has no courses")
for k in d["platforms"]:
    if not any(c["platform"] == k for c in d["courses"]):
        problems.append(f"platform {k} has no courses")

for r in d["retired"]:
    for field in ("code", "name", "when", "instead"):
        if not r.get(field):
            problems.append(f"retired entry missing {field}")

for p in u["programmes"]:
    for field in ("inst", "short", "country", "city", "prog", "level", "url", "covers", "note"):
        if not p.get(field):
            problems.append(f"{p.get('short','?')} {p.get('prog','?')}: missing {field}")
    for k in p["covers"]:
        if k not in d["topics"]:
            problems.append(f"{p['short']}: covers unknown topic {k}")
    if not re.match(r"^https://", p["url"]):
        problems.append(f"{p['short']}: url is not https")

n = len(d["courses"])
nfree = sum(1 for c in d["courses"] if c["cost"] in FREE)
ncert = sum(1 for c in d["courses"] if c["cert"])
nplat = len(d["platforms"])
ntop = len(d["topics"])
nuni = len(u["programmes"])

html = (root / "index.html").read_text(encoding="utf-8")
catalogue_html = (root / "courses.html").read_text(encoding="utf-8")
readme = (root / "README.md").read_text(encoding="utf-8")
for label, text in (("index.html", html), ("courses.html", catalogue_html), ("README.md", readme)):
    for num, what in ((n, "course count"), (nfree, "free count"), (nplat, "provider count")):
        if str(num) not in text:
            problems.append(f"{label}: {what} {num} not found, counts may be stale")

print(f"courses {n} | free {nfree} | certs {ncert} | providers {nplat} | topics {ntop} | degrees {nuni}")
print(f"data updated {d.get('updated')} | universities updated {u.get('updated')}")
if problems:
    print(f"\n{len(problems)} PROBLEM(S):")
    for p in problems:
        print("  -", p)
    sys.exit(1)
print("\nAll checks passed.")
