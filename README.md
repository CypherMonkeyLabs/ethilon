# The Ethilon · Khammam campus studies

Free open-source 3D architecture learning lab and community sandbox for **The Ethilon — Sports & Social Club, Khammam**.

Educational concept study, survey pending — all cost/MEP figures are estimates, verify against local Khammam BOQ.

Google Maps reference: [17.214515, 80.155746](https://www.google.com/maps/search/?api=1&query=17.214515,80.155746).

## Three hosted versions

GitHub Pages serves all three studies from this repository:

| Path | Version |
| --- | --- |
| [`/`](https://cyphermonkeylabs.com/ethilon/) and [`/v3/`](https://cyphermonkeylabs.com/ethilon/v3/) | v3 game-grade living campus |
| [`/v2/`](https://cyphermonkeylabs.com/ethilon/v2/) | v2 Three.js architecture studio |
| [`/v1/`](https://cyphermonkeylabs.com/ethilon/v1/) | v1 original ChatGPT campus walk |

## v3 campus studio

- Full Khammam program driven by `data/campus-program.json`
- Orbit, walk, trailer, plan-style inspection, roof-peel, and click-to-enter rooms
- Vastu Śāstra overlay, CAD/MEP layers, layout presets, Telangana methods, and live BOM export

## Local preview

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080/`, `/v1/`, `/v2/`, or `/v3/`.

## GitHub Pages

Relative paths and vendored Three.js r188 keep the site working at `/ethilon/` with no bundler.

Three.js is included under `vendor/three` (MIT). See `vendor/three/LICENSE`.
