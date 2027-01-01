# Dílna (Workshop)

**[Open the workshop](https://krzaj.github.io/Workshop/)** · [Česky](README.cs.md)

Browser tools for 3D printing and making, behind one launcher. Nothing to install, no accounts, and files never leave your device.

![Launcher](docs/launcher.png)

| Tool | What it does |
| --- | --- |
| [STL and SCAD to STEP](apps/stl-step/) | Finds planes, holes, cylinders and fillets in STL, 3MF, OBJ and OpenSCAD models and saves a STEP |
| [L-BOXX mini labels](apps/lboxx-labels/) | Makes printable labels from SVG icons and text, as two-color 3MF, STL or SVG |
| [Switch Plate Icons](apps/switch-plates/) | Puts your icons on IKEA STYRBAR and RODRET face plates, as 3MF, STL, STEP, DXF or SVG |

Drop a file on the launcher and it opens in the right tool. After the first visit it can be installed as an app, and every tool you have opened from the launcher also works offline. Czech and English.

## Host your own copy

1. Fork this repository.
2. In **Settings → Pages**, choose **Deploy from a branch**, `main`, `/ (root)`.
3. In about a minute it runs at `https://<your-name>.github.io/<repository>/`.

There is no build step. To run it locally, use any web server, for example `python -m http.server`, and open `http://localhost:8000`. Opening `index.html` straight from disk does not work.

## Add a tool

1. Put it in its own folder, such as `apps/my-tool/`, with an `index.html` and a square `icon.svg`.
2. Add an entry to `apps.json`:

```json
{
  "path": "apps/my-tool/",
  "color": "#35c48d",
  "name": { "cs": "Můj nástroj", "en": "My tool" },
  "text": { "cs": "Co umí.", "en": "What it does." },
  "opens": ["dxf"]
}
```

`path` can also be a full `https://` address of a tool that lives elsewhere. In that case leave `opens` out and set `icon`.

3. To share the language and receive files from the launcher, load the helper in the tool's `<head>`:

```html
<script src="../../shared/dilna.js"></script>
```

```js
Dilna.lang                                        // "cs" or "en"
Dilna.take().then(files => { /* File[] or [] */ }) // files dropped on the launcher
Dilna.save('part.stl', data)                      // string, bytes or Blob
```

The title and tagline are in `apps.json` too. `repo` is only needed if you don't host on `github.io`.

## License

MIT for the code of this project, see [LICENSE](LICENSE). Bundled libraries, fonts and OpenSCAD have their own licenses, listed in [THIRD_PARTY.md](THIRD_PARTY.md).

The label plate is [L-Boxx mini side label](https://www.printables.com/model/783993-l-boxx-mini-side-label) by JFKonstruiert, [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), with a split version by KrZaj. The plate and the labels exported from the tool are for **non-commercial use only**.

The switch plates are [IKEA Styrbar Replacement Faceplate](https://www.printables.com/model/1554541-ikea-styrbar-replacement-faceplate) by jvjv and [IKEA RODRET / SOMRIG Replacement Faceplate](https://www.printables.com/model/939679-ikea-rodret-somrig-replacement-faceplate) by zeroflow, both **GPL 3**. The same license covers the files exported from Switch Plate Icons.
