"""Bake my public GitHub into play/github.html: repos, languages, commits and pull requests.

The page fetches live data from the GitHub API when it can. This script keeps the
snapshot inside the page fresh for when it can't (offline, rate limits, file://).
It runs every morning from .github/workflows/profile-live.yml and talks to GitHub
through the gh CLI, so it needs no extra packages.
"""
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone

USER = "windingsky9-droid"
HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.join(HERE, "..", "play", "github.html")
GLYPHS = os.path.join(HERE, "glyphs.json")
SIGNS = ["aries", "taurus", "gemini", "cancer", "leo", "virgo",
         "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces"]
KNOWN_REPOS = ["Ssushhii", "windingsky9-droid"]  # used if the user listing is not reachable
MAX_COMMITS = 1000


def gh(path):
    run = subprocess.run(["gh", "api", path], capture_output=True, text=True)
    if run.returncode != 0:
        raise RuntimeError(f"{path}: {(run.stderr or run.stdout).strip()}")
    return json.loads(run.stdout)


def paged(path, limit):
    items, page = [], 1
    sep = "&" if "?" in path else "?"
    while len(items) < limit:
        batch = gh(f"{path}{sep}per_page=100&page={page}")
        if not isinstance(batch, list) or not batch:
            break
        items += batch
        if len(batch) < 100:
            break
        page += 1
    return items[:limit]


def is_bot(c):
    name = ((c.get("commit") or {}).get("author") or {}).get("name", "")
    login = (c.get("author") or {}).get("login", "")
    return "[bot]" in name or login.endswith("[bot]")


def repo_list():
    try:
        repos = gh(f"users/{USER}/repos?per_page=100&type=owner")
    except RuntimeError as e:
        print("user listing unavailable, using known repos:", e, file=sys.stderr)
        repos = []
        for name in KNOWN_REPOS:
            try:
                repos.append(gh(f"repos/{USER}/{name}"))
            except RuntimeError as err:
                print("skip", name, err, file=sys.stderr)
    return [r for r in repos if not r.get("private")]


def bake_repo(r):
    entry = {
        "name": r["name"], "description": r.get("description") or "", "url": r["html_url"],
        "language": r.get("language"), "languages": {}, "stars": r.get("stargazers_count", 0),
        "forks": r.get("forks_count", 0), "fork": bool(r.get("fork")),
        "created": r["created_at"],
        "commits": [], "pulls": [],
    }
    full = f"repos/{USER}/{r['name']}"
    try:
        entry["languages"] = gh(f"{full}/languages")
    except RuntimeError as e:
        print("languages", r["name"], e, file=sys.stderr)
    if entry["fork"]:
        return entry  # a fork's history is somebody else's work
    try:
        for c in paged(f"{full}/commits", MAX_COMMITS):
            if is_bot(c):
                continue
            msg = c["commit"]["message"].split("\n", 1)[0][:120]
            entry["commits"].append([c["commit"]["author"]["date"], msg])
    except RuntimeError as e:
        print("commits", r["name"], e, file=sys.stderr)
    try:
        for p in paged(f"{full}/pulls?state=all", 300):
            state = "merged" if p.get("merged_at") else p["state"]
            entry["pulls"].append([p["number"], p["title"][:120], state, p["created_at"],
                                   p.get("merged_at") or p.get("closed_at")])
    except RuntimeError as e:
        print("pulls", r["name"], e, file=sys.stderr)
    entry["commits"].sort()
    entry["pulls"].sort(key=lambda x: x[3])
    return entry


def inject(html, marker, value):
    """Replace the JSON between /*MARKER*/ and /*END MARKER*/ inside the page."""
    blob = json.dumps(value, separators=(",", ":"), ensure_ascii=False).replace("</", "<\\/")
    pattern = re.compile(r"/\*%s\*/.*?/\*END %s\*/" % (marker, marker), re.S)
    if not pattern.search(html):
        raise SystemExit(f"marker {marker} missing from {PAGE}")
    return pattern.sub(lambda _: f"/*{marker}*/{blob}/*END {marker}*/", html, count=1)


def current_snapshot(html):
    m = re.search(r"/\*SNAPSHOT\*/(.*?)/\*END SNAPSHOT\*/", html, re.S)
    try:
        return json.loads(m.group(1).replace("<\\/", "</"))
    except (AttributeError, ValueError):
        return None


def main():
    html = open(PAGE, encoding="utf-8").read()
    repos = [bake_repo(r) for r in repo_list()]
    if not repos:
        raise SystemExit("no repos fetched; keeping the old snapshot")
    repos.sort(key=lambda r: (r["fork"], r["created"]))

    old = current_snapshot(html) or {}
    data = {"user": USER, "generated": old.get("generated"), "repos": repos}
    if old.get("repos") != repos:  # only touch the date when something actually changed
        data["generated"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")

    g = json.load(open(GLYPHS))["glyphs"]
    glyphs = {s: {"d": g[s]["d"], "b": g[s]["bounds"]} for s in SIGNS}

    html = inject(html, "SNAPSHOT", data)
    html = inject(html, "GLYPHS", glyphs)
    open(PAGE, "w", encoding="utf-8").write(html)
    commits = sum(len(r["commits"]) for r in repos)
    pulls = sum(len(r["pulls"]) for r in repos)
    print(f"{len(repos)} repos, {commits} commits, {pulls} pull requests -> {os.path.relpath(PAGE)}")


if __name__ == "__main__":
    main()
