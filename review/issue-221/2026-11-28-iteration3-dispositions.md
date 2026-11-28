Iteration 2 findings (reports in /tmp/review-out/iter2/{code,whitebox,exploratory,requirements}.md) and the author's claimed dispositions in ea724283..e7c0b243. Verify each; do not trust.
Fixed:
- W2-01 (Blocker) targets() filtered on pull_requests[].base.repo.full_name, absent in real workflow_run payloads: now matches base.repo.id (integer) against payload.repository.id, or base.repo.url; fixture uses the minimal shape; foreign and url-only cases tested.
- C2-01 full route needed PR-body edit / failed PR-event Staging admission blocked collect: collect no longer requires the site-color-review.yml PR-event "Staging admission" job (routes.slice(0,3) always); the staging run is verified directly; issuer posts Staging admission itself.
- C2-02/F2-05 auto_squash/auto_rebase: verifyOwnerMerge rejects any /^auto_[a-z]+_enabled$/ timeline event; tests for all three.
- W2-02/E2-01/F2-10 technical route kept on different/failed output: with a comparison, only row 5 (repository) or row 4 with an already repository route stay repository-only; rows 1-3 cancel the technical route. Without a report the existing route is kept (documented). Test added.
- W2-03 edition inputs: tools/site/edition*.cjs and site/content/production-social.json protected (controller group); tested.
- C2-06/E2-02/W2-10 inner timeout reported as failed without summary: new output-digest summary(report) and `summary REPORT` CLI written to GITHUB_STEP_SUMMARY on every report (equal/different/timed out/could not be built, digests, durations, reasons). Job-level timeout and failure lines kept.
- E2-03 owner visibility: the output job summary above. (Issuer App summary unchanged.)
- C2-04/E2-07/W2-11 concurrency: one group per PR, "Site staging PR #N" for PR runs, staging runs and retries.
- W2-05 validate()/summary/failure tests added; W2-12 static workflow assertions added in tests/test_issue221_acceptance.py.
- F2-02 AC01 unmapped obligations: listed as open in AC01 automated_scope; CI-RUN gate now asks for three real runs under 15 min and same-tree digest stability.
- F2-03 residual risk: CONTRIBUTING.md states it; new TRUST human gate on AC03.
- F2-04/C2-03/W2-09 no visible violation status: declared not implemented in AC03 automated_scope.
- F2-09 / code guide review: REPOSITORY-WORKFLOW (Keeping this guide current wording, diagram, examples table, strict note), SITE-STAGING (R2 header, edited-job paragraph, website row), SITE-CHECK-PROFILES (R2 execution selection: issue 221 route table paragraph, stale phrases) updated.
- E2-04 behind-main wording: guide now states strict stays on until AC04 and postmerge requires merged tree == admitted head tree.
Not changed, with rationale:
- C2-05 head not bound for staging/dispatch sources: the staging receipt binds the staged source to pr.head; dispatch is an owner retry at current head.
- C2-07 row-4 record allocates R-PYTHON to site-color-review#build: record only; execution is in site-checks. Deferred.
- C2-08 delivery-*.cjs allowlisted: candidate delivery code never runs in staging (staging uses main's controller), so staging would not test it; protected by admission and the owner merge.
- C2-09 no lower bound on issuer controller age: pre-existing; deferred.
- F2-06 navigation base.sha vs merge-base guide binding: latent while strict is on; prerequisite of AC04.
- E2-08 publishing toolchain lock / web-media.py: these feed the compared build, so the digest observes their effect.
- W2-06 real buildAt/compare tests and F05 build-twice: gated by CI-RUN.
- F2-01 guide record: written after this review from the Code reviewer's guide verdict.
