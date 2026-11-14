/**
 * Stage 1 reassessment finding S1-1: ingredient names of more than one word ("icosapent ethyl",
 * "potassium chloride", and the policy names "mycophenolic acid", "dabigatran etexilate",
 * "mycophenolate sodium") must be recognized on labels and in recall notices — without turning salt
 * words of other ingredients ("losartan potassium") into a separate ingredient, and without hiding a
 * combination partner. Ingredient names and strengths are real (RxNorm / FDA); label and notice texts are
 * SYNTHETIC (format-only).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readIngredientsFromText } from '../../mobile/src/rules/ingredients.ts';
import { identityFromPrintedFields } from '../../mobile/src/rules/identity.ts';
import { compareAttributes } from '../../mobile/src/rules/recallRecord.ts';
import { createRecallCheck } from '../../mobile/src/app/recallCheck.ts';
import { manualExtraction } from '../../mobile/src/app/screens.ts';
import type { MedicationIdentity } from '../../mobile/src/models/identity.ts';

const read = (t: string, names: string[], aliases: Record<string, string> = {}) => readIngredientsFromText(t, names, aliases);

test('S1-1 reader: a two-word ingredient name is found', () => {
  assert.deepEqual(read('ICOSAPENT ETHYL 1 G CAPSULE', ['icosapent ethyl']).found, ['icosapent ethyl']);
  assert.deepEqual(read('Potassium Chloride Extended-Release Tablets USP, 20 mEq', ['potassium chloride']).found, ['potassium chloride']);
});

test('S1-1 reader guard: a salt word of another ingredient is not read as a two-word ingredient', () => {
  const r = read('LOSARTAN POTASSIUM AND HYDROCHLOROTHIAZIDE TABLETS', ['losartan', 'hydrochlorothiazide', 'potassium chloride']);
  assert.deepEqual([...r.found].sort(), ['hydrochlorothiazide', 'losartan']);
  assert.equal(r.salts.losartan, 'potassium');
});

test('S1-1 reader: combination boundaries — a two-word ingredient with a partner is a combination', () => {
  const r = read('Potassium Chloride and Sodium Chloride Injection', ['potassium chloride']);
  assert.deepEqual(r.found, ['potassium chloride']);
  assert.ok(r.partners.length > 0, JSON.stringify(r));
  const two = read('Potassium Chloride / Icosapent Ethyl', ['potassium chloride', 'icosapent ethyl']);
  assert.deepEqual([...two.found].sort(), ['icosapent ethyl', 'potassium chloride']);
});

test('S1-1 reader: a two-word alias maps to its ingredient (SYNTHETIC alias)', () => {
  assert.deepEqual(read('POT CHLORIDE ER 10 MEQ TAB', ['potassium chloride'], { 'pot chloride': 'potassium chloride' }).found, ['potassium chloride']);
});

test('S1-1 label identification: a typed two-word ingredient is identified with its strength', () => {
  const r = identityFromPrintedFields({ drugName: 'ICOSAPENT ETHYL', strength: '1 G', doseForm: 'CAPSULE' }, ['icosapent ethyl', 'losartan'], null);
  assert.ok(r.ok, JSON.stringify(r));
  if (r.ok) assert.deepEqual(r.identity.ingredients.map((i) => [i.name, i.strength?.value, i.strength?.unit]), [['icosapent ethyl', 1000, 'MG']]);
});

test('S1-1 recall comparison: a notice naming the two-word ingredient is read (not "ingredient not in text")', () => {
  const id: MedicationIdentity = { level: 'CLINICAL_DRUG', productNdc: null, packageNdc: null, labelerName: null, ingredients: [{ name: 'icosapent ethyl', salt: null, rxcui: null, strength: { value: 1000, unit: 'MG', per: '1' } }], doseForm: 'CAPSULE', release: 'IR', routes: [], productType: null, pharmClassEpc: [], relatedSourceProductNdcs: [], lot: null };
  const c = compareAttributes(id, 'Icosapent Ethyl Capsules, 1 g, 120-count bottle');
  assert.ok(!c.unknowns.includes('INGREDIENT_NOT_IN_TEXT'), JSON.stringify(c));
  assert.ok(compareAttributes(id, 'Icosapent Ethyl Capsules, 0.5 g, 240-count bottle').differences.includes('STRENGTH_DIFFERS'));
});

// Full app path with the app's own configuration (current catalog and policy).
const cfgJson = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const app = (catalog = 'data/drug_catalog.json') =>
  createRecallCheck({ transport: { get: async (u: string) => { throw new Error(`no network in this test: ${u}`); } }, now: () => '2026-11-14T12:00:00.000Z', sleep: async () => undefined, catalogJson: cfgJson(catalog), policyJson: cfgJson('data/exclusion_policy.json'), load: { allowUnapproved: true } });

test('S1-1 excluded two-word policy names typed on a label are recognized and excluded (never "missing information")', async () => {
  for (const [name, strength, form] of [['MYCOPHENOLIC ACID', '360 MG', 'TABLET, DELAYED RELEASE'], ['MYCOPHENOLATE SODIUM', '180 MG', 'TABLET, DELAYED RELEASE'], ['DABIGATRAN ETEXILATE', '150 MG', 'CAPSULE']] as const) {
    const r = await app().scan(manualExtraction({ ndc: '', drugName: name, strength, form, lot: '' }));
    assert.equal(r.state.name, 'EXCLUDED', `${name}: ${r.state.name}`);
  }
});

test('S1-1 a supported two-word ingredient typed on a label reaches the eligibility decision (proposed catalog)', async () => {
  const r = await app('data/proposals/drug_catalog_0.3.0-proposed.json').scan(manualExtraction({ ndc: '', drugName: 'ICOSAPENT ETHYL', strength: '1 G', form: 'CAPSULE', lot: '' }));
  assert.notEqual(r.state.name, 'MISSING_INFORMATION', JSON.stringify(r.state.ctx.missing));
  assert.equal(r.state.ctx.exclusion?.decision, 'ELIGIBLE');
});
