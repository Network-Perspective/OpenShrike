import {describe, expect, it} from 'vitest';
import {
  buildFallbackReviewReport,
  buildReviewPrompt,
  createReviewReportFromSynthesisPayload
} from '../src/lib/review.js';
import type {ScanReport} from '../src/lib/types.js';

describe('review artifacts', () => {
  it('merges synthesized findings that target the same inline location', () => {
    const report = makeReport();
    const review = createReviewReportFromSynthesisPayload({
      summary: 'Focus review on the remaining auth issue.',
      findings: [
        {
          title: 'Validate auth token input before use',
          severity: 'error',
          summary: 'The token should be normalized before the boolean guard runs.',
          check_ids: ['check-a'],
          evidence: ['src/auth.ts:12'],
          remediation: ['Trim the token before checking its length.'],
          comments: [
            {
              path: 'src/auth.ts',
              line: 12,
              body: 'Normalize the token before this boolean guard.'
            }
          ]
        },
        {
          title: 'Duplicate auth finding',
          severity: 'warning',
          summary: 'This is the same root cause reported by another check.',
          check_ids: ['check-b'],
          evidence: ['src/auth.ts:12'],
          remediation: ['Normalize the token once at the boundary.']
        }
      ]
    }, report);

    expect(review.findings).toHaveLength(1);
    expect(review.findings[0]).toMatchObject({
      severity: 'error',
      check_ids: ['check-a', 'check-b'],
      evidence: ['src/auth.ts:12'],
      remediation: [
        'Trim the token before checking its length.',
        'Normalize the token once at the boundary.'
      ]
    });
    expect(review.comments).toEqual([
      {
        finding_id: 'finding-1',
        path: 'src/auth.ts',
        line: 12,
        body: 'Normalize the token before this boolean guard.',
        severity: 'error',
        remediation: [
          'Trim the token before checking its length.',
          'Normalize the token once at the boundary.'
        ]
      }
    ]);
    expect(review.body).toContain('## OpenShrike Review');
    expect(review.body).toContain('Focus review on the remaining auth issue.');
    expect(review.body).toContain('`check-a`, `check-b`');
    expect(review.body).toContain('Remediations:');
    expect(review.body).toContain('   - Trim the token before checking its length.');
    expect(review.body).toContain('   - Normalize the token once at the boundary.');
  });

  it('builds a fallback review by grouping failing checks with identical evidence', () => {
    const review = buildFallbackReviewReport(makeReport());

    expect(review.summary.source_failed_checks).toBe(2);
    expect(review.summary.total_findings).toBe(1);
    expect(review.findings[0]).toMatchObject({
      title: 'Consolidated finding at src/auth.ts:12',
      check_ids: ['check-a', 'check-b'],
      evidence: ['src/auth.ts:12'],
      remediation: [
        'Trim the token before checking its length.',
        'Normalize the token once at the boundary.'
      ]
    });
    expect(review.comments[0]).toMatchObject({
      path: 'src/auth.ts',
      line: 12,
      remediation: [
        'Trim the token before checking its length.',
        'Normalize the token once at the boundary.'
      ]
    });
    expect(review.body).toContain('OpenShrike consolidated 2 failing checks into 1 actionable finding.');
    expect(review.body).toContain('Remediations:');
    expect(review.body).toContain('   - Normalize the token once at the boundary.');
  });

  it('builds a review prompt from the saved scan markdown snapshot', () => {
    const prompt = buildReviewPrompt('# OpenShrike Last Scan\n\n## Failing Checks\n\n### `check-a`');

    expect(prompt).toContain('Saved last-scan markdown:');
    expect(prompt).toContain('"findings": [');
    expect(prompt).toContain('"remediation": ["suggestion 1", "suggestion 2"]');
    expect(prompt).toContain('Merge duplicate or overlapping failures');
    expect(prompt).toContain('### `check-a`');
  });
});

function makeReport(): ScanReport {
  return {
    bundle_id: 'project-checks',
    policy_version: '2026-06-25',
    repo: {
      path: '/tmp/repo'
    },
    summary: {
      total_checks: 3,
      passed: 1,
      failed: 2,
      unknown: 0
    },
    checks: [
      {
        id: 'check-a',
        version: '0.1.0',
        status: 'fail',
        confidence: 'HIGH',
        evidence: ['src/auth.ts:12'],
        rationale: 'Normalize the auth token before the boolean guard runs.',
        remediation: ['Trim the token before checking its length.']
      },
      {
        id: 'check-b',
        version: '0.1.0',
        status: 'fail',
        confidence: 'MEDIUM',
        evidence: ['src/auth.ts:12'],
        rationale: 'The same auth guard still runs on unnormalized input.',
        remediation: ['Normalize the token once at the boundary.']
      },
      {
        id: 'check-c',
        version: '0.1.0',
        status: 'pass',
        confidence: 'HIGH',
        evidence: ['src/auth.ts:1'],
        rationale: 'The export name is still correct.',
        remediation: ['No action required.']
      }
    ]
  };
}
