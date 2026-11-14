# Extended catalog — reconciliation, Stage 1 gates and the smallest next batch

Recommendation for team review, updated 2026-11-14. **Nothing is activated**: `data/drug_catalog.json`
(14 drugs, version 0.2.0) is unchanged. The full proposal is
`data/proposals/drug_catalog_0.3.0-proposed.json`; the proposed first batch is catalog **0.2.1** (§4).
Both are `PROPOSED_PENDING_APPROVAL`. Branch `task-4i/stage1-reassessment` (local, not pushed).

Terms used here: **held** = in the proposal but INACTIVE (not checked) until a named issue is resolved;
**excluded** = the exclusion policy's decision that the app never checks a medication. They are different.

## 1. Reconciliation (checked by script against the data files)

| Set | Count | Where | Check |
|---|---|---|---|
| Current, in the app | 14 | `data/drug_catalog.json`, all ACTIVE | all 14 also in the proposal; none re-staged |
| Candidates | 129 | proposal ACTIVE minus the current 14 | equal to Stages 1–3 of `activation_stages.json` (67 + 40 + 22) |
| Held | 18 | proposal INACTIVE | equal to Stage 4 (18) |
| **Proposal total** | **161** | 14 + 129 + 18 | no duplicates; every staged drug is in the proposal |

Change on 2026-11-14: nitrofurantoin moved from Stage 1 to held (S1-2), so 130 → 129 candidates and
17 → 18 held. "ACTIVE" in the proposal means "would be checked once the proposal is approved"; it switches
on nothing in the app.

Why the 18 are held (from `activation_stages.json`, per drug):

| Reason | Drugs | Count | What clears it |
|---|---|---|---|
| Recall-search gap that F1 fixed; held until F1 was approved, then last stage | clopidogrel, escitalopram, citalopram, doxycycline, isosorbide mononitrate, dapagliflozin, hydroxyzine, sitagliptin, chlorhexidine, clindamycin, levocetirizine, pramipexole, ketorolac | 13 | F1 is approved as a bounded correction, so the search gap no longer blocks them; they stay in Stage 4 and need the same gates as Stage 1. For 4 repackaged exemplars among them OD-33 turns a no-match into a possible match on recorded data |
| Route needs review (FDA lists a non-oral route for the example product) | tiotropium (oral + inhalation), lidocaine (oral + topical) | 2 | Route decision per product |
| Policy hold | digoxin (OD-32, narrow-therapeutic-index criterion) | 1 | OD-32 decision |
| Mixed-salt search gap remaining after F1 | dextroamphetamine/amphetamine | 1 | F3, independently validated |
| Formulation representation unresolved (S1-2) | nitrofurantoin | 1 | Representation fix (one ingredient, total strength, formulation distinguished), with tests |

## 2. Reassessment on the corrected engine — scope and limits

**What was done.** For each of the 68 Stage 1 drugs (67 after nitrofurantoin was held), **one exemplar
product** was run through the app's full path (`createRecallCheck`: identity → exclusion → RxNav/DailyMed
enrichment → confirmation → recall evidence → result screen) through **two input paths**: with its NDC,
and without an NDC (name, strength and form only, as on many pharmacy labels). Engine ruleset 0.4.0,
query plan 2, proposed catalog, policy 0.2.0-draft. The confirmation answered every item and stated the
release type the catalog allows. No lot was entered. All responses (openFDA, RxNav, DailyMed; 493
requests) were recorded on 2026-11-14 and the run replays offline. Script:
`scripts/catalog/stage1_reassess.ts`; results: `data/proposals/stage1_reassessment.json`.

It is **one product per drug**, not a test of each drug. It shows that the app's path works end to end for
that product and that drug's recall notices, not that every product of the drug is handled correctly.

**Exemplars replaced** (`data/proposals/stage1_exemplar_overrides.json`): 9 original exemplars were
liquids (without an NDC their route was unknown, correctly) and 1 was a bulk "drug for further
processing" (correctly refused); all 10 were rerun with finished prescription tablets or capsules.

| Result (all 68 assessed, after the S1-1 fix) | With NDC | Without NDC |
|---|---|---|
| Possible recall match | 28 | 53 |
| No matching recall found (qualified) | 40 | 14 |
| Could not be checked | 0 | 1 (nitrofurantoin — now held, S1-2) |
| Query plan completed (below) | 68 of 68 | 67 of 67 checked |
| Unreadable recall records | 0 | 0 |
| Confirmed match | 0 (no lot entered) | 0 |

(Icosapent ethyl could not be checked on either path before the S1-1 fix; it now is.)

**Completed query plan is not proven completeness.** "Query plan completed" means: every planned search
(ingredient name OR reviewed aliases; product NDC; verified source NDCs) ran to its last page with
consistent totals, every listed name and alias was searched, and the positive control passed. It does
**not** prove that every relevant recall was found. openFDA's free-text search finds only notices
containing the searched words, so notices that misspell the ingredient (seen: "Macrycrystals" in
D-1722-2019), use an unreviewed abbreviation or a brand name only, or are missing or delayed in FDA's
data are not found. Recall-search completeness was not measured; the 9 real positives (S1-4) show that
retrieval works for those products, not that nothing was missed.

**Untested dimensions** (per drug in `data/proposals/stage1_untested_dimensions.json`, from FDA's NDC
Directory, oral finished prescription single-ingredient products):

| Dimension | Tested | Not tested |
|---|---|---|
| Strengths | 1 per drug | median 4 strengths per drug listed (up to 13, dexamethasone); every other strength untested |
| Dose forms | 1 per drug (tablet or capsule) | 53 of 68 drugs have more than one listed form (e.g. film-coated tablets, solutions, suspensions); the others untested — liquids now depend on OD-35 and the S1-3 route handling |
| Release types | 1 per drug | Stage 1 drugs have a single release type by selection; ER/DR distinctions untested here |
| Source relationships | exemplar's own: 52 original packager (no source needed), 15 repackager with a **verified** source, 1 not checked | Partial, unavailable and unresolved source chains (OD-33 paths) are not exercised per drug; they are covered by engine tests only. Of the listed products, many are not flagged as original packager (e.g. simvastatin 113 of 160) |
| Lots | none entered | lot-specific confirmation and "not in the listed lots" untested per drug |
| Scanned labels | none (typed entry) | the scanner path for Stage 1 drugs is untested (gate G3/G4) |

**Findings and dispositions.**

| ID | Finding | Disposition |
|---|---|---|
| S1-1 | Multi-word ingredient names were not read ("ICOSAPENT ETHYL", "POTASSIUM CHLORIDE"); a mineral compound after "and" was not a combination partner | **Fixed** (`92ab67a`), failing regressions first: supported and excluded (policy) names, aliases, combination boundaries, salt guard, label, recall comparison and app path |
| S1-2 | Nitrofurantoin: FDA lists two components of one ingredient (monohydrate 75 mg + macrocrystals 25 mg); labels and notices give the 100 mg total; macrocrystals-only and monohydrate/macrocrystals share totals | **Held** (`0850c16`); regression pins the hold and the gap |
| S1-3 | Liquids without an NDC: route unknown; a printed "INJECTION" was also only "unknown" | **Fixed** (`4cb8571`): printed "ORAL"/"BY MOUTH" on the name or form field gives an oral route that the patient must confirm; non-oral words → out of scope; conflicting words → clarification (route conflicting); none → route unknown. Liquids remain untested per drug; OD-35 records the decision |
| S1-4 | For 9 drugs a real FDA recall names the exemplar's own NDC | Evidence that retrieval and matching work for those products (not proof of completeness) |
| S1-5 | Without an NDC, same-strength notices from every manufacturer are possible matches | Patient burden — see below; a proposal, not a weakening |

### No-NDC possible matches: patient burden and a proposed summary

Without an NDC the app cannot tell which company made the medicine, so every notice for the same drug,
strength and form is a possible match. That is the correct evidence position, but it can be a lot to read.

**Valsartan 40 mg (no NDC):** 11 possible matches — 11 notices from 11 different companies (2013–2021):
6 still "Ongoing", 4 "Terminated", 1 "Completed"; most are the 2018–2019 valsartan impurity recalls. With
the NDC of the tested Mylan product, the same check shows 2 possible matches (D-0315-2019, D-0324-2019,
which name that NDC and depend on the lot) and rules the other 136 notices out.

Other drugs without an NDC: median 3 possible matches per drug where any; e.g. dexamethasone 18,
duloxetine 24, ibuprofen 9, finasteride 7.

**Proposed summary (team review; copy not implemented, result category unchanged — still "Possible
recall match", every notice still listed):**

> We found 11 FDA recall notices for valsartan 40 mg tablets from 11 different companies. Your label does
> not show which company made your medicine, so any of them might apply. 6 of these recalls are still
> listed as ongoing.
>
> **Next step:** ask your pharmacist which company made this fill, or for its NDC (the product number).
> Then check again with the NDC: we can then show only the notices for your product. Don't stop or
> change your medicine without talking to your pharmacist or prescriber.

The counts and statuses come from the evidence (no notice hidden or ranked); the summary only groups what
is shown. It must not say any notice "does not apply". To implement: copy in `mobile/src/copy/en.ts`, a
grouping in the presentation layer, claims tests, and a screen test.

## 3. Stage 1 gates

Stage 1 = 68 single-ingredient, oral tablet/capsule, single-release drugs; every FDA product matched;
not controlled; mostly oral.

| # | Gate | Status |
|---|---|---|
| G1 | Shared correctness findings resolved (independent review rounds 1–3) | **Met** — passed targeted re-review (head `0405eb6`); merged to `main` (PR #2) |
| G2 | Device verification of build 11 (V0–V12) | **Partly met** — phone-only checks: passed, user-reported (session 1); supporting artifacts missing (screenshots, device model / Android version / patch level, camera app, step-6 detail — see `docs/DEVICE_VERIFICATION_4H.md`); computer (`adb`) security checks **not performed** (photo-cache and database files, backup, logs, networking) — not passed; recents thumbnail visible (OD-21, known gap) |
| G3 | Recorded-data flow tests (entry → confirmation → result) for 10 Stage 1 drugs, with and without an NDC, including known-recall positives | **Half met** — 5 batch drugs in `tests/integration/stage1a_batch.test.ts` (both paths, two real positives); 5 more drugs and scanned (not typed) labels still to do |
| G4 | Pixel test with 3 synthetic labels of Stage 1 drugs | **Open** (needs G2's device session) |
| G5 | Team review of the Stage 1 rows (identity, form, route, release, exclusions) | **Open** |
| G6 | Patient-visible validation beyond directory matching: recall retrieval completeness, uncertainty wording, confirmation flow, false-positive burden | **Measured on recorded data** (§2) — team review of the burden (S1-5) needed |
| G7 | OD-32 (whether exclusion criteria widen, e.g. narrow-therapeutic-index drugs) — Stage 1 drugs that a widening could exclude must wait | **Open decision**; the batch below avoids drugs a widening is likely to touch |
| G8 | Catalog approval and version (OD-2): an approved catalog version for pilot builds; development builds may carry the proposal only as a labeled draft | **Open** |
| G9 | Nitrofurantoin formulation representation (S1-2) | **Open** — nitrofurantoin is **HELD** (status INACTIVE, stage 4; not a policy EXCLUDED decision) until the macrocrystal/monohydrate representation is resolved; pinned by `tests/regression/s1_nitrofurantoin_held.test.ts` |
| G10 | Multi-word ingredient names not read (S1-1) | **Fixed on this branch** (commit `92ab67a`, regressions in `tests/regression/s1_multiword_ingredients.test.ts`); needs independent review; icosapent ethyl now reaches eligibility on recorded data; potassium chloride is a stage 2 candidate (ER/IR release types) and was not reassessed here |
| G12 | Liquids without an NDC: route (S1-3, OD-35) | **Implemented on this branch** (commit `4cb8571`): printed ORAL / BY MOUTH words plus a required patient confirmation; missing route → ROUTE_UNKNOWN, conflicting → ROUTE_CONFLICTING (both NEEDS_CLARIFICATION); non-oral → UNSUPPORTED. Needs independent review; OD-35 approval pending |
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
the no-NDC burden, including the proposed valsartan summary), G8 (approval of 0.2.1), and independent
review of the S1-1 and S1-3 changes this branch makes (G10, G12). G7 (OD-32) does not touch these five; G9
(nitrofurantoin, held) is outside the batch. Saved history stays off throughout.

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
