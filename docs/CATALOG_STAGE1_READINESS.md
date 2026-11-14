# Extended catalog — reconciliation, Stage 1 gates and the smallest next batch

Recommendation for team review, updated 2026-11-14 with a reassessment of all 68 Stage 1 candidates on
the corrected engine (§3). **Nothing is activated**: `data/drug_catalog.json` (14 drugs, version 0.2.0)
is unchanged; the proposal is `data/proposals/drug_catalog_0.3.0-proposed.json` (status
`PROPOSED_PENDING_APPROVAL`). Prepared 2026-11-14 on branch `task-4h/correctness-findings`.

## 1. Reconciliation (checked by script against the data files)

| Set | Count | Where | Check |
|---|---|---|---|
| Current, in the app | 14 | `data/drug_catalog.json`, all ACTIVE | all 14 also in the proposal; none re-staged |
| Candidates | 130 | proposal ACTIVE minus the current 14 | equal to Stages 1–3 of `activation_stages.json` (68 + 40 + 22) |
| Held | 17 | proposal INACTIVE | equal to Stage 4 (17) |
| **Proposal total** | **161** | 14 + 130 + 17 | no duplicates; every staged drug is in the proposal |

"ACTIVE" in the proposal means "would be checked once the proposal is approved". It switches on
nothing in the app.

Why the 17 are held (from `activation_stages.json`, per drug):

| Reason | Drugs | Count | What clears it |
|---|---|---|---|
| Recall-search gap that F1 fixed; held until F1 was approved, then last stage | clopidogrel, escitalopram, citalopram, doxycycline, isosorbide mononitrate, dapagliflozin, hydroxyzine, sitagliptin, chlorhexidine, clindamycin, levocetirizine, pramipexole, ketorolac | 13 | F1 is now approved as a bounded correction, so the search gap no longer blocks them; they stay in Stage 4 (activated last) and need the same gates as Stage 1. Note: for 4 repackaged exemplars among them (escitalopram, levocetirizine, ketorolac, isosorbide mononitrate) OD-33 now turns a no-match into a possible match on recorded data |
| Route needs review (FDA lists a non-oral route for the example product) | tiotropium (oral + inhalation), lidocaine (oral + topical) | 2 | Route decision per product; stay inactive until then |
| Policy hold | digoxin (OD-32, narrow-therapeutic-index criterion) | 1 | OD-32 decision |
| Mixed-salt search gap remaining after F1 | dextroamphetamine/amphetamine | 1 | F3, independently validated |

## 2. Reassessment of the 68 Stage 1 candidates on the corrected engine

**Method.** Each candidate's exemplar FDA product was run through the app's own full path
(`createRecallCheck`: identity → exclusion → RxNav/DailyMed enrichment → confirmation → recall evidence
→ result screen), on engine ruleset 0.4.0 and query plan 2, with the proposed catalog, twice:
**with its NDC**, and **without an NDC** (name, strength and form only, as on many pharmacy labels).
The confirmation answered every item and stated the release type the catalog allows. No lot was entered.
All responses (openFDA, RxNav, DailyMed; 489 requests) were recorded on 2026-11-14 and the run replays
offline. Script: `scripts/catalog/stage1_reassess.ts`. Per-drug results: `data/proposals/stage1_reassessment.json`.

**Exemplars replaced (documented in `data/proposals/stage1_exemplar_overrides.json`).** The original
example product for 9 drugs was a liquid: azithromycin, alendronate, ibuprofen, ondansetron, levofloxacin,
dicyclomine, acyclovir, promethazine, dexamethasone. Without an NDC, a printed "SOLUTION" or "SUSPENSION"
does not establish the route, so the app correctly asked for clarification. For duloxetine it was a bulk
"drug for further processing", which the app correctly refuses. All 10 were rerun with finished
prescription tablets or capsules (original packager, route oral).

| Result | With NDC | Without NDC |
|---|---|---|
| Possible recall match | 28 | 52 |
| No matching recall found (qualified) | 39 | 14 |
| Could not be checked (identity not read) | 1 (icosapent ethyl) | 2 (icosapent ethyl, nitrofurantoin) |
| Search coverage complete and adequate, when checked | 67 of 67 | 66 of 66 |
| Unreadable recall records | 0 | 0 |
| Confirmed match | 0 (no lot entered) | 0 |

**Findings.**

| ID | Finding | Effect | Disposition |
|---|---|---|---|
| S1-1 | Multi-word ingredient names are not read: "ICOSAPENT ETHYL" (Stage 1) and "POTASSIUM CHLORIDE" (Stage 2) — the label reader finds no ingredient, even word for word | Those drugs cannot be checked at all (missing information) | **Defect** — fix with a failing test before either drug is activated; both excluded from any batch until then |
| S1-2 | Nitrofurantoin without an NDC: the strength "75 MG/25 MG" (monohydrate/macrocrystals) is not accepted for one ingredient | Missing information without an NDC; works with the NDC | Known gap (G9); excluded |
| S1-3 | Liquids without an NDC need route clarification | Patients with an oral solution/suspension and no NDC must clarify | Correct conservative behavior; whether "oral" printed on a label may establish the route is a team decision (proposed **OD-35**) |
| S1-4 | For 9 drugs a real FDA recall names the exemplar's own NDC (famotidine, ibuprofen, ciprofloxacin, valsartan, nitrofurantoin, fluconazole, valacyclovir, chlorthalidone, bumetanide) | The app surfaces each as a possible match (lot-specific, no lot entered) | Positive evidence that retrieval and matching work for those drugs |
| S1-5 | Without an NDC, same-strength notices from other manufacturers are possible matches (e.g. valsartan 11, finasteride 7) | False-positive burden on the patient (a pharmacist question) | By design (no NDC → manufacturer unknown); counted per drug for G6 |

## 3. Stage 1 gates

Stage 1 = 68 single-ingredient, oral tablet/capsule, single-release drugs; every FDA product matched;
not controlled; mostly oral.

| # | Gate | Status |
|---|---|---|
| G1 | Shared correctness findings resolved (independent review rounds 1–3) | **Met** — passed targeted re-review (head `0405eb6`); merged to `main` (PR #2) |
| G2 | Device verification of build 11 (V0–V12) | **Partly met** — phone-only checks passed (team-reported, session 1, no screenshots yet); computer (`adb`) checks untested: photo-cache and database files, backup, logs, networking; recents thumbnail visible (OD-21) |
| G3 | Recorded-data flow tests (entry → confirmation → result) for 10 Stage 1 drugs, with and without an NDC, including known-recall positives | **Half met** — 5 batch drugs in `tests/integration/stage1a_batch.test.ts` (both paths, two real positives); 5 more drugs and scanned (not typed) labels still to do |
| G4 | Pixel test with 3 synthetic labels of Stage 1 drugs | **Open** (needs G2's device session) |
| G5 | Team review of the Stage 1 rows (identity, form, route, release, exclusions) | **Open** |
| G6 | Patient-visible validation beyond directory matching: recall retrieval completeness, uncertainty wording, confirmation flow, false-positive burden | **Measured on recorded data** (§2) — team review of the burden (S1-5) needed |
| G7 | OD-32 (whether exclusion criteria widen, e.g. narrow-therapeutic-index drugs) — Stage 1 drugs that a widening could exclude must wait | **Open decision**; the batch below avoids drugs a widening is likely to touch |
| G8 | Catalog approval and version (OD-2): an approved catalog version for pilot builds; development builds may carry the proposal only as a labeled draft | **Open** |
| G9 | Nitrofurantoin naming/strength gap (S1-2) | **Open** for that drug only — excluded |
| G10 | Multi-word ingredient names not read (S1-1) | **Open** — defect; icosapent ethyl and potassium chloride excluded until fixed |
| G11 | Saved history (persistence) stays off; refill comparison and saved-medication recheck are separate MVP milestones | Not a Stage 1 gate; activation does not depend on persistence |

## 4. Recommended initial batch — catalog **0.2.1** (proposal, not activation)

**Exact proposed catalog:** `data/proposals/drug_catalog_0.2.1-stage1a-proposed.json`, version
**`0.2.1`**, status `PROPOSED_PENDING_APPROVAL`, `min_ruleset_version` **0.4.0** (the evidence depends on
the corrected engine). It is the current 0.2.0 catalog (14 drugs) plus 5 entries copied unchanged from
the reviewed proposal — 19 drugs, 20 ingredients. Validated with `config_validate.ts --catalog-file …
--test`: OK, precedence self-test 56/56. A pilot build (approved catalogs only) refuses it.

| Drug | Exemplar (NDC, labeler) | With NDC | Without NDC | Why in the first batch |
|---|---|---|---|---|
| valsartan | 0378-5807, Mylan | Possible match: **D-0315-2019, D-0324-2019** name this NDC (lot-specific); 136 other notices ruled out | Possible match (11 same-strength notices) | Real positive; 100% oral; no salt forms; high recall volume (138 notices) tests the search |
| chlorthalidone | 0378-0213, Mylan | Possible match: **D-889-2014** names this NDC (lot-specific) | Possible match (1) | Real positive; 100% oral; no salt forms; low burden |
| simvastatin | 0615-7992, Vangard (repackager, source verified) | No matching recall (41 ruled out) | Possible match (6) | Exercises the verified-repackager path; 100% oral; no salt forms |
| ezetimibe | 0904-7103, Major (repackager, source verified) | No matching recall (18 ruled out) | No matching recall (18 ruled out) | Clean negative on both paths |
| glimepiride | 0615-8332, Vangard (repackager, source verified) | No matching recall (21 ruled out) | Possible match (6) | Repackager path; 100% oral; no salt forms |

Changed from the earlier recommendation: spironolactone and finasteride are replaced by valsartan and
chlorthalidone, because the reassessment showed real recalls of the tested products that the app
surfaces — direct evidence the earlier five lacked.

**Before 0.2.1 may be switched on:** G2 (the `adb` checks), G3 (5 more drugs and scanned labels), G4
(Pixel test with 3 synthetic labels of batch drugs), G5 (team review of these 5 rows), G6 (team review of
the no-NDC burden), G8 (approval of 0.2.1). G7 (OD-32) does not touch these five.

## Previous recommendation (superseded 2026-11-14)

### Earlier five-drug batch (superseded)

Five Stage 1 drugs chosen for the least identity ambiguity and enough real recall notices to test both
matches and exclusions:

| Drug | 2023 Part D claims | FDA oral Rx products | Recall notices found by the app's search | Why |
|---|---|---|---|---|
| simvastatin | 15.9 M | 160 | 41 | No salt forms; 100% oral; the most recall notices of the five |
| spironolactone | 8.0 M | 182 | 11 | No salt forms; 100% oral |
| ezetimibe | 7.0 M | 42 | 18 | No salt forms; 100% oral; single ingredient (combinations are separate drugs) |
| finasteride | 6.9 M | 72 | 17 | No salt forms; 100% oral |
| glimepiride | 4.7 M | 105 | 21 | No salt forms; 100% oral |

Excluded from the first batch on purpose: hydrochlorothiazide (new `hctz` alias; most of its 128
notices are combination products — better as a second-batch alias test), drugs with several salt forms
(e.g. amoxicillin, azithromycin), drugs that are partly non-oral or also sold OTC (famotidine, ibuprofen,
ondansetron, ciprofloxacin), nitrofurantoin (G9), and drugs an OD-32 widening could plausibly affect
(e.g. amiodarone).

Before this batch is switched on: G2, G3 (these 5 plus 5 more Stage 1 drugs), G4, G5, G6, G8, and G7 for
any drug it touches. Coverage percentages remain estimates of potential reach, not measures of recall
accuracy or patient readiness.
