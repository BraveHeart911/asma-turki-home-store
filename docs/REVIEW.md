# Review notes: Asma Turki Home store redesign with built-in planner

Independent sales concept. Not affiliated with or published by the merchant. Checked against asmaturkihome.com on 2026-12-24.

## Run it
`python3 -m http.server 8123 -d site` then open http://localhost:8123. Core tests: `node site/tests.js`. Browser tests: `python3 tests/e2e.py 390x844` (Playwright + Chrome).
Files: `geometry.js` (pure maths), `catalog.json` (data), `app.js` (interface), `tests.js`, `manifest.csv` (product to original image).

## Tested
| Area | Result |
|---|---|
| Geometry, money and lead-time tests | 16 of 16 pass |
| Chrome, emulated touch 360, 390, 768 px | 38 of 38 pass (the full flow ran at 390; 360 and 768 ran the short flow) |
| Chrome, mouse 1440 px | 20 of 20 pass, full flow |
| Store, Chrome at 360, 390, 768 and 1440 px | 116 of 116 pass (`tests/store_e2e.py`) |
| Page errors / requests carrying user data | none / none |

Full flow = wall tap, place, undo/redo, hosting, drag, keyboard, price maths, substitution, export, save, reload, delete, JPG/PNG and PDF plan calibration, tracing, photo scale.
Not tested: a physical phone, Safari or Firefox, screen readers, very large PDFs.

## Three interface compositions considered
1. Catalogue first, room as a preview. Rejected: the shopper browses before the room means anything.
2. Full-screen room with floating tools. Rejected: controls cover the plan and sit outside thumb reach.
3. Room on top, draggable sheet below (chosen): the room never leaves the screen and every action sits in the lower half.

## Ideas adapted from global retailers
| Source | Idea | Here |
|---|---|---|
| IKEA Alsulaiman (KSA) | a printed page of known size as the photo's scale reference | A4 sheet or any known length, computed rather than guessed by AI |
| West Elm / Pottery Barn planner | exact measurements, brand catalogue in the plan | same, plus "what fits here" from a tapped wall |
| IKEA Kreativ | start from the customer's own room, duplicate designs | own photo or plan; everyday and hosting layouts share one inventory. Erasing the room is deliberately not done |
| Baymard research | written dimensions and dimension images drive fit confidence | size and margin on every card |
Wayfair Decorify and Muse generate room images. That was rejected because the brief bans generated interiors.

## Catalogue findings for the merchant
- 355 products: 274 available, 81 sold out online. All 35 tables and consoles are sold out online, although most say "immediate pickup from our showrooms".
- No sofa or chair publishes depth or seat capacity. Chairs publish no size at all.
- 31 tables have full sizes, 29 of them only inside the photo drawing.
- 14 products have conflicting or doubtful sizes. See the review screen.
- Prices include 15% VAT, as shown to shoppers in Saudi Arabia. The first prototype used the VAT-free figures the store shows abroad; ten products were compared in a Saudi browser and all matched price x 1.15.
- The two carpet and trim category links in the sitemap return 404, so there are no rugs to sell in the planner.

## Unfinished or limited
- Artwork with only an angled photo appears as a true-size frame holding the original photo, not as a wall-ready image. Ten artworks have a clean front view.
- Variant choice works on store product pages. The planner itself still places the product without a chosen design.
- One serving point per room. Moving guests to a second room is suggested, not solved.
- Placing products on a photo is flat and upright; perspective is not corrected.
- Rug-under-table logic exists in the geometry (`flat`), with no rug to use it.
- No English interface, no 3D or AR (the merchant publishes no 3D assets).

## Store redesign
`index.html`, `store.css`, `store.js`, `store.json` are the storefront. `planner.html` with `app.js` is the planner, loaded inside it and connected by messages (product in, shopping list out).
- 355 listings become 321 cards because cushion sizes of one print share a page.
- Colour groups are computed from product photos; treat them as approximate.
- Checkout is a clearly labelled stop. No order, payment or personal data is handled.
- Not built: account, order tracking, reviews, English version, merchant product descriptions (each page links to the original).
- Going live needs the design rebuilt as a theme on the store's Salla platform, or a separate front end using Salla's API. Neither has been tested.
