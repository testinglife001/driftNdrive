# Car Modification Feature: Phased Implementation Plan

## Phase 0: Foundation and Baseline (Done/In Progress)
1. Inventory existing local assets (`mod_asset_templates`, `car_assets`, `car_parts`).
2. Build asset ingestion command to auto-create categories/modifications/templates.
3. Build top-template calibration command for default placement.
4. Add frontend template selection filters (search/category/view).
5. Verify end-to-end command execution (`ingest` + `calibrate`).

## Phase 1: Data Model and Asset Governance
1. Extend `ModificationAssetTemplate` metadata:
   - `tags` (JSON/list)
   - `license_type`
   - `source_name`
   - `is_demo`
   - `quality_score`
   - `is_calibrated`
2. Add migration for new metadata fields.
3. Add admin list filters for the new fields.
4. Add command: `validate_mod_assets` for transparency, size, missing files, duplicates.
5. Auto-deactivate invalid/broken templates.

## Phase 2: External Download Workflow
1. Maintain URL manifest (`search_query`, `target_filename`, `category`, `anchor`, `view`).
2. Add `--from-manifest` support in `ingest_mod_assets`.
3. Normalize downloaded files into:
   - `backend/media/external_mod_assets/<category>/<subcategory>/...`
4. Add command: `build_import_checklist_from_downloads`.
5. Re-run ingest and confirm template coverage in DB.

## Phase 3: Placement Intelligence and Calibration Quality
1. Add calibration profiles by vehicle class (`sedan`, `suv`, `hatchback`, `truck`).
2. Add command options:
   - `calibrate_mod_templates --category`
   - `--view`
   - `--vehicle-class`
3. Store calibrated defaults per template variant.
4. Create anchor tuning pass for top 100 templates.
5. Add visual QA pass checklist.

## Phase 4: Frontend Studio Enhancements
1. Show only compatible templates for selected view by default.
2. Add filter chips:
   - `calibrated only`
   - `asset_type`
   - `demo only`
3. Add template preview details:
   - category, view, anchor, quality badge
4. Add "recommended packs" using available templates.
5. Add fallback placeholders for missing/broken images.

## Phase 5: User Workflow Improvements
1. Upload car image -> pick view -> choose parts -> live render.
2. Save build snapshot, restore snapshot, export result.
3. Save reusable preset per user.
4. Re-apply same preset to another uploaded car image.
5. Add undo/redo performance tuning for large layer stacks.

## Phase 6: QA, Monitoring, and Rollout
1. Backend tests for ingest, calibration, and template filters.
2. Frontend tests for filtering, add layer, transform persistence.
3. Seed staging with large demo catalog.
4. Instrument usage analytics:
   - top categories selected
   - failed template loads
5. Release by feature flag and phased rollout.

## Immediate Execution Order
1. Phase 1 Step 1-3
2. Phase 2 Step 2-4
3. Phase 3 Step 1-3
4. Phase 4 Step 1-3
5. Phase 5 Step 1-3

