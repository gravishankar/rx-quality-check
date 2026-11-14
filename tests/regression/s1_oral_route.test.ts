/**
 * Stage 1 reassessment finding S1-3 (OD-35): without an NDC, a liquid's route can be established only by
 * explicit printed words on the label's drug-name or form field ("ORAL", "BY MOUTH", "FOR ORAL USE")
 * and the patient's confirmation of them. Missing or conflicting route words keep the uncertainty
 * (NEEDS_CLARIFICATION), and non-oral words are out of scope. Directions text (private) is never used.
 * Drug names and strengths are real; label texts are SYNTHETIC (format-only).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { routeEvidenceFromText } from '../../mobile/src/rules/doseForm.ts';
import { createRecallCheck } from '../../mobile/src/app/recallCheck.ts';
import { confirmationEvent, manualExtraction, screenFor } from '../../mobile/src/app/screens.ts';
import { presentNotAssessed } from '../../mobile/src/presentation/present.ts';
import { COPY } from '../../mobile/src/copy/en.ts';

const json = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const app = () =>
  createRecallCheck({
    transport: { get: async (u: string) => { throw new Error(`NETWORK (not expected before confirmation): ${u}`); } },
    now: () => '2026-11-14T12:00:00.000Z', sleep: async () => undefined,
    catalogJson: json('data/proposals/drug_catalog_0.3.0-proposed.json'), policyJson: json('data/exclusion_policy.json'), load: { allowUnapproved: true },
  });
const scan = (drugName: string, strength: string, form: string) => app().scan(manualExtraction({ ndc: '', drugName, strength, form, lot: '' }));

test('route evidence: printed oral words, non-oral words, conflicts and silence', () => {
  assert.deepEqual(routeEvidenceFromText('AZITHROMYCIN FOR ORAL SUSPENSION'), { routes: ['ORAL'], conflicting: false });
  assert.deepEqual(routeEvidenceFromText('ONDANSETRON ORAL SOLUTION'), { routes: ['ORAL'], conflicting: false });
  assert.deepEqual(routeEvidenceFromText('ONDANSETRON INJECTION'), { routes: ['PARENTERAL'], conflicting: false });
  assert.equal(routeEvidenceFromText('ONDANSETRON ORAL SOLUTION FOR INJECTION').conflicting, true);
  assert.deepEqual(routeEvidenceFromText('ONDANSETRON SOLUTION'), { routes: [], conflicting: false });
  assert.deepEqual(routeEvidenceFromText('CORAL TABLETS'), { routes: [], conflicting: false }, 'whole words only');
});

test('a liquid labelled ORAL: the printed route is used, and the patient must confirm it before any check', async () => {
  const r = await scan('ONDANSETRON ORAL SOLUTION', '4 MG/5 ML', 'SOLUTION');
  assert.equal(r.state.name, 'CONFIRM', `${r.state.name} ${JSON.stringify(r.state.ctx.exclusion)}`);
  assert.deepEqual(r.state.ctx.identity?.routes, ['ORAL']);
  assert.ok(r.state.ctx.requiredConfirmations.includes('route'), JSON.stringify(r.state.ctx.requiredConfirmations));
  const m = screenFor(r.state, { now: '2026-11-14T12:00:00.000Z', persistHistory: false });
  assert.ok(m.kind === 'CONFIRM' && m.items.some((i) => i.key === 'route'));
  // Confirming everything except the route does not start a check.
  if (m.kind === 'CONFIRM') {
    const keys = m.items.map((i) => i.key).filter((k) => k !== 'route');
    const notYet = await app().send(r.state, confirmationEvent(keys, null, m.askRelease ? 'IR' : null, null));
    assert.equal(notYet.state.name, 'CONFIRM');
  }
});

test('a liquid with no route words keeps the uncertainty (route unknown), with specific guidance', async () => {
  const r = await scan('ONDANSETRON', '4 MG/5 ML', 'SOLUTION');
  assert.equal(r.state.name, 'NEEDS_CLARIFICATION');
  const d = r.state.ctx.exclusion;
  assert.ok(d && d.decision === 'NEEDS_CLARIFICATION' && d.reason === 'ROUTE_UNKNOWN');
  if (d && d.decision === 'NEEDS_CLARIFICATION') assert.ok(presentNotAssessed(d).body.includes(COPY.notAssessed.routeUnknown));
});

test('conflicting printed routes keep the uncertainty (route conflicting)', async () => {
  const r = await scan('ONDANSETRON ORAL SOLUTION FOR INJECTION', '2 MG/ML', 'SOLUTION');
  assert.equal(r.state.name, 'NEEDS_CLARIFICATION');
  const d = r.state.ctx.exclusion;
  assert.ok(d && d.decision === 'NEEDS_CLARIFICATION' && d.reason === 'ROUTE_CONFLICTING', JSON.stringify(d));
  if (d && d.decision === 'NEEDS_CLARIFICATION') assert.ok(presentNotAssessed(d).body.includes(COPY.notAssessed.routeConflicting));
});

test('a printed non-oral route is out of scope, never checked as oral', async () => {
  const r = await scan('ONDANSETRON INJECTION', '2 MG/ML', 'SOLUTION');
  assert.equal(r.state.name, 'UNSUPPORTED', JSON.stringify(r.state.ctx.exclusion));
});

test('guard: tablets and capsules need no route words and get no extra route confirmation', async () => {
  const r = await scan('ONDANSETRON', '4 MG', 'TABLET');
  assert.equal(r.state.name, 'CONFIRM');
  assert.ok(!r.state.ctx.requiredConfirmations.includes('route'));
});
