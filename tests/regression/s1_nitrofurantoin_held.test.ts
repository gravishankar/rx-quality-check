/**
 * Stage 1 reassessment finding S1-2: nitrofurantoin is HELD (catalog status INACTIVE; not activated —
 * distinct from a policy EXCLUDED decision) until its formulation representation is resolved.
 * Real data: FDA NDC Directory listing 0185-0122 (Sandoz, nitrofurantoin monohydrate/macrocrystals
 * capsule; active_ingredients copied from the openFDA response recorded 2026-11-14) and recall notice
 * D-0257-2019 (product description excerpt, openFDA enforcement).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { directoryProductFrom, identityFromProduct } from '../../mobile/src/rules/identity.ts';
import { compareAttributes } from '../../mobile/src/rules/recallRecord.ts';

const LISTING = { product_ndc: '0185-0122', generic_name: 'Nitrofurantoin (monohydrate/macrocrystals)', dosage_form: 'CAPSULE', route: ['ORAL'], product_type: 'HUMAN PRESCRIPTION DRUG', labeler_name: 'Sandoz Inc', active_ingredients: [{ name: 'NITROFURANTOIN MONOHYDRATE', strength: '75 mg/1' }, { name: 'NITROFURANTOIN', strength: '25 mg/1' }], packaging: [{ package_ndc: '0185-0122-01', description: '100 CAPSULE in 1 BOTTLE (0185-0122-01)' }] };

test('S1-2 nitrofurantoin is held in the proposal (INACTIVE, last stage) — never in a batch catalog', () => {
  const p = JSON.parse(readFileSync('data/proposals/drug_catalog_0.3.0-proposed.json', 'utf8'));
  const d = p.drugs.find((x: { id: string }) => x.id === 'nitrofurantoin');
  assert.equal(d.status, 'INACTIVE');
  assert.match(d.notes, /INACTIVE: HELD/);
  const st = JSON.parse(readFileSync('data/proposals/activation_stages.json', 'utf8')).find((x: { drug_id: string }) => x.drug_id === 'nitrofurantoin');
  assert.equal(st.stage, 4);
  const batch = JSON.parse(readFileSync('data/proposals/drug_catalog_0.2.1-stage1a-proposed.json', 'utf8'));
  assert.ok(!batch.drugs.some((x: { id: string }) => x.id === 'nitrofurantoin'));
});

test('S1-2 known gap (why it is held): the FDA listing yields two components of one ingredient, and a 100 mg notice reads as a different strength', () => {
  const id = identityFromProduct(directoryProductFrom(LISTING as never), '0185-0122-01', null);
  assert.deepEqual(id.ingredients.map((i) => [i.name, i.strength?.value]), [['nitrofurantoin', 75], ['nitrofurantoin', 25]]);
  const c = compareAttributes(id, 'Nitrofurantoin Capsules, USP (Monohydrate/Macrocrystals) 100 mg, packaged in a) 100-capsule bottles');
  // When the representation is fixed (one ingredient, 100 mg total, formulation distinguished from
  // macrocrystals-only), this assertion must change — and nitrofurantoin may then be reconsidered.
  assert.ok(c.differences.includes('STRENGTH_DIFFERS'), JSON.stringify(c));
});
