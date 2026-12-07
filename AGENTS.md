<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Project rules
- Label studio state lives in the browser (localStorage + IndexedDB for images) under `src/studio`; there is no backend, so every saved-data shape change needs a one-time upgrade step in `store.tsx` to keep users' existing labels.
- Label text comes from `{token}` placeholders resolved from product info (`lib/tokens.ts`); add new editable product fields as tokens rather than hardcoded layer text so they stay editable per product.
- Keep imported workbook characteristics in `src/studio/data/productSheet.json` and apply revisions through a one-time store upgrade so existing users receive them without losing designs or subsequent edits.
- Share product-name typography through the design defaults and a one-time saved-design upgrade; preserve all non-name layers and saved geometry so existing artwork is not reset.
- Keep ordered batch selection in print settings and paginate through `lib/printPages.ts` for preview, PDF and native print so all outputs share complete, row-major label placement.
- Fixed back-template replacements update the shared asset and reposition only recognized template fields through a one-time upgrade, preserving product data and custom artwork.
- Use workbook level scores when available, otherwise save randomized scores once; render dynamic marks from saved product levels so editor and exports match.
- Map four workbook taste notes to aroma (first two), balance (third) and finish (fourth), retaining the complete notes field so fixed-template slots show the source without altering artwork.
- Keep order PDF processing browser-only and session-only under `src/orders`, separate from studio state, so uploaded personal delivery data never persists or changes coffee designs.
- Embed source PDF barcode clips with pdf-lib using uniform scaling; require source decoded/printed equality and decode the saved output again before enabling downloads, so neither regenerated nor unverified barcodes are exported.
- Fixed origin panels use full-width value rows with separate captions and shared bounded text fitting; migrate only recognized fields so long source values remain complete without deleting custom artwork.
- Use binary-search text fitting for canvas labels so editor and exports retain complete text at the largest size that fits.
- Finished per-product back labels live in `src/assets/labels/back/<slug>.webp.asset.json`; only roast/best-before layers stay unlocked so the supplied artwork cannot be altered.
