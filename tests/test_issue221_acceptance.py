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


if __name__ == "__main__":
    unittest.main()
