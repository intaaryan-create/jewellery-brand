# Clavion project guidelines

- `src/tryon/` is the try-on engine and must stay framework-agnostic (no React, no storefront imports).
  It is meant to ship on its own as `@clavion/tryon`. Units are centimetres; the camera is the 63° virtual
  camera in `math/geometry.ts`.
- `src/app/` is the storefront. Product data lives in `data/catalog.ts`; each product carries the
  `JewelSpec` the try-on renders. Catalogue images are rendered from those same specs.
- Design tokens are in `src/styles/theme.css` (porcelain / peacock / rani / kundan, Bodoni Moda +
  Hanken Grotesk, the jharokha `.arch`). Use the tokens, not raw hex, in components.
- The try-on studio and three.js load lazily; keep them out of the first-paint bundle.
- Research and architecture: `docs/virtual-try-on/01-research-and-architecture.md`.
- Run `npm run typecheck` and `npm test` before committing.
