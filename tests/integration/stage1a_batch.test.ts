/**
 * Proposed Stage 1a batch (catalog 0.2.1, NOT active): each drug's real exemplar product through the
 * app's full path (createRecallCheck) with and without its NDC, on REAL recorded responses
 * (tests/fixtures/stage1a/cassette.json; openFDA, RxNav, DailyMed, recorded 2026-11-14). Offline replay;
 * an unrecorded request fails the test. Gate G3 evidence for these five drugs.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runStage1Reassessment } from '../../scripts/catalog/stage1_reassess.ts';

const BATCH = ['valsartan', 'chlorthalidone', 'simvastatin', 'ezetimibe', 'glimepiride'];
const { rows } = await runStage1Reassessment(BATCH, {
  catalog: 'data/proposals/drug_catalog_0.2.1-stage1a-proposed.json',
  cassette: 'tests/fixtures/stage1a/cassette.json',
  record: false,
});
const row = (id: string) => (rows as { drug_id: string }[]).find((r) => r.drug_id === id) as any;

test('batch catalog 0.2.1 is a proposal: not the app catalog, requires ruleset 0.4.0', () => {
  const batch = JSON.parse(readFileSync('data/proposals/drug_catalog_0.2.1-stage1a-proposed.json', 'utf8'));
  const app = JSON.parse(readFileSync('data/drug_catalog.json', 'utf8'));
  assert.equal(batch.status, 'PROPOSED_PENDING_APPROVAL');
  assert.equal(batch.compatibility.min_ruleset_version, '0.4.0');
  assert.equal(app.drugs.length, 14, 'the app catalog is unchanged');
  for (const id of BATCH) assert.ok(!app.drugs.some((d: { id: string }) => d.id === id), `${id} is not active`);
});

test('every batch drug completes both paths (with NDC and without) with complete, adequate search coverage', () => {
  for (const id of BATCH) {
    const r = row(id);
    for (const path of ['withNdc', 'noNdc'] as const) {
      const p = r[path];
      assert.equal(p.state, 'EXPLAIN', `${id} ${path}: ${p.state}`);
      assert.equal(p.exclusion, 'ELIGIBLE', `${id} ${path}`);
      assert.equal(p.coverageComplete, true, `${id} ${path}`);
      assert.equal(p.searchAdequate, true, `${id} ${path}`);
      assert.equal(p.counts.unresolved, 0, `${id} ${path}`);
      assert.equal(p.counts.confirmed, 0, `${id} ${path}: no lot entered, so never confirmed`);
    }
    assert.equal(r.withNdc.identityLevel, 'PRODUCT', id);
    assert.equal(r.noNdc.identityLevel, 'CLINICAL_DRUG', id);
    assert.equal(r.noNdc.noNdcNotice, true, `${id}: the no-NDC explanation is shown`);
  }
});

test('real positives: recalls that name the exemplar product NDC are surfaced as possible matches (lot-specific)', () => {
  assert.deepEqual(row('valsartan').withNdc.potentialRecords, ['D-0315-2019 TEXT_NDC_MATCHES_PRODUCT,LOT_REQUIRED', 'D-0324-2019 TEXT_NDC_MATCHES_PRODUCT,LOT_REQUIRED']);
  assert.deepEqual(row('chlorthalidone').withNdc.potentialRecords, ['D-889-2014 TEXT_NDC_MATCHES_PRODUCT,LOT_REQUIRED']);
});

test('negatives with the NDC: every notice ruled out with stated evidence → qualified no-match', () => {
  for (const id of ['simvastatin', 'ezetimibe', 'glimepiride']) {
    assert.equal(row(id).withNdc.finding, 'NO_MATCH_FOUND', id);
    assert.equal(row(id).withNdc.counts.potential, 0, id);
  }
});

test('without an NDC, same-strength notices from any manufacturer stay possible (never fewer than with the NDC)', () => {
  for (const id of BATCH) {
    const r = row(id);
    assert.ok(r.noNdc.counts.potential >= r.withNdc.counts.potential, id);
    if (r.noNdc.counts.potential === 0) assert.equal(r.noNdc.finding, 'NO_MATCH_FOUND', id);
  }
  assert.equal(row('valsartan').noNdc.counts.potential, 11);
  assert.equal(row('ezetimibe').noNdc.counts.potential, 0);
});
