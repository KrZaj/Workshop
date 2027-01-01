# Third-party parts

The MIT license in `LICENSE` covers the code written for this project. The parts below keep their own licenses. Full texts are in `licenses/` or behind the links.

| Part | Where | License |
| --- | --- | --- |
| [OpenSCAD](https://github.com/openscad/openscad) as [@lofcz/openscad-wasm](https://github.com/lofcz/openscad-wasm) 0.0.2 (source code at both links) | `apps/stl-step/openscad/openscad.*` | GPL 2 |
| [BOSL2](https://github.com/BelfrySCAD/BOSL2) | `apps/stl-step/openscad/bosl2.json` | BSD 2-Clause |
| [MCAD](https://github.com/openscad/MCAD) | `apps/stl-step/openscad/mcad.json` | LGPL 2.1 |
| Liberation Sans 1.07.4, © Red Hat | `apps/stl-step/openscad/*.ttf` | [GPL 2 with font exception](https://fedoraproject.org/wiki/Licensing/LiberationFontLicense) |
| [three.js](https://github.com/mrdoob/three.js) r128 and r147 | `apps/*/vendor/`, `apps/switch-plates/src/vendor/` | MIT |
| [Clipper](http://www.angusj.com) by Angus Johnson, JavaScript port `clipper-lib` 6.4.2 | `apps/lboxx-labels/vendor/clipper.js`, `apps/switch-plates/src/vendor/geolib.min.js` | BSL 1.0 |
| [earcut](https://github.com/mapbox/earcut) 2.2.4 | `apps/lboxx-labels/vendor/` | ISC |
| [Delaunator](https://github.com/mapbox/delaunator) and [Constrainautor](https://github.com/kninnug/Constrainautor) | `apps/switch-plates/src/vendor/geolib.min.js` | ISC |
| [robust-predicates](https://github.com/mourner/robust-predicates) | `apps/switch-plates/src/vendor/geolib.min.js` | Unlicense |
| [opentype.js](https://github.com/opentypejs/opentype.js) 1.3.4 | `apps/lboxx-labels/vendor/` | MIT |
| [fflate](https://github.com/101arrowz/fflate) 0.8.2 | `apps/lboxx-labels/vendor/` | MIT |
| [Material Design Icons](https://pictogrammers.com/library/mdi/) | `apps/lboxx-labels/mdi.json`, `apps/switch-plates/src/vendor/mdi.txt`, `apps/switch-plates/src/defaults.json` | Apache 2.0 |
| [Barlow](https://github.com/jpt/barlow), [Archivo Black](https://github.com/Omnibus-Type/ArchivoBlack), [Saira Stencil](https://github.com/Omnibus-Type/Saira), [Geist](https://github.com/vercel/geist-font) | `shared/fonts/`, `apps/lboxx-labels/data.js` | SIL OFL 1.1 |
| Label plate: [L-Boxx mini side label](https://www.printables.com/model/783993-l-boxx-mini-side-label) by [JFKonstruiert](https://www.printables.com/@JFKonstruiert_710368). Changes: split into two halves by KrZaj, converted to mesh data | `apps/lboxx-labels/plate.js` and every 3MF and STL the label tool exports | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |
| [IKEA Styrbar Replacement Faceplate](https://www.printables.com/model/1554541-ikea-styrbar-replacement-faceplate) by [jvjv](https://www.printables.com/@jvjv_2696921), changes in [PLATES.md](apps/switch-plates/PLATES.md) | `apps/switch-plates/src/styrbar_*`, `obrys_dxf.txt` and every file exported with it | GPL 3 |
| [IKEA RODRET / SOMRIG Replacement Faceplate](https://www.printables.com/model/939679-ikea-rodret-somrig-replacement-faceplate) by [zeroflow](https://www.printables.com/@zeroflow), changes in [PLATES.md](apps/switch-plates/PLATES.md) | `apps/switch-plates/src/rodret_*` and every file exported with it | GPL 3 |

**Non-commercial part:** the label plate may not be used commercially. That includes labels exported from the tool, so they may be shared with credit but not sold. The rest of the project is not affected.

**GPL 3 part:** the switch plates and everything exported from Switch Plate Icons. They may be shared and sold, with credit and under the same license.

L-BOXX, IKEA, STYRBAR and RODRET are trademarks of their owners. This project is not affiliated with them.
