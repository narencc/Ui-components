"""Refresh the Pro inventory from the shipped HTML and the latest comparison log.

Usage: python3 scripts/refresh-pro-coverage.py comparison-output.txt
Only passing local and live scenarios are counted as a paired interaction check.
"""
import csv
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPORT = ROOT / "tests/pro-interaction-coverage.csv"
fields = ["Component", "Dedicated behavior", "Reference-derived control bindings",
          "Keyboard chart series", "Repeating demo timeline", "Recorded timed updates",
          "Relies on recorded transitions", "Paired interaction scenario",
          "Controls exercised in live comparison"]

with REPORT.open(newline="") as stream:
    rows = list(csv.DictReader(stream))
results = {}
for filename in sys.argv[1:]:
    for source, slug, result in re.findall(r"^(live|local) ([\w-]+) ([^\n]+)", Path(filename).read_text(), re.M):
        results[source, slug] = result == "passed"

for row in rows:
    slug = row["Component"]
    html = (ROOT / "previews" / (slug + ".html")).read_text()
    match = re.search(r'id="pro-model">(.*?)</script>', html, re.S)
    if not match and slug != "agent-crew":
        raise ValueError("Missing component model for " + slug)
    model = json.loads(match[1]) if match else {}
    counts = [len(model.get(k, [])) for k in ("rules", "charts", "events")]
    repeating = bool(model.get("loop"))
    row.update(zip([fields[2], fields[3], fields[5]], counts))
    row[fields[4]] = "Yes" if repeating else "No"
    row[fields[6]] = "Yes" if any(counts) or repeating else "No"
    if all(results.get((source, slug)) for source in ("local", "live")):
        row[fields[7]] = "Passed"
    elif any((source, slug) in results for source in ("local", "live")) or not row.get(fields[7]):
        row[fields[7]] = "Unverified"
    if model.get("native"):
        row[fields[1]] = "Component-specific JavaScript controller"
with REPORT.open("w", newline="") as stream:
    writer = csv.DictWriter(stream, fields)
    writer.writeheader()
    writer.writerows(rows)
print(f"{len(rows)} Pro components, {sum(row[fields[6]] == 'Yes' for row in rows)} using recorded transitions, "
      f"{sum(row[fields[7]] == 'Passed' for row in rows)} passing paired scenarios.")
