"""Issue221 selects delivery-simplification contracts; live runs and owner gates stay external."""

import json
import re
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def run_node_modules(profile, modules):
    timeout_ms = int(
        subprocess.check_output(
            ["node", "-p", "require('./tools/quality/source-tests.cjs').wrapperTimeout()"],
            cwd=ROOT,
            text=True,
            timeout=10,
        )
    )
    script = (
        "const runner = require('./tools/quality/source-tests.cjs');"
        "process.stdout.write(JSON.stringify(runner.run(process.cwd(), "
        + json.dumps({"profile": profile, "modules": modules})
        + ")));"
    )
    result = subprocess.run(
        ["node", "-e", script],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
        timeout=timeout_ms / 1000,
    )
    return result


class Issue221AcceptanceTests(unittest.TestCase):
    def assert_passed(self, result):
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        report = json.loads(result.stdout)
        self.assertEqual(report["status"], "passed")
        self.assertGreater(report["total"], 0)
        self.assertEqual(report["passed"], report["total"])
        for key in ("failed", "cancelled", "todo"):
            self.assertEqual(report[key], 0)

    def test_output_route_table_and_digest(self):
        self.assert_passed(run_node_modules("issue221", ["tests/delivery-observation.test.cjs"]))
        source = (ROOT / "tools/quality/delivery-routing.cjs").read_text()
        self.assertIn("function outputRoute(", source)
        for group in ("rights:", "controller:", "oracle:"):
            self.assertIn(group, source)

    def test_automatic_change_admission(self):
        self.assert_passed(
            run_node_modules(
                "issue221",
                ["tests/delivery-admission.test.cjs", "tests/prototype-admission.test.cjs"],
            )
        )
        workflow = (ROOT / ".github/workflows/change-admission.yml").read_text()
        triggers = re.search(r"^on:\n(.*?)^permissions:", workflow, re.M | re.S).group(1)
        self.assertEqual(
            re.findall(r"^  ([a-z_]+):$", triggers, re.M), ["workflow_run", "workflow_dispatch"]
        )
        self.assertNotRegex(workflow, r"reviewed_sha|guide_reviewed_sha|guide_review_evidence")
        # Admission follows the staging run too, and one group serializes a PR.
        self.assertRegex(workflow, r"workflows:\s*\[[^\]]*Site PR preview and staging")
        self.assertIn(
            "format('Site staging PR #{0}', github.event.workflow_run.pull_requests[0].number)",
            workflow,
        )
        self.assertRegex(workflow, r"issuer:\n(?:.*\n)*?    if: >-\n      !cancelled\(\)")
        checks = (ROOT / ".github/workflows/site-checks.yml").read_text()
        self.assertEqual(
            checks.count(
                "github.event_name == 'pull_request' || steps.selection.outputs.technical_repository == 'true'"
            ),
            3,
        )
        # The comparison reaches both issuer evaluations; a missing one keeps staging.
        self.assertEqual(workflow.count("JSON.parse(process.env.OUTPUT_COMPARISON) : 'missing'"), 2)
        self.assertIn(
            "inputs.pr_number && format('Site staging PR #{0}', inputs.pr_number) || github.run_id",
            workflow,
        )
        self.assertIn(
            "github.event.workflow_run.triggering_actor.login == github.repository_owner", workflow
        )

    def test_automatic_staging(self):
        # Issue 221 AC02: eligibility, one attempt per head, the staging alias
        # lock and the automatic-route static policy.
        self.assert_passed(run_node_modules("issue221", ["tests/auto-stage.test.cjs"]))
        workflow = (ROOT / ".github/workflows/site-color-review.yml").read_text()
        self.assertIn("workflow_run:", workflow)
        for job in ("  auto:", "  auto-output:", "  deploy-lock:", "  deploy-unlock:"):
            self.assertIn(job, workflow)

    def test_retired_workflows(self):
        # Issue 221 AC04 (owner decisions D-3, D-5, D-6): the legacy staging writer
        # and five dispatch-only probes are retired with a linked record.
        workflows = ROOT / ".github/workflows"
        record = (ROOT / "review/issue-221/retired-workflows.md").read_text()
        retired = (
            "site-staging.yml",
            "site-cause-fix-probe.yml",
            "site-gtk-native-probe.yml",
            "site-gtk-target-probe.yml",
            "site-browser-gate-probe.yml",
            "site-navigation-probe.yml",
        )
        for name in retired:
            self.assertFalse((workflows / name).exists(), name)
            self.assertFalse((workflows / (name[:-4] + ".yaml")).exists(), name)
            row = re.search(r"^\| `" + re.escape(name) + r"` \|.*$", record, re.M)
            self.assertIsNotNone(row, name)
            self.assertRegex(
                row.group(0), r"/blob/[0-9a-f]{40}/\.github/workflows/" + re.escape(name), name
            )
            # site-staging.yml never ran as its own workflow; every probe did.
            if name != "site-staging.yml":
                self.assertRegex(row.group(0), r"/actions/runs/\d+\)", name)
        alias = re.compile(r"--branch(?:=|\s+)[\"']?staging(?![\w-])", re.I)
        writers = []
        for path in sorted(workflows.glob("*.y*ml")):
            text = path.read_text()
            for name in retired:
                self.assertNotIn(name, text, path.name)
            if alias.search(text):
                writers.append(path.name)
        # Issue 221 AC04 D-1: the main restage is the second writer, behind the same lock.
        self.assertEqual(writers, ["site-color-review.yml", "site-main-restage.yml"])
        for spelling in ("--branch staging", '--branch="staging"'):
            self.assertRegex("pages deploy p " + spelling, alias)
        self.assertNotRegex("pages deploy p --branch=staging-preview", alias)
        self.assertNotRegex((workflows / "site-checks.yml").read_text(), r"\n  staging:\n")
        # D-5: no row is dropped. Every test file keeps exactly one registry row
        # with at least one profile, and no row names a retired workflow.
        profiles = json.loads((ROOT / "tools/quality/test-profiles.json").read_text())
        rows = [row["path"] for row in profiles["tests"]]
        files = sorted(
            str(path.relative_to(ROOT))
            for pattern in ("*.test.cjs", "test_*.py")
            for path in (ROOT / "tests").glob(pattern)
        )
        self.assertEqual(sorted(rows), files)
        self.assertEqual(len(rows), len(set(rows)))
        for row in profiles["tests"]:
            self.assertTrue(row["profiles"], row["path"])
            for name in retired:
                self.assertNotIn(".github/workflows/" + name, row["inputs"], row["path"])

    def test_merge_drift(self):
        # Issue 221 AC04 (D-1, D-2, D-4, D-7): the main restage decision and trust,
        # attested eligibility records, and the production/content-baseline readers.
        self.assert_passed(
            run_node_modules(
                "issue221",
                [
                    "tests/main-restage.test.cjs",
                    "tests/staging.test.cjs",
                    "tests/review-flow.test.cjs",
                ],
            )
        )
        workflow = (ROOT / ".github/workflows/site-main-restage.yml").read_text()
        self.assertIn("workflows: [Accepted staging merge identity]", workflow)
        self.assertIn("group: site-main-restage-run-${{ github.run_id }}", workflow)
        self.assertIn("group: site-main-restage-${{ needs.resolve.outputs.main }}", workflow)
        self.assertEqual(workflow.count("id-token: write"), 1)
        merge = (ROOT / ".github/workflows/site-staging-merge.yml").read_text()
        self.assertIn("identityReport(", merge)
        policy = (ROOT / "tools/release/staging-policy.cjs").read_text()
        self.assertIn("[staging.treeDiffers, staging.mergedUnstaged].includes(error.code)", policy)
        candidate = (ROOT / ".github/workflows/site-release-candidate.yml").read_text()
        self.assertIn("--accepted-record quality-reports/staging-authentication.json", candidate)
        self.assertIn("attestations: read", candidate)

    def test_automatic_production(self):
        # Issue 221 AC05 (rights option (b), design v3.1): commit-independent rights
        # coverage, the owner acceptance on the rights issue, the planner and the
        # automatic candidate and production routes behind their kill switch.
        self.assert_passed(
            run_node_modules(
                "issue221",
                [
                    "tests/release-coverage.test.cjs",
                    "tests/release-acceptance.test.cjs",
                    "tests/release-auto.test.cjs",
                    "tests/content-delivery.test.cjs",
                ],
            )
        )
        candidate = (ROOT / ".github/workflows/site-release-candidate.yml").read_text()
        self.assertIn("workflows: [Site main restage]", candidate)
        self.assertIn("vars.SITE_PRODUCTION_AUTO_ENABLED == 'true'", candidate)
        self.assertIn("candidateRights(", candidate)
        production = (ROOT / ".github/workflows/site-production.yml").read_text()
        self.assertIn("workflows: [Frozen production candidate]", production)
        self.assertIn("productionPlan(", production)
        self.assertIn("beforeDeploy(", production)
        self.assertIn(
            "group: ${{ github.event_name == 'workflow_run' && 'site-production-auto-wait'",
            production,
        )
        agents = (ROOT / "AGENTS.md").read_text()
        self.assertIn("rights-coverage acceptance or revocation comment", agents)

    def test_base_binding(self):
        # Issue 221 AC04: PR and main-owned jobs bind to the single merge-base with
        # main; criss-cross history fails closed; later staging phases accept a
        # controller that is protected main history.
        self.assert_passed(
            run_node_modules(
                "issue221", ["tests/main-restage.test.cjs", "tests/content-baseline.test.cjs"]
            )
        )
        checks = (ROOT / ".github/workflows/site-checks.yml").read_text()
        self.assertEqual(
            checks.count('bases="$(git merge-base --all "$PR_BASE_SHA" "$SITE_CANDIDATE_SHA")"'), 2
        )
        self.assertNotIn("SITE_BASE_SHA: ${{ github.event.pull_request.base.sha }}", checks)
        guide = (ROOT / "tools/check_ri_ci.py").read_text()
        self.assertIn('single_merge_base(root, event["base"]["sha"], head)', guide)
        self.assert_single_merge_base()
        review = (ROOT / ".github/workflows/site-color-review.yml").read_text()
        self.assertIn("target.base=singleMergeBase(", review)
        self.assertIn("execFileSync('git',['merge-base','--all',a,b]", review)
        self.assertEqual(review.count("await flow.controllerInHistory("), 2)

    def assert_single_merge_base(self):
        import importlib.util
        import os
        import tempfile

        spec = importlib.util.spec_from_file_location("check_ri_ci", ROOT / "tools/check_ri_ci.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        with tempfile.TemporaryDirectory() as root:
            env = {
                **os.environ,
                "GIT_AUTHOR_NAME": "t",
                "GIT_AUTHOR_EMAIL": "t@e",
                "GIT_COMMITTER_NAME": "t",
                "GIT_COMMITTER_EMAIL": "t@e",
            }

            def git(*args):
                return subprocess.check_output(
                    ["git", "-C", root, *args], text=True, env=env
                ).strip()

            def commit(name):
                Path(root, name).write_text(name)
                git("add", name)
                git("commit", "-q", "-m", name)
                return git("rev-parse", "HEAD")

            git("init", "-q", "-b", "main")
            base = commit("base")
            git("checkout", "-q", "-b", "pr")
            head = commit("pr")
            git("checkout", "-q", "main")
            ahead = commit("later")
            self.assertEqual(module.single_merge_base(root, ahead, head), base)
            git("checkout", "-q", "-b", "a", base)
            a1 = commit("a1")
            git("checkout", "-q", "-b", "b", base)
            b1 = commit("b1")
            git("checkout", "-q", "a")
            git("merge", "-q", "--no-edit", b1)
            a2 = git("rev-parse", "HEAD")
            git("checkout", "-q", "b")
            git("merge", "-q", "--no-edit", a1)
            b2 = git("rev-parse", "HEAD")
            with self.assertRaisesRegex(ValueError, "2 merge-bases"):
                module.single_merge_base(root, a2, b2)

    def test_workflows_parse_without_comment_truncation(self):
        # Issue 221 iteration 4: an unquoted " #" inside a GitHub expression is a
        # YAML comment, which made change-admission.yml invalid on GitHub.
        for path in sorted((ROOT / ".github/workflows").glob("*.yml")):
            for number, line in enumerate(path.read_text().splitlines(), 1):
                match = re.match(r"^\s*(?:- )?[\w.-]+:\s+(\S.*)$", line)
                if match and "${{" in match.group(1) and " #" in match.group(1):
                    self.assertIn(match.group(1)[0], "\"'|>", f"{path.name}:{number}")
        try:
            import yaml
        except ImportError:
            return
        workflow = yaml.safe_load((ROOT / ".github/workflows/change-admission.yml").read_text())
        group = workflow["concurrency"]["group"]
        self.assertTrue(group.endswith("|| github.run_id }}"), group)
        for term in (
            "github.event.workflow_run.conclusion != 'skipped'",
            "github.event.workflow_run.triggering_actor.login == github.repository_owner",
            "github.event.workflow_run.event != 'pull_request'",
        ):
            self.assertIn(term, group)

    def test_secretless_output_jobs(self):
        for name in ("change-admission.yml", "site-staging-merge.yml"):
            workflow = (ROOT / ".github/workflows" / name).read_text()
            job = re.search(r"^  output:\n(.*?)^  [a-z-]+:\n", workflow, re.M | re.S).group(1)
            self.assertIn("permissions:\n      contents: read\n", job, name)
            self.assertNotRegex(job, r"secrets\.|environment:|: write", name)
            self.assertIn("persist-credentials: false", job, name)
            self.assertIn("timeout 780", job, name)
            self.assertIn("summary \"$report\" >> \"$GITHUB_STEP_SUMMARY\"", job, name)
            self.assertIn('reason="selection timed out"', job, name)
            self.assertRegex(job, r'output-digest\.cjs"? failed --base', name)
            # The compared build encodes article media with the pinned Pillow.
            self.assertIn("actions/setup-python@", job, name)
            self.assertIn("web-media.py --requirement", job, name)
            self.assertIn("SITE_MEDIA_PYTHON: ${{ runner.temp }}/media-venv/bin/python", job, name)
        self.assertIn(
            "SITE_MEDIA_PYTHON: process.env.SITE_MEDIA_PYTHON",
            (ROOT / "tools/quality/output-digest.cjs").read_text(),
        )


if __name__ == "__main__":
    unittest.main()
