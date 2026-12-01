# JenLow Tools — Material v1.0 (approved 2026-12-01)

## Visual standard
All published catalogue products use a faithful photograph of the exact model, or a complete software interface. No invented hardware details, stretched images, commercial badges or baked-in backgrounds. Preserve original sources and their provenance. The normalized canvas is WebP RGBA, 1200 × 984 px; center the subject; target 76% occupancy (allowed 70–80%); preserve aspect ratio and use transparent margins. Cards use the common gray background, contain fit and a subtle consistent shadow; titles, descriptions and actions align. The existing studio-scene/front-view assets are separate and unchanged.

## Publication workflow
1. Add the source to public/assets/products and the editorial product to src/seed.json. Keep image as the original source path; set materialImage to /assets/material-normalized/<id>.webp and materialImageCredit to the actual credited source.
2. Run python scripts/material_images.py prepare --output-dir material-preview from frontend (or use the automatic GitHub Actions prepare job). Existing approved bytes are preserved; new or changed hardware is segmented and normalized; software needs complete-interface inspection. Candidate generation is not approval.
3. Review the candidate visually, correct masks or replace inappropriate sources. Copy the approved WebP to public/assets/material-normalized and record the product identity, source/output SHA-256, standard, approval and reviewer in material-image-review.json. Keep the provenance and any quality notes. Confirm permission to publish replacement photos; do not infer a licence from a source URL.
4. Run python scripts/material_images.py validate and npm run build. Both CI and the dependency-free npm prebuild gate fail if an approved asset, source hash, identity, or review record is missing or changed. The runtime catalog uses the approved editorial registry even when the legacy API supplies stale paths; unregistered live rows cannot enter Material. No database or studio scene migration is needed for this visual change.

## Initial catalogue
64 exact WebP files from the founder-approved pack. Original review manifest retained in material-image-review-original.json, approval and reservations recorded separately. Focusrite Control 2 uses a low-resolution crop of the actual interface; ADAM A Control depicts an earlier UI. The founder accepted the visuals; publication rights for replacement images have not independently been verified.
