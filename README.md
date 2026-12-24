# Asma Turki Home: store redesign

Arabic, right-to-left storefront concept for [asmaturkihome.com](https://asmaturkihome.com/) with a built-in room planner.

Independent sales concept, not the merchant's official site. Product photos, names and prices belong to Asma Turki Home and were read from its public pages on 2026-12-24. Keep this repository private until the merchant agrees to a pilot.

## Run it

No build step.

```
python3 -m http.server 8123 -d site
```

Open http://localhost:8123.

## Layout

| Path | What it is |
|---|---|
| `site/index.html`, `store.css`, `store.js`, `store.json` | Storefront: home, categories, product, search, cart |
| `site/planner.html`, `app.js`, `styles.css`, `catalog.json` | Room planner, loaded inside the store |
| `site/geometry.js`, `tests.js` | Planning maths and its tests |
| `site/packs/`, `site/g/` | Product photos, bundled as JSON |
| `docs/` | Review notes, product-to-image manifest, screenshots |
| `tools/` | Scripts that built the catalogue, kept for reference |
| `tests/` | Browser tests (Playwright and Chrome) |

## Test

```
node site/tests.js
mkdir -p shots
python3 tests/store_e2e.py
```

`tests/e2e.py` covers the planner. It also needs sample plan and photo files in `/tmp`, which are not included.
The scripts in `tools/` expect the original downloads (`raw/`, `images/`), which are not included because of their size.

## Not built yet

Checkout, accounts, order tracking, reviews, English version, merchant descriptions, and the move to the store's Salla platform. See `docs/REVIEW.md`.
