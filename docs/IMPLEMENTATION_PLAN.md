# Implementation Plan

Six independently verifiable tasks. Each task is done on its own branch, ends with a report, and
**stops for approval** before the next begins.

**Scope update (Task 2):** manufacturer provenance is removed from MVP v0.1 — no facility
identification, establishment mapping, inspection history, plant risk scoring or provenance
inference. Labeler/manufacturer names are kept only for product identity and recall matching.

## Task 1 — Repository initialization and FDA API feasibility

| | |
|---|---|
| Deliverables | Directory structure; CLAUDE.md, AGENTS.md, README; PRD, ARCHITECTURE, DATA_SOURCES, PRIVACY, EXCLUSIONS, API_FEASIBILITY, TEST_PLAN, this plan; reference docs A and B + adoption register; `data/` catalog, exclusion policy, aliases (empty); feasibility harness and helpers; real-response fixtures; unit and integration tests |
| Dependencies | None |
| Acceptance | Harness runs live against all four source families or reports BLOCKED; no fabricated data; tests pass; references preserved unmodified; open decisions listed |
| Tests | `npm test` (58 passing), `npm run typecheck`, `npm run feasibility` |
| Status | **Complete** |

## Task 2 — State machine and recall evidence engine

| | |
|---|---|
| Deliverables | Pure TypeScript library under `mobile/src/`: `models/` (identity, evidence, policy, lookup, openFDA types), `rules/` (NDC keys and text extraction, strength / dose form / release, ingredient sets, catalog + policy parsing, exclusion, directory confirmation, cross-validation, OCR confirmation gating, lot scope and comparison, per-record recall relevance, query planning, coverage, positive control, aggregation, refill diff, explanation selection, `RULESET_VERSION`), `state/machine.ts` (pure reducer with effect descriptors), `engine/runner.ts` (effect runner with injected ports). Task 1 helpers moved with re-export shims. Refinement: generic `fsm/` core, declarative rule table, mandatory safety gates, `createRxWorkflow` variants, `RxRules` interface for the runner, `docs/STATE_MACHINE_GUIDE.md`. 33 new real openFDA fixtures (`tests/fixtures/task2/`, capture script `npm run fixtures:task2`). Provenance removed from docs. |
| Dependencies | Task 1 approved; OD-2 (draft policy used, flagged) |
| Acceptance | Every transition in ARCHITECTURE §4.3 tested; state-machine property tests pass; RG-1, RG-2 (rule level), RG-3, RG-7 pass with real fixtures; no I/O imports in `models/`, `rules/`, `state/` (static test) |
| Tests | NDC-8, OCR-1…5, EX-2…7/9, ID-1…4, RC-1…5, LOT-1…4, RP-4, refill diff, state-machine table and property tests, workflow integration with request audit. `npm test`: 234 pass. Coverage of `mobile/src`: 97.7% lines, 83.7% branches (`npm run test:coverage`) |
| Status | **Complete — awaiting approval** |

## Task 3 — Live FDA integration, local database, extensible catalog and policy

| | |
|---|---|
| Deliverables | **Configuration:** schema-2 catalog (ingredient definitions with RxNav-verified precise ingredients and aliases; drugs with status, rx scope and restrictions) and policy (ingredient, route and product-type rules; class signal behavior; explanations); JSON Schemas; fail-closed runtime validation; documented precedence; `catalog:validate`, `policy:validate`, `config:validate` and `config:test`; worked examples (`data/examples/`); `docs/DRUG_CATALOG_GUIDE.md`; `docs/EXCLUSION_POLICY_GUIDE.md`. **Services:** transport (timeout, cancellation, allowlist, privacy guard, audit); openFDA, RxNav and DailyMed clients; production `Ports` with cache and identity enrichment (RxNav RxCUIs, verified repackager source products). **Storage:** driver interface, op-sqlite/SQLCipher and keychain adapters, Node SQLite for tests, migrations, repositories, immutable versioned assessments, delete-all. **App:** composition root and configurable display name ("Rx Recall Check"). **Integration:** `npm run e2e` (recorded real responses), `e2e:live`, `e2e:record` |
| Dependencies | Task 2 |
| Acceptance | All met at library level: Task 2 tests still pass; adding a drug or an exclusion needs no state-machine or recall-engine change (e2e scenarios); exclusions override the catalog; invalid configuration cannot authorize an assessment; API failures never yield `NO_MATCH_FOUND`; pagination and completeness verified; migrations tested; privacy audit passes; a complete assessment runs on live and recorded data. Device-only items are listed in TEST_PLAN §9. |
| Tests | 323 pass (`npm test`); e2e 13/13 recorded and live; `config:test` 51/51; feasibility re-run 5 PASS / 5 WARN / 0 FAIL |
| Status | **Complete — awaiting approval** (branch `task-3/live-integration`) |

## Task 4A — Android pilot: evidence safety, legal and regulatory readiness

| | |
|---|---|
| Deliverables | React Native 0.88.1 app in `mobile/` (Android + iOS projects; shared TypeScript in `mobile/src/`, screens in `mobile/app/`, native code only behind `mobile/app/platform/`); presentation layer that never shows more than the evidence (`presentation/present.ts`) and one copy file (`copy/en.ts`); screens: entry, product choice, confirmation with evidence labels, result with sources/limitations, not-assessed, errors, history (disabled without verified encryption), about/legal/privacy/delete-all, first-launch notice; build profiles (development/pilot) with product flavors; release gate; encryption self-test; draft legal documents; `EVIDENCE_AND_CLAIMS_POLICY.md`, `LEGAL_REGULATORY_REVIEW.md`, ADR-0001, Android build/install, device test plan, iOS build doc, release-readiness checklist |
| Decisions | OD-2, OD-4, OD-17, OD-18, OD-19 decided by the project team (ADR-0001) |
| Acceptance | All Task 3 tests still pass; uncertainty can never be presented as reassurance (negative and property tests); prohibited wording absent from copy, screens and legal drafts; excluded/unsupported/blocked never presented as passed; no RxNav/DailyMed request for locally excluded medications; development APK builds without Metro; pilot build impossible while the release gate has blockers |
| Tests | See TEST_PLAN §10 and `EVIDENCE_AND_CLAIMS_POLICY.md` §6 |
| Not done (blocked) | Physical-device testing (no device in the build environment); on-device encryption verification (PV-4); pilot APK (14 release-gate blockers); legal, regulatory and clinical reviews (external) |
| Status | **Complete — awaiting review** (branch `task-4a/android-pilot`) |

## Task 4A.1 — MedLuma brand preparation and first device test

| | |
|---|---|
| Deliverables | `config/brand.json` (single source: product name, tagline, feature names, version, legal-entity reference, display labels) with generator `npm run brand:bundle` → `mobile/src/brand/brand.ts` and the iOS display name; Android label and versionName read from it; legal documents use `{{PRODUCT_NAME}}` (versions 0.1.1-draft, still DRAFT); release gate blocks a pilot until the name is cleared by counsel; `BRAND_AND_PRODUCT_STRATEGY.md`, `BRAND_CLEARANCE.md`, `FIRST_DEVICE_TEST_RUNBOOK.md`; rebuilt development APK "MedLuma (DEV)"; Task 4A APK preserved |
| Unchanged | Engine, safety gates, evidence classification, presentation rules, drug data, policy, application/bundle IDs, signing key, repository name |
| Findings | Brand screening found an identical healthcare-software use of "MedLuma" (Medcast, Australia) → `name_status: PROVISIONAL_CONFLICTS_FOUND`; no permanent rebrand |
| Not done | Physical-device test (team to run the runbook); USPTO and domain registries could not be queried from the build environment |
| Status | **Complete — awaiting review** (branch `task-4a1/medluma-brand`) |

## Task 4A.2 — Functional validation and Android device-test preparation

| | |
|---|---|
| Deliverables | UI flow tests on the real screens (Jest + react-test-renderer, recorded real responses); defect fixes (progress screen, typed values kept, typed lot shown as entered, "NDC not found" notice, per-outcome result labels, Android Back, delete-all clears the form, x86 packaging); app versioning (`config/app_version.json`, build 3 = 0.1.2); APK size: universal 63.5 → 29.6 MB, new ARM64-only 15.2 MB; `INSTALL_ON_ANDROID.md`, `FUNCTIONAL_TEST_PLAN.md`, `UX_REVIEW_4A2.md` |
| Decisions | Naming deferred to a joint team decision; "MedLuma" stays a temporary development placeholder; no further brand work; app IDs not finalized (OD-24) |
| Unchanged | Engine, safety gates, evidence classification, presentation downgrade rules, drug data, policy, release gate |
| Not done | Physical-device testing (no device in the build environment) |
| Status | **Complete — awaiting review** (branch `task-4a2/functional-validation`) |

## Task 4B — Provenance, regulatory evidence and scanner proposal (research only)

| | |
|---|---|
| Deliverables | `docs/task4b/` — traceability matrix, evidence-source feasibility (re-verified live where reachable), provenance graph architecture, screen designs, scanner technical design and library comparison, validation scenarios, risk and privacy assessment, go/no-go per capability, scanner-first Task 4C proposal |
| Product direction | Provenance and regulatory-evidence transparency is the long-term objective; no scores, rankings or verdicts; unfavorable first-party facts shown with scope, date and limits |
| Not done | No code, APK or merge. The Drug Quality Score App PRD (Oct 22, 2026) was not available (OD-26) |
| Status | **Proposal — awaiting approval** (branch `task-4b/provenance-proposal`) |

## Task 4C — Scanner-first

| | |
|---|---|
| Deliverables | OCR/barcode bake-off on reproducible synthetic labels (`scripts/scanner_lab/`, `docs/task4c/OCR_EVALUATION.md`); app OCR core in pure Java (PaddleOCR PP-OCRv3 on ONNX Runtime 1.28.0); ZXing-cpp barcodes; Android native module (photo via the phone's camera app into a private file, deleted after reading; no CAMERA permission); pure TypeScript field extraction (`mobile/src/scanner/`); scan-first home, three-group confirmation (matched in FDA records / read from your label / needs your input), rescan and correction fallback; build privacy gate; development APK build 4 (0.1.3); `PIXEL_SCAN_TEST_GUIDE.md` with a synthetic test-label sheet; PRD traceability (`docs/task4c/PRD_TRACEABILITY.md`) |
| Decisions | OD-25 deferred; OD-26 closed (PRD provided); OD-27: open-source, no-telemetry engines used, ML Kit decision pending Pixel results; OD-28 approved (privacy drafts updated; no CAMERA permission needed); OD-29 approved |
| Unchanged | Recall engine, safety gates, evidence classification, presentation downgrade rules, data, policy |
| Device fixes | Build 5: barcode reader null crop rectangle (build 4 failed every scan). Build 6: OCR dictionary read from the model file (build 5 read no text), PaddleOCR PP-OCRv4, 3200-px recognition source, extractor fixes |
| Build 7 (approved 2026-11-12) | Summary-first result screen (`docs/EVIDENCE_AND_CLAIMS_POLICY.md` §3a): counts by group, limits directly below the result, prominent match/possible/unreadable cards, excluded records counted by a fixed primary reason and listed on request, plain-language record details. Categories and matching logic unchanged |
| Build 8 (approved 2026-11-13) | Smaller APK (41.4 → 33.3 MB ARM64): OCR models limited to the 105 characters of US labels and partly stored in 8 bits (`scripts/optimize_ocr_models.py`, deterministic, outputs pinned by SHA-256); same automated accuracy; no screen or rule changes |
| Device results | Build 4: every scan failed. Build 5: no text read. Build 6: label scanned, recall check completed (no matching recall). Build 7: typed-entry flow gave the expected results on the Android Emulator (team, laptop); scanning and the Pixel test not yet done |
| Not done | iOS scanner (Apple Vision/ONNX Runtime iOS later) |
| Build 9 (2026-11-13) | Build 8 with team wording: the development banner says "for internal testing only" |
| Status | **Build 9 delivered — awaiting Pixel test and review** (branch `task-4c/scanner`; builds 1–7 merged into `main`). Task 4D not started |

## Task 4H — Independent-review remediation (correctness, saved results, confirmation)

| | |
|---|---|
| Scope | Every finding of the independent review of `b9c5989` (16 items), plus F2. Register: `docs/CORRECTNESS_FINDINGS.md` |
| Done | Items 1–8, 10, 11 fixed with failing-first regression tests; item 9 code-checkable parts pinned; F2 done; `RULESET_VERSION` 0.4.0, query plan v2 |
| Open decisions | OD-33 (unknown-source notices naming other NDCs), OD-34 (check with release unknown) |
| Deferred with gates | Item 9 device checks and item 12 (before persistence); items 13, 15, 16 (before the matching capability) |
| Not done by design | No drug activation, no persistence enabled, no push, merge or distribution, no iOS or provenance work |
| Status | **Complete — awaiting review** (branch `task-4h/correctness-findings`, local) |

## Next work, in order (recorded 2026-11-14; nothing here is started without approval)

| # | Work | Kind | Gate / dependency | Status |
|---|---|---|---|---|
| N1 | Controlled device verification of build 11 (`docs/DEVICE_VERIFICATION_4H.md`, V0–V12) | Verification | Needs the team's Pixel; build 11 is debuggable for inspection | Build ready; checks not run |
| N2 | Refill comparison surfaced to the patient (changed product, labeler, strength, salt, form, release), tied to the exact fill, with source dates and assessment age | **Outstanding MVP requirement** | Before persistence is enabled; includes reviewing whether saved records that share an ingredient set are the same patient medication (today `medicationKey` groups metformin IR and ER together) | Not started |
| N3 | Saved-medication recheck: re-run a saved medication's check on demand, showing what changed and when | **Outstanding MVP requirement** | Before persistence is enabled; depends on N2's grouping review | Not started |
| N4 | Persistence enabled for pilot | Release gate | N1 encryption and deletion checks passed on a device, N2, N3, durable source records for saved results (register item 13) | Not started |
| N5 | Extended catalog Stage 1a — catalog **0.2.1** (valsartan, chlorthalidone, simvastatin, ezetimibe, glimepiride; `data/proposals/drug_catalog_0.2.1-stage1a-proposed.json`) | Catalog | Gates in `docs/CATALOG_STAGE1_READINESS.md` §3–4 (G2 adb checks, G3 5 more drugs + scanned labels, G4, G5, G6 review, G8 approval); no activation without team approval | Proposed; all 68 reassessed on the corrected engine |
| N5a | Defect S1-1: multi-word ingredient names not read (icosapent ethyl, potassium chloride) | Correctness | Failing test first; before either drug is activated | Not started |
| N6 | Provenance use-case and source feasibility assessment (continues the Task 4B proposal): which patient questions provenance would answer, which public sources can support them (SPL establishment data, FDA inspection and enforcement datasets), their coverage, freshness and identifiers, and the limits (no inference of the plant behind a patient's lot) | Assessment (research only) | After the MVP correctness and persistence work; durable source records (register item 13) are a prerequisite for any provenance feature | Planned, not started |
| N7 | iOS capabilities (scanner, backup exclusion, profile separation, ATS, Keychain policy) | Platform | Each before the matching iOS capability is enabled | Deferred |

## Task 4G — Broader drug coverage with a bundled drug directory (proposed, not approved)

Goal: check almost any oral prescription generic, not only the 14 listed drugs, while making fewer
network calls and never sounding more certain about an unreviewed drug than the evidence allows.
Depends on OD-30, OD-31 and OD-32. Recorded 2026-11-13; not started.

**Two coverage tiers (OD-30, option C).**

| Tier | Which drugs | What changes for the user |
|---|---|---|
| Reviewed | The drug catalog (today 14), each entry verified by hand | Nothing: results as today |
| General | Any other product the directory shows as oral and prescription-only, after every exclusion step | Checked with the same rules, plus a fixed qualifier: "This medication hasn't been individually reviewed. Recall notices that use other names may not be found." A general-tier result never shows the plain no-match without it |

Unchanged: the exclusion policy runs first; combination products, unusual forms and conflicting FDA
records give "needs clarification"; OTC and non-oral products stay out; recall matching rules,
categories and wording rules are the same.

**Bundled drug directory (OD-31).** Slow-changing identity data ships in the app and is refreshed
with each release; recalls stay live.

| Data | Source (fetched at build time, not by the phone) | Stored | Measured 2026-11-13 |
|---|---|---|---|
| Oral prescription products: product NDC, package NDCs, generic and brand name, ingredients and strengths, dosage form, labeler, marketing category, FDA pharmacologic class, RxCUIs | openFDA NDC Directory | Bundled, versioned, with snapshot date | 40,884 products (sample: 2.3 packages each); compact table about 8.5 MB, about 2.0 MB compressed |
| Ingredient names, salts and RxNorm codes | RxNav | Bundled | Only those of the products above (RxNorm has 14,718 ingredients and 3,688 salts in total) |
| Recalls | openFDA enforcement | **Never bundled; always live** | — |

Lookup order on the phone: local directory → if the code is not found, the live NDC Directory (as
today). A hit older than the age limit (proposed 90 days) is either re-confirmed live or shown with a
"product details as of [snapshot date]" qualifier (to decide in OD-31). Effects:

- **Fewer calls:** identity lookups (about 2–4 per check) disappear for known products; recall
  searches (3 queries plus the search check) stay.
- **Privacy:** the exclusion check runs entirely on the phone for known products, so an excluded drug
  sends nothing anywhere (today its NDC reaches openFDA once).
- **Scanner:** the label reader's vocabulary comes from the directory's ingredient names, not just the 14
  drugs.

**Build-time refresh.** A script downloads the sources, filters to oral prescription products, writes a
compact versioned table, reports what changed against the previous snapshot (added, removed and changed
products), and the change summary is reviewed before release. `download.open.fda.gov` (the bulk file,
26.9 MB) is blocked in the current build environment; either allow that host for builds or page through
`api.fda.gov` (search_after paging).

**Proposed reviewed tier (2026-11-13).** `data/proposals/EXTENDED_DRUG_LIST.md` and
`data/proposals/drug_catalog_0.3.0-proposed.json`: the CMS Part D 2023 top 200 by total claims, same
method as the original 15, verified on RxNav and openFDA and checked with the app's own code
(`scripts/catalog/`). 130 drugs to add active (coverage of all Part D claims 29.1% → 74.5%); 17 added
switched off: 14 until **app fix F1** (salt words in the recall-search name), 2 for route review, 1
pending OD-32. Needs team approval (OD-2) before it replaces `data/drug_catalog.json`.

**F1 approved as a bounded correction (2026-11-13; no activation or distribution). Staged expansion approved in principle; Stage 1 held until the correctness findings in `docs/CORRECTNESS_FINDINGS.md` are resolved; F2 after those fixes; F3's drug stays inactive until independently validated.** Earlier note — `docs/F1_AND_STAGED_ACTIVATION.md`. Recall-search gap
closed for 13 of 14 drugs on recorded FDA responses; no regressions observed in the tested cases; five false no-matches fixed;
RxNorm-wide conflation check clean. Follow-ups: F2 (IV/infusion wording as non-oral), F3 (mixed-salt
products). Proposed activation in four stages (68 / 40 / 22 / 17 drugs). OD-30: broad, reliable coverage
(staged). OD-32: existing exclusion criteria retained until reviewed separately.

**Safeguards before release.**

1. OD-32 decided: whether the exclusion criteria widen (for example, narrow-therapeutic-index drugs such
   as lithium, phenytoin or digoxin) before the general tier ships.
2. A coverage run over a sample of common drugs (the top 200 generics), with live recorded data: the share
   of each result category and the cases where a recall notice used another name. Reviewed by the team.
3. Counsel review of the broader claim and of the general-tier qualifier wording.

**Acceptance.** Every reviewed-tier test still passes unchanged. A general-tier no-match always carries
the qualifier (tested on all four categories). An unlisted anticoagulant or immunosuppressant from the
directory gives "needs clarification" with no network call. An excluded drug scanned or typed sends no
request. A product missing from the directory falls back to the live lookup, and a failed live lookup is
never a no-match. The directory file is validated by schema and pinned by SHA-256. Its date is shown
in each result's sources. APK growth stays within the agreed budget (proposed: 3 MB).

**Tests.** Directory parsing and validation, lookup order and fallback, age limit, exclusion fully on the
phone, general-tier qualifier in every category, network audit (no request for excluded drugs),
recorded-data flows for at least 20 drugs outside the catalog, including a combination product, an
extended-release product, a brand-only recall notice and an unlisted blood thinner.

## Earlier placeholder — pilot hardening (superseded by the Task 4B proposal)

Candidate scope (to be approved): persist acknowledgements and history in the encrypted database once
PV-4 passes; app-switcher privacy (FLAG_SECURE / iOS snapshot) decision; TalkBack/large-font fixes
from device testing; OD-8, OD-13, OD-14, OD-15, OD-16 product decisions reflected in copy.

## iOS track (roadmap)

| Step | Content | Depends on |
|---|---|---|
| iOS-1 | Close architectural items B-iOS-1 (exclude database from iCloud backup), B-iOS-2 (Dev/Pilot schemes reading `build_profile.json`), B-iOS-3 (no local networking in release) — `docs/IOS_BUILD.md` | Task 4A |
| iOS-2 | Build and run on the team's iPhone from Xcode on a MacBook Pro; run the device test plan and the encryption self-test on iOS | iOS-1 |
| iOS-3 | Apple Developer Program enrollment (organization), bundle ID registration, signing in the team's Apple account | Legal entity |
| iOS-4 | TestFlight internal testing; then external testing after Beta App Review | Release gate passes |
| iOS-5 | App Store submission: App Privacy label, review guidelines 1.4.1 / 5.1.3, regulatory documentation if requested | Legal/regulatory sign-off |

No iOS IPA is built in Task 4A.

## Task 5 — Camera, OCR and refill comparison

| | |
|---|---|
| Deliverables | `scanner/`: camera capture, on-device OCR and barcode (UPC/GTIN/DataMatrix incl. lot/expiry) with engine chosen per OD-5; label field extraction; cross-validation wiring; container-type prompt; optional fine-print capture (Doc A A-7); refill scan → diff view; imprint-based disambiguation among one labeler's product NDCs if in approved scope (A-13) |
| Dependencies | Task 4 |
| Acceptance | OCR runs with network disabled (PV-3); cross-validation rejects all seeded misreads in the label corpus; scan-to-confirm targets from PRD §8 measured on the corpus; refill diff flags strength/form/release changes |
| Tests | OCR-6 corpus tests, PV-3, refill diff tests, barcode decode tests with real package codes |

## Task 6 — Security verification, testing and Android release preparation

| | |
|---|---|
| Deliverables | Backup/data-extraction rules; network security config (HTTPS only); R8; dependency and manifest telemetry scan; log-scan test; Detox/Maestro E2E suite; privacy audit report; policy review (B-8 boxed-warning check against current labels); release checklist; signed release build process (keys outside repo) |
| Dependencies | Tasks 1–5 |
| Acceptance | All release gates RG-1…RG-9 pass; physical-device test on ≥ 2 Android versions; privacy audit has no findings; documented build reproducibility |
| Tests | PV-2, PV-5, PV-6, full E2E, regression of all prior suites |

## 7. Cross-task rules

- Tests first; no task may lower existing coverage of release gates.
- Each task updates `docs/` it affects and records new open decisions.
- Live API checks are rerun at the end of Tasks 3, 4 and 6.

## 8. Open decisions

| ID | Decision needed | Decided by | Needed by |
|---|---|---|---|
| OD-1 | Administration-based exclusion rule (injectable / hospital-administered) | Project team | Before release (Task 6); interim behavior defined |
| OD-2 | **Decided (Task 4A, ADR-0001):** keep the draft; mark `APPROVED` only after review of the exact contents and version (not a legal/clinical approval); pilot builds refuse unapproved files. Remaining action: the review itself. Earlier note — approve exclusion policy (now `0.2.0-draft`). **Partly decided (Task 3):** azathioprine and mycophenolate are excluded by ingredient regardless of indication; listed anticoagulants and transplant immunosuppressants are excluded. Formal approval (status `APPROVED`, effective date) is still needed; release builds refuse unapproved files. | Project team | Before release |
| OD-3 | ~~Include OTC versions of supported ingredients?~~ **Closed (Task 3):** OTC products are excluded from MVP v0.1 (policy rule `OTC-MVP`). | Project team | — |
| OD-4 | ~~Recall refresh strategy~~ **Decided (Task 4A, ADR-0001):** per-medication lookup on request; no monitoring or notifications implied; every result shows retrieval date, coverage and refresh status. | Project team | — |
| OD-5 | OCR/barcode engine, subject to offline/no-telemetry verification | Architect | Task 5 |
| OD-6 | ~~Encrypted SQLite library and key wrapping~~ **Decided (Task 3):** `@op-engineering/op-sqlite` 19.0.5 with SQLCipher; key in `react-native-keychain` 11.0.0 (Android Keystore). Adapters written and tested with fakes; **device verification pending (Task 6)**. | Architect | Task 6 (verify) |
| OD-7 | ~~Show SPL establishment/facility list to patients?~~ **Closed (Task 2):** manufacturer provenance removed from MVP v0.1; nothing about facilities is shown. | Project team | — |
| OD-8 | Which recalls to show by default (all history vs ongoing + last N years); terminated recalls collapsed? | Project team | Task 4 |
| OD-9 | Default branch: the repository had no commits at Task 1, so whichever branch is pushed first becomes GitHub's default. Decide whether to create `main` from the approved Task 1 commit and set it as default | Project team | Before Task 2 |
| OD-10 | Minimum supported Android version and target devices | Project team | Task 4 |
| OD-11 | Replace Document B transcript with the original `.md` file if one exists | Project team | Any time |
| OD-12 | Catalog matching by name is now the fallback only. Directory-confirmed products get RxNav IN RxCUIs (exact name match) and match by RxCUI; name-only labels still match by name (recorded as `matchedBy: NAME`). Accept? | Project team + architect | Task 4 |
| OD-13 | FDA records with internal conflicts (product 50090-6448: generic name "Metoprolol Succinate", active ingredient METOPROLOL TARTRATE) currently yield `NEEDS_CLARIFICATION` (salt unknown). Should the user be allowed to resolve such conflicts by confirming the label, or should they stay unassessed? | Project team | Task 4 |
| OD-14 | When several directory-confirmed NDC candidates exist and exactly one agrees with the printed name/strength/form, the engine uses it (still shown in CONFIRM). Approve, or always show `AMBIGUOUS_IDENTITY`? | Project team | Task 4 |
| OD-15 | Lot comparison treats hyphen-only differences and partial codes (`J0668398` vs `J0668398-121422`) as `LOT_POSSIBLY_LISTED` → potential match, never confirmed. Confirm this policy. | Project team | Task 4 |
| OD-16 | Records whose NDC list cannot be read and whose strength is not stated (e.g. bulk tablets, `NDC 53746-0178-BULK`) are shown as potential matches for every same-ingredient product with a compatible release. Accept the extra "might match" items, or collapse them by default? | Project team | Task 4 |
| OD-17 | **Decided (Task 4A, ADR-0001):** accept conservative uncertainty; no inference; no unqualified no-match when missing source information could affect coverage; never identify plant/manufacturer/source NDC without evidence. Background — openFDA omits `is_original_packager` for some products (e.g. 68094-756). The app then reads the product's own SPL: a declared and verified source is used; if none is declared, the status is `NOT_ESTABLISHED`, which adds the limitation `SOURCE_PRODUCT_NOT_ESTABLISHED`. Accept this conservative default? | Project team | Task 4 |
| OD-18 | **Decided (Task 4A, ADR-0001):** drafts only in explicitly labeled development builds (`.dev` app ID, DEV name and banner), never in pilot/release APKs; enforced by build profile + Gradle check + release gate. Background — development builds accept draft configuration (`config/app_config.json` `accept_unapproved_config: true`); release builds must not. Confirm the build-flag approach for Task 6. | Architect | Task 6 |
| OD-19 | **Decided and implemented (Task 4A, ADR-0001):** local exclusions run before optional RxNav/DailyMed lookups; identifiers per service documented. Background — identity enrichment called RxNav and DailyMed before the exclusion check, so an excluded drug's public identifiers are still looked up there (no recall request is sent). Move enrichment after an ELIGIBLE decision to reduce queries? | Architect | Task 4 |
| OD-20 | Application ID `org.rxrecallcheck.app` is a placeholder (no domain owned). Confirm before any distribution; it cannot change afterwards. | Project team | Before pilot |
| OD-21 | Should the app hide its content in the Android recents screen / iOS app switcher (FLAG_SECURE)? It protects privacy but blocks tester screenshots. | Project team | Task 4B |
| OD-22 | Development builds show the first-launch notice at every launch because nothing is persisted. Acceptable until encrypted persistence is verified? | Project team | Task 4B |
| OD-23 | **Implemented in 4A.2** (presentation only): the confirmation screen shows "NDC not found". Original question — when an entered NDC is not in FDA's NDC Directory, the app sets it aside and continues with the typed name/strength/form (the product field shows "Could not be determined"). Add an explicit "This NDC was not found in FDA's directory" message on the confirmation screen? (Found while writing the device runbook; behavior is conservative, so not changed in 4A.1.) | Project team | Task 4B |
| OD-24 | **Deferred (4A.2): naming is a joint team decision; "MedLuma" is a temporary development placeholder only.** Product name: "MedLuma" has an identical existing healthcare-software use (docs/BRAND_CLEARANCE.md). Commission counsel clearance, choose another name, or keep it as an internal code name? Application IDs stay `org.rxrecallcheck.app` until decided. | Project team + counsel | Before any public use |
| OD-25 | **Deferred by the project team (Task 4C).** Allow a build-time regulatory-evidence snapshot (FDA public downloads → reviewed, versioned data shipped in the app; no server) for inspections and compliance actions | Project team (+ counsel) | Before Task 4E |
| OD-26 | **Closed (Task 4C):** PRD provided; traceability in `docs/task4c/PRD_TRACEABILITY.md`. | Project team | — |
| OD-27 | Scanner OCR/barcode engine. **Task 4C evidence:** ML Kit depends on Google's Clearcut data transport (usage logs); open-source PaddleOCR + ONNX Runtime 1.28.0 + ZXing-cpp used instead (ONNX Runtime ≥ 1.29 adds Microsoft telemetry — pinned below it, gated in the build). Final decision after the Pixel test. | Project team | After the Pixel test |
| OD-28 | **Approved (Task 4C).** Privacy drafts updated; the app ended up needing no CAMERA permission (photo via the camera app). | Project team + counsel | — |
| OD-29 | **Approved (Task 4C):** facility-level evidence for all candidate facilities equally; company-level evidence separately. | Project team | — |
| OD-30 | **Proposed, recommended (2026-11-13):** coverage option C — two tiers: the reviewed catalog as today, plus a general tier for any other oral prescription product, checked with the same rules and a fixed "not individually reviewed" qualifier (Task 4G). Alternatives: A, a larger curated list; B, open coverage without tiers | Project team | Before Task 4G |
| OD-31 | **Proposed (2026-11-13):** bundle a drug directory (openFDA NDC Directory, oral prescription products, plus RxNorm names and codes) refreshed with each release; local lookup first, live lookup on a miss; recalls always live. Decide the age limit (proposed 90 days), what happens past it (live re-check or dated qualifier), the APK budget (proposed 3 MB) and the build-time source host | Project team (+ counsel glance) | Before Task 4G |
| OD-32 | **Open (2026-11-13):** widen the exclusion criteria before the general tier ships? Today: anticoagulants and transplant immunosuppressants. Candidates to consider: narrow-therapeutic-index drugs (e.g. lithium, phenytoin, digoxin). Same rule as today: by published class or criterion, never drug by drug | Project team (+ clinical review) | Before Task 4G release |
| OD-33 | **Decided 2026-11-13 (approved; implemented Task 4H):** retain as a possible match any otherwise compatible recall that only an unresolved source relationship would rule out; keep exclusions with independent evidence. Original question — for a repackaged product whose source product is not established, recall notices of the same ingredient, strength and form that name *other* NDCs are ruled out as "other product", although one of them could be the unknown source. Today (OD-17) the no-match is shown with a qualifier. Option A: keep the qualified no-match. Option B: show those notices as possible matches ("may apply: we could not confirm where your product came from"), which surfaces more records for repackaged products. Recommendation: B, because it shows the patient the specific notices that might apply instead of a general caveat. Needs a team decision. | Project team | Before Stage 1 |
| OD-34 | **Decided 2026-11-13 (approved):** no product-specific check while the release type is unresolved; clear missing-information and pharmacist guidance; no broader evidence-browsing mode. Original question — when the patient answers "I can't tell" to the release-type question, the app now shows where to look and suggests asking the pharmacist, and does not run a check. Should it instead offer a check with the release left unknown (recalls of any release type kept as possible matches, a no-match qualified)? Recommendation: keep the current behavior for v0.1. | Project team | Before pilot |
| OD-35 | **Open (2026-11-14, Stage 1 reassessment S1-3):** without an NDC, a liquid ("SOLUTION", "SUSPENSION", "SYRUP") does not establish the route, so the app asks for clarification. May the word "ORAL" printed on the label (for example "oral solution") establish an oral route? Recommendation: yes, only for the exact printed word, with a test per form. | Project team | Before liquid forms of Stage 1 drugs are activated |
