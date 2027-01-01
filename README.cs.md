# Dílna

**[Otevřít Dílnu](https://krzaj.github.io/Workshop/)** · [English](README.md)

Nástroje pro 3D tisk a kutění v prohlížeči, pod jedním launcherem. Nic se neinstaluje, nejsou potřeba účty a soubory neopustí tvoje zařízení.

![Launcher](docs/launcher.png)

| Nástroj | Co dělá |
| --- | --- |
| [STL a SCAD na STEP](apps/stl-step/) | V modelech STL, 3MF, OBJ a OpenSCAD najde roviny, díry, válce a zaoblení a uloží STEP |
| [Štítky na L-BOXX mini](apps/lboxx-labels/) | Z ikon v SVG a textu vytvoří štítky k tisku jako dvoubarevné 3MF, STL nebo SVG |
| [Switch Plate Icons](apps/switch-plates/) | Dá tvoje ikony na kryty vypínačů IKEA STYRBAR a RODRET, jako 3MF, STL, STEP, DXF nebo SVG |

Soubor puštěný do launcheru se otevře ve správném nástroji. Po první návštěvě jde Dílna nainstalovat jako aplikace a každý nástroj, který jsi z ní už jednou otevřel, funguje i offline. Česky a anglicky.

## Vlastní kopie

1. Udělej si fork tohoto repozitáře.
2. V **Settings → Pages** vyber **Deploy from a branch**, `main`, `/ (root)`.
3. Asi za minutu běží na `https://<tvoje-jméno>.github.io/<repozitář>/`.

Nic se nesestavuje. Na vlastním počítači stačí jakýkoli webový server, třeba `python -m http.server`, a otevřít `http://localhost:8000`. Otevření `index.html` přímo z disku nefunguje.

## Přidání nástroje

1. Dej ho do vlastní složky, třeba `apps/muj-nastroj/`, s `index.html` a čtvercovou ikonou `icon.svg`.
2. Přidej záznam do `apps.json`:

```json
{
  "path": "apps/muj-nastroj/",
  "color": "#35c48d",
  "name": { "cs": "Můj nástroj", "en": "My tool" },
  "text": { "cs": "Co umí.", "en": "What it does." },
  "opens": ["dxf"]
}
```

`path` může být i celá adresa `https://` nástroje, který běží jinde. Pak vynech `opens` a doplň `icon`.

3. Aby nástroj sdílel jazyk a uměl převzít soubory z launcheru, načti v jeho `<head>` pomocný skript:

```html
<script src="../../shared/dilna.js"></script>
```

```js
Dilna.lang                                        // "cs" nebo "en"
Dilna.take().then(files => { /* File[] nebo [] */ }) // soubory puštěné do launcheru
Dilna.save('dil.stl', data)                       // text, bajty nebo Blob
```

V `apps.json` je i název a podtitul. `repo` je potřeba vyplnit, jen když stránka neběží na `github.io`.

## Licence

Vlastní kód je pod MIT, viz [LICENSE](LICENSE). Přibalené knihovny, písma a OpenSCAD mají svoje licence, seznam je v [THIRD_PARTY.md](THIRD_PARTY.md).

Deska štítku je [L-Boxx mini side label](https://www.printables.com/model/783993-l-boxx-mini-side-label) od JFKonstruiert, [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), dělenou verzi upravil KrZaj. Deska i štítky stažené z nástroje jsou **jen pro nekomerční použití**.

Kryty vypínačů jsou [IKEA Styrbar Replacement Faceplate](https://www.printables.com/model/1554541-ikea-styrbar-replacement-faceplate) od jvjv a [IKEA RODRET / SOMRIG Replacement Faceplate](https://www.printables.com/model/939679-ikea-rodret-somrig-replacement-faceplate) od zeroflow, oba pod **GPL 3**. Stejná licence platí i pro soubory stažené ze Switch Plate Icons.
