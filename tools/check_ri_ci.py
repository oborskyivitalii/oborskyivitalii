#!/usr/bin/env python3
"""Verify the maintained RI → checks map against source bytes and CI entrypoints.

This is ordinary checked-out repository validation, not a target-owned interpreter
for hostile candidate code. It records invocation routes; it does not claim that a
GitHub run passed or that a human/release acceptance criterion is satisfied.
"""

import argparse
import fnmatch
import hashlib
import importlib.util
import json
import os
import re
import shlex
import subprocess
import sys
import unittest
from pathlib import Path

MAP = ".github/ri-ci-map.json"
CATALOG = ".github/repository-paths.json"
CONTROL_FILES = {
    "AGENTS.md",
    "CONTRIBUTING.md",
    "PROJECT-BOOTSTRAP.md",
    "review/REVIEW-TEMPLATE.md",
    ".github/REPOSITORY-INTELLIGENCE.md",
    ".github/ACCEPTANCE.md",
    CATALOG,
    ".github/repository-intelligence-config.json",
    ".github/pull_request_template.md",
    "tools/repository_intelligence.py",
    "tools/check_ri_ci.py",
    "tools/quality/workflow-guide-markdown.mjs",
    "tools/issue_acceptance.py",
    "tests/test_repository_intelligence.py",
    "tests/test_ri_ci.py",
    "tests/test_issue_acceptance.py",
    "tests/test_issue31_acceptance.py",
    "guides/SITE-CHECK-PROFILES.md",
    "tools/quality/test-profiles.json",
    "tools/quality/source-tests.cjs",
    "tools/quality/local.cjs",
    "tools/quality/staging-gate.cjs",
    "tools/quality/staging-regression.cjs",
    "tests/test-profile-selection.test.cjs",
    "tests/staging-gate.test.cjs",
    "tests/staging-regression.test.cjs",
    "tests/fixtures/staging-evidence.cjs",
}
CONTROL_PATTERNS = (
    "agents/reviewers/*.md",
    ".github/workflows/*.yml",
    ".github/workflows/*.yaml",
    ".github/ISSUE_TEMPLATE/*.md",
    ".github/acceptance/*.json",
    "tools/*intelligence*.py",
    "tools/*ri_ci*.py",
    "tests/test_*intelligence*.py",
    "tests/test_ri*.py",
    "tools/quality/*profile*.json",
    "tools/quality/*profile*.cjs",
    "tools/quality/*source-tests*.cjs",
    "tools/quality/*staging-gate*.cjs",
    "tools/quality/*staging-regression*.cjs",
    "tests/*profile-selection*.test.cjs",
    "tests/*staging-gate*.test.cjs",
    "tests/*staging-regression*.test.cjs",
    "tests/fixtures/staging-*.cjs",
)
CONTROL_OWNERS = {
    ".github/REPOSITORY-INTELLIGENCE.md",
    ".github/ACCEPTANCE.md",
    "guides/CODE-STYLE.md",
}
DERIVED = {MAP, "REPOSITORY-MAP.md", ".github/repository-intelligence/agent-context.json"}


def safe_path(root, path):
    if (
        not isinstance(path, str)
        or not path
        or Path(path).is_absolute()
        or any(part in {"", ".", ".."} for part in path.split("/"))
    ):
        raise ValueError("Unsafe map path: " + str(path))
    target = root / path
    if any(part.is_symlink() for part in (target, *target.parents) if part != root.parent):
        raise ValueError("Symlink map path: " + path)
    if not target.is_file():
        raise ValueError("Missing mapped path: " + path)
    return target


def control_paths(root):
    """Fixed input families plus catalog-owned RI/acceptance controls.

    MEMORY content is deliberately outside coupling identity: its bounded format
    is a producer contract; RI lists the handoff as an inventory path and enforces
    its format bounds.
    All reviewer prompts and workflow definitions are watched, including new files
    absent from the catalog or assigned another owner. Test
    profile selection and stage-gate control families are explicitly watched;
    sharing a hosting-guide owner does not make all historical probes RI controls.
    """
    paths = {p for p in CONTROL_FILES if (root / p).is_file()}
    for pattern in CONTROL_PATTERNS:
        paths.update(p.relative_to(root).as_posix() for p in root.glob(pattern) if p.is_file())
    catalog = json.loads(safe_path(root, CATALOG).read_text())
    for path, entry in catalog["entries"].items():
        if (
            entry.get("kind") == "file"
            and entry.get("owner") in CONTROL_OWNERS
            and entry.get("role") not in {"generated", "history", "draft", "memory"}
        ):
            paths.add(path)
    return sorted(paths - DERIVED)


def source_shards_reachability(jobs, path, job):
    """Reviewed, narrow Basic adapter: all eight shards must finish before checks.

    This only proves static control-flow reachability and a fail-closed first
    step. It does not declare the remote jobs passed or waive their raw reports.
    """
    if (path, job) != (".github/workflows/site-checks.yml", "checks"):
        raise ValueError("Source-shard reachability adapter only owns Basic checks")
    upstream = jobs.get("source_shards")
    downstream = jobs.get("checks")
    if not upstream or not downstream:
        raise ValueError("Source-shard reachability missing required job")
    required_upstream = [
        "    if: github.event_name != 'pull_request' || github.event.pull_request.draft == false",
        "    runs-on: ubuntu-24.04",
        "    timeout-minutes: 20",
        "      fail-fast: false",
        "        shard: [0, 1, 2, 3, 4, 5, 6, 7]",
        "          ref: ${{ github.event.pull_request.head.sha || inputs.candidate_sha }}",
        "          persist-credentials: false",
        "          SOURCE_EVENT: ${{ github.event_name }}",
        "            node tools/quality/source-test-shards.cjs run --profile pr --base \"$SITE_BASE_SHA\" --head \"$SITE_CANDIDATE_SHA\" --index \"${{ matrix.shard }}\" --output \"quality-reports/shard-${{ matrix.shard }}\"",
        "            node tools/quality/source-test-shards.cjs run --profile staging --head \"$SITE_CANDIDATE_SHA\" --index \"${{ matrix.shard }}\" --output \"quality-reports/shard-${{ matrix.shard }}\"",
        "        if: always()",
        "          name: site-source-shard-${{ github.run_id }}-${{ github.run_attempt }}-${{ matrix.shard }}",
        "          if-no-files-found: error",
    ]
    for line in required_upstream:
        if upstream.count(line) != 1:
            raise ValueError("Source-shard reachability missing or altered: " + line.strip())
    if any(re.match(r"    (?:needs|continue-on-error|defaults):", line) for line in upstream):
        raise ValueError("Source-shard upstream dependencies/optional jobs are forbidden")
    if any(re.match(r"\s+continue-on-error:", line) for line in upstream):
        raise ValueError("Source-shard upstream may not ignore step failures")
    if [line for line in downstream if re.match(r"    needs:", line)] != [
        "    needs: source_shards"
    ]:
        raise ValueError("Basic source-shard needs are not exact")
    steps = []
    for line in downstream:
        if re.match(r"      - ", line):
            steps.append([line])
        elif steps:
            steps[-1].append(line)
    if not steps or steps[0] != [
        "      - name: Reject incomplete, skipped, failed or cancelled source matrix",
        '        run: test "${{ needs.source_shards.result }}" = "success"',
    ]:
        raise ValueError("Basic source-shard dependency must be the first fail-closed step")


def workflow_commands(root, path, job, event_scope="all-pr", reachability_adapter=None):
    """Read the narrow YAML execution shape used by these mapped workflows.

    Commands must be unconditional within the declared event scope. The sole
    ready-pr adapter admits the exact Draft deferral and requires ready_for_review.
    Only the first actual command of an unconditional step is eligible. No
    substring search, shell evaluation, YAML aliases or conditional command can
    establish invocation. Complex workflow syntax needs a reviewed adapter.
    """
    text = safe_path(root, path).read_text()
    lines = text.splitlines()
    if any(re.search(r"(?:^|\s)[&*][A-Za-z_]|<<:", line) for line in lines):
        raise ValueError("Unsupported workflow alias/merge: " + path)
    if (
        any(re.match(r" {0,8}(?:-\s+)?['\"][^'\"]+['\"]\s*:", line) for line in lines)
        or "defaults:" in lines
    ):
        raise ValueError("Unsupported quoted workflow keys/defaults: " + path)
    starts = [i for i, line in enumerate(lines) if re.fullmatch(r"on:\s*", line)]
    if len(starts) != 1:
        raise ValueError("Unsupported workflow event shape: " + path)
    event_lines = []
    for line in lines[starts[0] + 1 :]:
        if line and not line.startswith(" ") and not line.startswith("#"):
            break
        event_lines.append(line)
    pr_starts = [
        i for i, line in enumerate(event_lines) if re.fullmatch(r"  pull_request:\s*", line)
    ]
    if not pr_starts:
        raise ValueError("Mapped workflow has no pull_request event: " + path)
    if len(pr_starts) != 1:
        raise ValueError("Duplicate pull_request event: " + path)
    pr_lines = []
    for line in event_lines[pr_starts[0] + 1 :]:
        if re.match(r"  [A-Za-z_][A-Za-z0-9_-]*:", line):
            break
        pr_lines.append(line)
    if any(
        re.match(r"    (?:paths|paths-ignore|branches|branches-ignore):", line) for line in pr_lines
    ):
        raise ValueError("Mapped workflow uses pull_request path/branch filters: " + path)
    type_fields = [
        (i, re.fullmatch(r"    types:\s*(.*?)\s*", line)) for i, line in enumerate(pr_lines)
    ]
    type_fields = [(i, hit.group(1)) for i, hit in type_fields if hit]
    if len(type_fields) > 1:
        raise ValueError("Duplicate pull_request types: " + path)
    types = set()
    if type_fields:
        index, value = type_fields[0]
        if re.fullmatch(r"\[[^\[\]]*\]", value):
            tokens = value[1:-1].split(",")
        elif not value:
            tokens = []
            for line in pr_lines[index + 1 :]:
                if not line.strip() or line.lstrip().startswith("#"):
                    continue
                hit = re.fullmatch(r"      - (.+)", line)
                if not hit:
                    raise ValueError("Unsupported pull_request types list: " + path)
                tokens.append(hit.group(1))
        else:
            raise ValueError("Unsupported pull_request types shape: " + path)
        for token in tokens:
            values = shlex.split(token)
            if len(values) != 1 or not re.fullmatch(r"[a-z_]+", values[0]):
                raise ValueError("Unsupported pull_request type: " + path)
            types.add(values[0])
        if not {"opened", "synchronize"} <= types:
            raise ValueError(
                "Mapped pull_request types must include opened and synchronize: " + path
            )
    try:
        start = lines.index("jobs:") + 1
    except ValueError as exc:
        raise ValueError("Missing workflow jobs: " + path) from exc
    jobs = {}
    for line in lines[start:]:
        hit = re.fullmatch(r"  ([A-Za-z_][A-Za-z0-9_-]*):\s*", line)
        if hit:
            current = hit.group(1)
            if current in jobs:
                raise ValueError("Duplicate workflow job: " + path + ":" + current)
            jobs[current] = []
        elif line and not line.startswith(" ") and not line.startswith("#"):
            raise ValueError("Unsupported workflow jobs shape: " + path)
        elif jobs:
            jobs[current].append(line)
    if job not in jobs:
        raise ValueError("Missing mapped workflow job: " + path + ":" + job)
    body = jobs[job]
    if reachability_adapter is not None:
        if reachability_adapter != "source-shards-v1" or event_scope != "ready-pr":
            raise ValueError("Unknown or wrong-scope RI/CI reachability adapter")
        source_shards_reachability(jobs, path, job)
    elif any(re.match(r"    needs:", line) for line in body):
        raise ValueError(
            "Mapped job dependencies require a reviewed reachability adapter: " + path + ":" + job
        )
    conditions = [line for line in body if re.match(r"    if:", line)]
    if event_scope == "ready-pr":
        guard = (
            "    if: ${{ always() && (github.event_name != 'pull_request' || github.event.pull_request.draft == false) }}"
            if reachability_adapter == "source-shards-v1"
            else "    if: github.event_name != 'pull_request' || github.event.pull_request.draft == false"
        )
        if conditions != [guard] or "ready_for_review" not in types:
            raise ValueError(
                "Ready-PR reachability requires exact Draft guard and ready event: " + path
            )
    elif event_scope != "all-pr" or conditions:
        raise ValueError("Mapped job has unknown scope or unsupported condition: " + path)
    if any(re.match(r"    (?:continue-on-error|strategy|defaults):", line) for line in body):
        raise ValueError("Mapped job is conditional, optional or matrix-based: " + path + ":" + job)
    steps = []
    for line in body:
        if re.match(r"      - ", line):
            steps.append([line])
        elif steps:
            steps[-1].append(line)
    commands = []
    for step in steps:
        if any(re.match(r"(?:      - |        )(?:if|continue-on-error):", line) for line in step):
            continue
        if any(
            re.match(r"(?:      - |        )(?:shell|working-directory):", line) for line in step
        ):
            raise ValueError("Unsupported mapped step shell/working-directory: " + path)
        runs = [
            (i, re.match(r"(?:      - |        )run:\s*(.*)$", line)) for i, line in enumerate(step)
        ]
        runs = [(i, hit.group(1)) for i, hit in runs if hit]
        if not runs:
            continue
        if len(runs) != 1:
            raise ValueError("Ambiguous workflow run: " + path)
        index, value = runs[0]
        if value in {"|", "|-", "|+"}:
            script = [line[10:] for line in step[index + 1 :] if line.startswith("          ")]
            first = next(
                (line for line in script if line.strip() and not line.lstrip().startswith("#")), ""
            )
            if first != first.lstrip():
                continue  # A nested shell block/function is not unconditional evidence.
        elif value.startswith(("'", '"', ">")):
            raise ValueError("Unsupported quoted/folded workflow run: " + path)
        else:
            first = value
        if re.search(r"[;&|<>`]|\$\(|\$\{\{", first):
            continue
        try:
            commands.append(shlex.split(first, posix=True))
        except ValueError as exc:
            raise ValueError("Invalid mapped shell command: " + path) from exc
    return commands


def resolve_tests(root, check):
    selectors = check.get("test_selectors", [])
    if not selectors:
        return
    argv = check["argv"]
    if (
        len(argv) not in {8, 9}
        or argv[:4] != ["python3", "-m", "unittest", "discover"]
        or argv[4:7] != ["-s", "tests", "-p"]
    ):
        raise ValueError(
            "Test selectors require a mapped unittest discovery command: " + check["id"]
        )
    pattern = argv[7]
    # len=8 is the standard shape; reject extra switches rather than silently
    # interpreting commands that select different tests.
    if argv[8:] not in ([], ["--verbose"]):
        raise ValueError("Unsupported mapped unittest options: " + check["id"])
    sys.path.insert(0, str(root / "tests"))
    try:
        for selector in selectors:
            module = selector.split(".")[0]
            path = safe_path(root, "tests/" + module + ".py")
            if not fnmatch.fnmatchcase(module + ".py", pattern):
                raise ValueError("Mapped test is not selected by CI discovery: " + selector)
            spec = importlib.util.spec_from_file_location(module, path)
            test_module = importlib.util.module_from_spec(spec)
            previous = sys.modules.get(module)
            sys.modules[module] = test_module
            try:
                # Resolve selectors from the admitted bytes, including same-size
                # edits within one filesystem timestamp tick.
                exec(compile(path.read_bytes(), str(path), "exec"), test_module.__dict__)
            finally:
                if previous is None:
                    sys.modules.pop(module, None)
                else:
                    sys.modules[module] = previous
            loader = unittest.TestLoader()
            suffix = selector.partition(".")[2]
            suite = (
                loader.loadTestsFromName(suffix, test_module)
                if suffix
                else loader.loadTestsFromModule(test_module)
            )
            if loader.errors or not suite.countTestCases():
                raise ValueError("Missing mapped test selector: " + selector)
    finally:
        sys.path.pop(0)


def source_identity(root, data):
    """Bind the reviewed mapping to its definition and the watched control paths.

    Contents are not hashed (issue 226): editing a watched control no longer forces
    a digest refresh. Adding or removing a control path, or changing the mapping
    itself, still does; validate_definition checks the mapping against the
    current workflows and tests on every run.
    """
    inputs = [{"path": p} for p in control_paths(root)]
    for p in inputs:
        safe_path(root, p["path"])
    definition = {key: value for key, value in data.items() if key != "reviewed_source_identity"}
    payload = json.dumps(
        {"definition": definition, "inputs": inputs}, sort_keys=True, separators=(",", ":")
    ).encode()
    return {
        "algorithm": "sha256-path-map-v2",
        "digest": hashlib.sha256(payload).hexdigest(),
        "inputs": inputs,
    }


def validate_definition(root, data):
    if data.get("schema_version") != 1 or not data.get("layers") or not data.get("checks"):
        raise ValueError("Invalid RI/CI map schema")
    checks = {check["id"]: check for check in data["checks"]}
    if len(checks) != len(data["checks"]):
        raise ValueError("Duplicate mapped check")
    paths, ids, used = set(), set(), set()
    for layer in data["layers"]:
        if layer["id"] in ids or not layer.get("purpose", "").strip() or not layer.get("paths"):
            raise ValueError("Invalid or duplicate RI layer")
        ids.add(layer["id"])
        for path in layer["paths"]:
            safe_path(root, path)
            paths.add(path)
        for check in layer["checks"]:
            if check not in checks:
                raise ValueError("Dangling RI layer check: " + check)
            used.add(check)
    missing = set(control_paths(root)) - paths
    if missing:
        raise ValueError("Unmapped RI/CI control paths: " + ", ".join(sorted(missing)))
    if used != set(checks):
        raise ValueError("Unused mapped checks: " + ", ".join(sorted(set(checks) - used)))
    for check in checks.values():
        if check["argv"] not in workflow_commands(
            root,
            check["workflow"],
            check["job"],
            check.get("event_scope", "all-pr"),
            check.get("reachability_adapter"),
        ):
            raise ValueError("Mapped check is not invoked unconditionally: " + check["id"])
        resolve_tests(root, check)
    return paths


def fixed_diff(root, base, head):
    if not re.fullmatch(r"[0-9a-f]{40}", base or "") or not re.fullmatch(
        r"[0-9a-f]{40}", head or ""
    ):
        raise ValueError("Both base and head must be full immutable commit SHAs")

    def git(*args):
        return subprocess.check_output(["git", "-C", str(root), *args], text=True).strip()

    for ref in (base, head):
        if git("cat-file", "-t", ref) != "commit":
            raise ValueError("RI/CI diff ref is not a commit: " + ref)
    if git("rev-parse", "HEAD") != head:
        raise ValueError("RI/CI fixed head does not match the checkout")
    paths = set(control_paths(root)) | {MAP}
    dirty = git("status", "--porcelain", "--untracked-files=all", "--", *sorted(paths))
    if dirty:
        raise ValueError("RI/CI fixed diff requires clean control files")
    # Include removed/renamed catalog-owned controls from the fixed base; relying
    # only on the head's catalog would erase those changes from the report.
    base_paths = set(git("ls-tree", "-r", "--name-only", "-z", base).split("\0"))
    base_controls = {
        p
        for p in base_paths
        if p in CONTROL_FILES or any(fnmatch.fnmatchcase(p, glob) for glob in CONTROL_PATTERNS)
    }
    if CATALOG in base_paths:
        base_catalog = json.loads(git("show", base + ":" + CATALOG))
        base_controls.update(
            p
            for p, entry in base_catalog["entries"].items()
            if entry.get("kind") == "file"
            and entry.get("owner") in CONTROL_OWNERS
            and entry.get("role") not in {"generated", "history", "draft", "memory"}
        )
    changed = git("diff", "--name-only", "-z", "--no-renames", base, head).split("\0")
    return {
        "base_sha": base,
        "head_sha": head,
        "changed_controls": [
            p
            for p in changed
            if p
            and (
                p in (paths | base_controls)
                or p in CONTROL_FILES
                or any(fnmatch.fnmatchcase(p, glob) for glob in CONTROL_PATTERNS)
            )
        ],
    }


GUIDE = "guides/REPOSITORY-WORKFLOW.md"
GUIDE_REVIEW = r"review/issue-[1-9][0-9]*/workflow-guide-evidence\.json"
GUIDE_OWNERS = CONTROL_OWNERS | {
    GUIDE,
    "guides/WEB-ORCHESTRATION.md",
    "guides/SITE-CONTROL-CHANGES.md",
    "guides/SITE-CONTENT-RELEASE.md",
    "guides/SITE-CHECK-PROFILES.md",
    "guides/SITE-STAGING.md",
    "guides/SITE-PRODUCTION.md",
    "guides/SITE-RELEASE-GATES.md",
    "agents/reviewers/README.md",
    "tools/quality/delivery-admission.cjs",
}
GUIDE_FILES = {
    "tools/publishing/toolchain/package-lock.json",
    ".github/acceptance/issue-122.json",
    "tools/quality/artifact.cjs",
    "tools/quality/budgets.json",
    "tools/quality/scanners.cjs",
    "tools/quality/security-rules.yml",
    ".github/code-style.json",
    ".github/repository-layout.json",
    "guides/ARTICLE-WORKFLOW.md",
    "guides/SITE-STAGING.md",
    "guides/SITE-RELEASE-GATES.md",
    "guides/SITE-PRODUCTION.md",
}


def guide_scope(root, base, head):
    def git(*args):
        return subprocess.check_output(["git", "--no-replace-objects", "-C", str(root), *args])

    for ref in (base, head):
        if (
            not re.fullmatch(r"[0-9a-f]{40}", ref or "")
            or git("cat-file", "-t", ref) != b"commit\n"
        ):
            raise ValueError("Guide review requires full immutable base and head commit SHAs")

    def read(ref, path):
        mode = git("ls-tree", ref, "--", path).split(b" ", 1)[0]
        if not mode:
            return b""
        if mode not in {b"100644", b"100755"}:
            raise ValueError("Guide review inputs must be regular files: " + path)
        return git("show", ref + ":" + path)

    def load(ref, path):
        return json.loads(read(ref, path) or b"{}")

    raw = git(
        "diff",
        "--raw",
        "-z",
        "--no-abbrev",
        "--find-renames=50%",
        "-l5000",
        "--no-relative",
        "--ignore-submodules=none",
        "--no-ext-diff",
        "--no-textconv",
        base,
        head,
        "--",
    )
    fields = iter(raw.decode().split("\0")[:-1])
    changed, renames = {}, []
    for header in fields:
        path = next(fields)
        changed[path] = header
        if header.rsplit(" ", 1)[-1].startswith("R"):
            destination = next(fields)
            changed[destination] = header
            renames.append((path, destination))
    old_catalog, new_catalog = (load(ref, CATALOG) for ref in (base, head))
    old_entries, new_entries = (item.get("entries", {}) for item in (old_catalog, new_catalog))
    catalogs = (old_entries, new_entries)

    def control(path):
        if (
            path in DERIVED
            or path in {GUIDE, CATALOG, "MEMORY.md"}
            or re.fullmatch(GUIDE_REVIEW, path)
        ):
            return False
        if path in GUIDE_FILES:
            return True
        if re.fullmatch(r"\.github/acceptance/issue-[0-9]+\.json", path):
            # An issue's individual tests and criteria do not redefine the harness.
            return False
        if path in CONTROL_FILES | GUIDE_OWNERS or any(
            fnmatch.fnmatchcase(path, pattern)
            for pattern in (*CONTROL_PATTERNS, "tools/quality/delivery-*.cjs")
        ):
            return True
        if path.endswith("/AGENTS.md") or path.startswith(
            (
                ".github/actions/",
                ".github/workflows/",
                "agents/",
                "tools/orchestration/",
                "tools/pages/",
                "tools/release/",
                "tools/staging/",
            )
        ):
            return True
        return any(
            entry.get("owner") in GUIDE_OWNERS
            and entry.get("role") not in {"generated", "history", "draft", "memory"}
            for entry in (catalog.get(path, {}) for catalog in catalogs)
        )

    covered = {path for path in changed if control(path)}
    if MAP in changed:
        maps = [load(ref, MAP) for ref in (base, head)]
        for mapping in maps:
            mapping.pop("reviewed_source_identity", None)
        if maps[0] != maps[1]:
            covered.add(MAP)
    if CATALOG in changed:
        metadata = [
            {key: value for key, value in item.items() if key != "entries"}
            for item in (old_catalog, new_catalog)
        ]
        if metadata[0] != metadata[1] or any(
            control(path) and old_entries.get(path) != new_entries.get(path)
            for path in old_entries.keys() | new_entries.keys()
        ):
            covered.add(CATALOG)
    for old_path, new_path in renames:
        if old_path in covered or new_path in covered:
            covered.update((old_path, new_path))
    paths = sorted(covered)
    scope = {
        "controls": [(path, changed[path]) for path in paths],
        "guide_sha256": hashlib.sha256(read(head, GUIDE)).hexdigest(),
    }
    digest = hashlib.sha256(json.dumps(scope).encode()).hexdigest()
    return paths, digest, changed, read


def guide_projections(*documents):
    """Use the parser beside the executing checker, never a candidate Git blob."""
    parser = Path(__file__).resolve().parent / "quality/workflow-guide-markdown.mjs"
    if any(len(document.encode()) > 1_000_000 for document in documents):
        raise ValueError(f"{GUIDE} exceeds the 1 MB Markdown comparison limit")
    parsed = subprocess.run(
        ["node", str(parser)],
        input=json.dumps(documents),
        capture_output=True,
        text=True,
        timeout=15,
        check=False,
    )
    if parsed.returncode:
        raise ValueError(f"Cannot compare {GUIDE}: {parsed.stderr.strip()}")
    return json.loads(parsed.stdout)


def guide_contents(*documents):
    return [comparison["nodes"] for comparison in guide_projections(*documents)]


def guide_review(root, base, head, describe=False):
    paths, digest, changed, read = guide_scope(root, base, head)
    result = {
        "base_sha": base,
        "head_sha": head,
        "paths": paths,
        "scope_sha256": digest,
        "decision": "inapplicable",
    }
    parser_required = bool(paths or GUIDE in changed)
    if describe:
        return {
            **result,
            "decision": "review-required" if paths else "inapplicable",
            "parser_required": parser_required,
        }
    if not parser_required:
        return result
    guide = read(head, GUIDE).decode()
    if not guide.strip():
        raise ValueError(f"Workflow guide is missing or empty: {GUIDE}")
    (current,) = guide_projections(guide)
    if not current["hasText"]:
        raise ValueError(f"Workflow guide has no visible content: {GUIDE}")
    if not paths:
        return result
    receipts = [path for path in changed if re.fullmatch(GUIDE_REVIEW, path) and read(head, path)]
    receipt = receipts[0] if len(receipts) == 1 else None
    try:
        record = json.loads(read(head, receipt)) if receipt else None
    except ValueError as exc:
        raise ValueError(
            f"Invalid JSON in workflow guide review evidence {receipt}: {exc}"
        ) from exc
    expected = {"base_sha": base, "scope_sha256": digest, "paths": paths}
    if (
        not isinstance(record, dict)
        or set(record) != {*expected, "disposition", "sections", "rationale", "reviewer_execution"}
        or any(record.get(key) != value for key, value in expected.items())
    ):
        raise ValueError(
            "Add a current review in review/issue-N/workflow-guide-evidence.json. "
            f"Reviewed scope: {json.dumps(expected, ensure_ascii=False)}"
        )

    def label(node):
        return node.get("value", "") + "".join(label(child) for child in node.get("children", []))

    headings = {
        label(node) for node in current["nodes"] if node["type"] == "heading" and node["depth"] >= 2
    }
    disposition, sections, rationale, execution = (
        record[key] for key in ("disposition", "sections", "rationale", "reviewer_execution")
    )
    if (
        disposition not in ("updated", "unchanged")
        or not isinstance(sections, list)
        or not sections
        or any(not isinstance(section, str) or section not in headings for section in sections)
        or len(sections) != len(set(sections))
        or not isinstance(rationale, str)
        or len(rationale.strip().split()) < 8
        or not isinstance(execution, str)
        or not execution.strip()
    ):
        raise ValueError(
            f"{receipt} requires an updated or unchanged disposition, actual guide section titles, "
            "a specific rationale, "
            "and a reference to the independent reviewer execution."
        )
    if disposition == "updated":
        (previous,) = guide_projections(read(base, GUIDE).decode())
        if current["nodes"] == previous["nodes"]:
            raise ValueError(f"{receipt} declares an update but {GUIDE} has no visible change")
    # An AST difference alone cannot establish that the affected behavior was documented.
    return {**result, "decision": f"reviewed-{disposition}", "review_receipt": receipt}


def pull_request_guide_review(root):
    if os.environ.get("GITHUB_EVENT_NAME") != "pull_request":
        return None
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text())["pull_request"]
    head = event["head"]["sha"]
    checked_out = subprocess.check_output(
        ["git", "-C", str(root), "rev-parse", "HEAD"], text=True
    ).strip()
    if checked_out != head:
        raise ValueError("Guide review head does not match the PR checkout")
    # Issue 221 AC04: bind to the merge-base, so a PR behind main reviews only its own changes.
    return guide_review(root, single_merge_base(root, event["base"]["sha"], head), head)


def single_merge_base(root, base, head):
    bases = subprocess.check_output(
        ["git", "-C", str(root), "merge-base", "--all", base, head], text=True
    ).split()
    if len(bases) != 1:
        raise ValueError(f"PR has {len(bases)} merge-bases with main; merge main into the PR")
    return bases[0]


def verify(root, map_path=MAP, base=None, head=None):
    data = json.loads(safe_path(root, map_path).read_text())
    validate_definition(root, data)
    identity = source_identity(root, data)
    if data.get("reviewed_source_identity") != identity:
        raise ValueError(
            "Stale RI/CI mapping: review affected checks and refresh the coupling digest"
        )
    result = {
        "kind": "ri-ci-coupling",
        "pass": True,
        "source_digest": identity["digest"],
        "layers": len(data["layers"]),
        "checks": len(data["checks"]),
        "live_github_state_verified": False,
    }
    if base is not None or head is not None:
        result["comparison"] = fixed_diff(root, base, head)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["verify", "refresh", "guide-review", "guide-scope"])
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--map", default=MAP)
    parser.add_argument("--base-sha")
    parser.add_argument("--head-sha")
    args = parser.parse_args()
    root = args.root.resolve()
    try:
        if args.command == "refresh":
            if args.base_sha or args.head_sha:
                raise ValueError(
                    "Refresh does not compare commits; verify the committed map with fixed refs"
                )
            path = safe_path(root, args.map)
            data = json.loads(path.read_text())
            validate_definition(root, data)
            data["reviewed_source_identity"] = source_identity(root, data)
            path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
        if args.command in {"guide-review", "guide-scope"}:
            result = guide_review(root, args.base_sha, args.head_sha, args.command == "guide-scope")
        else:
            result = verify(root, args.map, args.base_sha, args.head_sha)
            if args.command == "verify":
                review = pull_request_guide_review(root)
                if review is not None:
                    result["workflow_guide_review"] = review
        print(json.dumps(result, sort_keys=True))
    except (ValueError, KeyError, OSError, subprocess.SubprocessError) as exc:
        print(str(exc), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
