/**
 * Stage 1 reassessment against the current (corrected) engine. Each Stage 1 candidate's exemplar FDA
 * product is run through the app's own full path (createRecallCheck: identity → exclusion → enrichment →
 * confirmation → recall evidence → result) twice:
 *   A. with its NDC (package NDC typed, plus name, strength and form);
 *   B. without an NDC (name, strength and form only — the no-NDC pharmacy-label path).
 * The proposed catalog (data/proposals/drug_catalog_0.3.0-proposed.json) and the current policy are used.
 * Every HTTP response is kept in a cassette: the first run records (live), later runs replay offline.
 *
 *   NODE_USE_ENV_PROXY=1 npx tsx scripts/catalog/stage1_reassess.ts [--record] [--only id,id] [--cassette path]
 * Writes build/catalog/stage1_reassess.json and prints one line per drug.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createRecallCheck } from '../../mobile/src/app/recallCheck.ts';
import { confirmationEvent, manualExtraction, screenFor } from '../../mobile/src/app/screens.ts';
import type { HttpTransport } from '../../mobile/src/services/transport.ts';
import type { OpenFdaNdcProduct } from '../../mobile/src/models/openfda.ts';
import type { WorkflowState } from '../../mobile/src/state/machine.ts';
import { liveTransport, loadCassette, saveCassette, type Cassette } from '../lib/cassette.ts';

const isMain = !!process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const RECORD_DEFAULT = isMain && process.argv.includes('--record');
const CASSETTE_DEFAULT = (isMain && arg('--cassette')) || 'build/catalog/stage1_cassette.json';
const CATALOG_DEFAULT = (isMain && arg('--catalog')) || 'data/proposals/drug_catalog_0.3.0-proposed.json';
const NOW = '2026-11-14T12:00:00.000Z';

const policyJson = JSON.parse(readFileSync('data/exclusion_policy.json', 'utf8'));
const stages = JSON.parse(readFileSync('data/proposals/activation_stages.json', 'utf8')) as { stage: number; rank: number; drug_id: string }[];
const overrides = (existsSync('data/proposals/stage1_exemplar_overrides.json') ? JSON.parse(readFileSync('data/proposals/stage1_exemplar_overrides.json', 'utf8')).overrides : {}) as Record<string, string>;
const appCheck = JSON.parse(readFileSync('data/proposals/extended_drug_list_app_check.json', 'utf8')) as { drug_id: string | null; exemplar?: string }[];

/** Record-or-replay: serve recorded answers; fetch (and record) only what is missing, when recording. */
function cassetteTransport(c: Cassette, RECORD: boolean): HttpTransport & { live: number } {
  const live = liveTransport();
  const t = {
    live: 0,
    async get(url: string, opts?: unknown) {
      const e = c.entries[url];
      if (e) return { status: e.status, headers: e.headers, bodyText: e.bodyText };
      if (!RECORD) throw new Error(`not recorded: ${url}`);
      t.live += 1;
      const r = await live.get(url, opts as never);
      c.entries[url] = { ...r, capturedAt: new Date().toISOString() };
      return r;
    },
  };
  return t;
}

const strengthText = (s: string) => s.replace(/\/1$/, '').replace(/\s*\/\s*1\s*$/, '').toUpperCase();

function summarize(s: WorkflowState) {
  const c = s.ctx;
  const f = c.finding;
  const view = screenFor(s, { now: NOW, persistHistory: false });
  return {
    state: s.name,
    finding: f?.finding ?? null,
    category: view.kind === 'RESULT' ? view.view.category : view.kind,
    counts: f ? { confirmed: f.confirmed.length, potential: f.potential.length, unresolved: f.unresolved.length, notApplicable: f.notApplicable.length } : null,
    potentialReasons: f ? [...new Set(f.potential.flatMap((r) => r.reasons))].sort() : [],
    potentialRecords: f ? f.potential.map((r) => `${r.recallNumber} ${r.reasons.join(',')}`) : [],
    coverageComplete: f?.coverage.complete ?? null,
    searchAdequate: f?.coverage.searchAdequate ?? null,
    queryPlanVersion: f?.coverage.queryPlanVersion ?? null,
    datasetLastUpdated: f?.coverage.datasetLastUpdated ?? null,
    limitations: f ? f.limitations.filter((l) => !['ABSENCE_IS_NOT_SAFETY', 'FDA_DATA_MAY_BE_INCOMPLETE_OR_DELAYED', 'FREE_TEXT_PARSED_CONSERVATIVELY', 'REPACKAGED_PRODUCTS_MAY_NOT_NAME_YOUR_NDC', 'TEXT_QUERY_MAY_MISS_ABBREVIATIONS'].includes(l)) : [],
    identityLevel: c.identity?.level ?? null,
    sourceProductStatus: c.identity?.sourceProductStatus ?? null,
    exclusion: c.exclusion ? `${c.exclusion.decision}${'reason' in c.exclusion ? `:${c.exclusion.reason}` : ''}` : null,
    textSearch: c.bundle?.plan.queries.find((q) => q.kind === 'INGREDIENT_TEXT')?.search ?? null,
    missing: c.missing,
    lastFailure: c.lastFailure ?? null,
  };
}

async function runPath(catalogJson: unknown, transport: HttpTransport, entry: { ndc: string; drugName: string; strength: string; form: string }, release: 'IR' | 'ER' | 'DR') {
  const app = createRecallCheck({ transport, now: () => NOW, sleep: async () => undefined, catalogJson, policyJson, load: { allowUnapproved: true } });
  let r = await app.scan(manualExtraction({ ...entry, lot: '' }));
  const confirmScreen = r.state.name === 'CONFIRM' ? screenFor(r.state, { now: NOW, persistHistory: false }) : null;
  let askedRelease = false;
  if (confirmScreen && confirmScreen.kind === 'CONFIRM') {
    askedRelease = confirmScreen.askRelease;
    // The patient confirms every item; the release type is stated from the label (Stage 1 drugs have one).
    r = await app.send(r.state, confirmationEvent(confirmScreen.items.map((i) => i.key), null, confirmScreen.askRelease ? release : null, null));
  }
  return { ...summarize(r.state), askedRelease, noNdcNotice: confirmScreen?.kind === 'CONFIRM' ? confirmScreen.noNdc : null };
}

export async function runStage1Reassessment(only?: string[], o: { catalog?: string; cassette?: string; record?: boolean } = {}) {
  const CASSETTE = o.cassette ?? CASSETTE_DEFAULT;
  const RECORD = o.record ?? RECORD_DEFAULT;
  const catalogJson = JSON.parse(readFileSync(o.catalog ?? CATALOG_DEFAULT, 'utf8'));
  const cassette: Cassette = existsSync(CASSETTE) ? loadCassette(CASSETTE) : { _fixture: { source: 'openFDA, RxNav and DailyMed, live HTTPS (scripts/catalog/stage1_reassess.ts --record)', capturedAt: new Date().toISOString(), note: 'Stage 1 reassessment, proposed catalog 0.3.0' }, entries: {} };
  const transport = cassetteTransport(cassette, RECORD);
  const drugs = new Map((catalogJson.drugs as { id: string; restrictions?: { release_types?: string[] } }[]).map((d) => [d.id, d]));
  const rows = [];
  for (const s of stages.filter((x) => x.stage === 1 && (!only || only.includes(x.drug_id)))) {
    const original = appCheck.find((a) => a.drug_id === s.drug_id)?.exemplar;
    const product = overrides[s.drug_id] ?? original;
    if (!product) { rows.push({ drug_id: s.drug_id, rank: s.rank, error: 'no exemplar' }); continue; }
    const url = `https://api.fda.gov/drug/ndc.json?search=${encodeURIComponent(`product_ndc:"${product}"`)}&limit=1`;
    const res = await transport.get(url);
    const rec = (JSON.parse(res.bodyText) as { results?: OpenFdaNdcProduct[] }).results?.[0];
    if (!rec) { rows.push({ drug_id: s.drug_id, rank: s.rank, error: `exemplar ${product} not found` }); continue; }
    const pkg = rec.packaging?.[0]?.package_ndc ?? '';
    const strength = (rec.active_ingredients ?? []).map((a) => strengthText(a.strength ?? '')).join('/');
    const release = (drugs.get(s.drug_id)?.restrictions?.release_types?.[0] as 'IR' | 'ER' | 'DR' | undefined) ?? 'IR';
    const label = { drugName: (rec.generic_name ?? '').toUpperCase(), strength, form: (rec.dosage_form ?? '').toUpperCase() };
    const withNdc = await runPath(catalogJson, transport, { ndc: pkg, ...label }, release);
    const noNdc = await runPath(catalogJson, transport, { ndc: '', ...label }, release);
    const row = { drug_id: s.drug_id, rank: s.rank, exemplarOverridden: overrides[s.drug_id] ? { from: original, to: product } : null, exemplar: { product_ndc: rec.product_ndc, package_ndc: pkg, labeler: rec.labeler_name, isOriginalPackager: (rec.openfda as { is_original_packager?: boolean[] } | undefined)?.is_original_packager?.[0] ?? null, label }, withNdc, noNdc };
    rows.push(row);
    if (isMain) console.log(`${s.rank} ${s.drug_id} [${rec.product_ndc} ${rec.labeler_name}] NDC: ${withNdc.state}/${withNdc.category} ${JSON.stringify(withNdc.counts)} src=${withNdc.sourceProductStatus} | no-NDC: ${noNdc.state}/${noNdc.category} ${JSON.stringify(noNdc.counts)}`);
    if (RECORD) saveCassette(CASSETTE, cassette);
  }
  return { rows, liveRequests: transport.live };
}

if (isMain) {
  mkdirSync('build/catalog', { recursive: true });
  const only = arg('--only')?.split(',');
  const out = await runStage1Reassessment(only, {});
  writeFileSync('build/catalog/stage1_reassess.json', JSON.stringify({ generatedAt: new Date().toISOString(), evaluatedAt: NOW, ...out }, null, 1));
  console.log(`live requests this run: ${out.liveRequests}`);
}
