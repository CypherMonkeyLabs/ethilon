# The Ethilon · Open 3D Architecture Lab

Free interactive 3D architecture lab, community sandbox, and developer showcase for **The Ethilon**, a sports and social club study in Khammam.

This repository is a static GitHub Pages site. Open `index.html` from the repo root, or visit [cyphermonkeylabs.com/ethilon](https://cyphermonkeylabs.com/ethilon).

## What you can do

- Orbit, walk, plan, isometric, and section cameras
- Place, move, rotate, scale, duplicate, and swap catalog pieces
- Toggle AutoCAD-style layers for structure, furniture, landscape, electrical, lighting, plumbing/HVAC, and dimensions
- Compare building presets, construction methods, and a live educational budget / BOM
- Save or load a project JSON and export a PNG snapshot

Figures in the budget panel are illustrative lab numbers for learning. They are not a commercial quote.

## Local preview

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080/`.

## GitHub Pages

The site uses relative paths and a vendored Three.js build, so it works from the project Pages path `/ethilon/` with no extra bundler.

Three.js is included under `vendor/three` (MIT). See `vendor/three/LICENSE`.
