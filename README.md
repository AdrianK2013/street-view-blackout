# Street View Blackout

Browser extension that turns Google Maps into a location guessing game: random Street Views from around the world, with everything that says where you are removed.

## Install
Unzip first and keep the folder; the browser runs the extension from it.

- **Chrome, Edge, Brave, Opera, Vivaldi:** open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, choose this folder.
- **Firefox 128+:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, choose `manifest.json`. Firefox removes it when it closes.
- **Safari:** needs converting with Apple's Xcode first.

Refresh any Google Maps tab that was already open.

## Play
Click the icon from any tab, pick your rules and press **Play**.

- **Classic:** 5 rounds. Drop a pin and press **Guess** (or space). Up to 5,000 points per round, 25,000 in total.
- **Country streak:** click the country you think you're in. One wrong guess ends it.
- **Movement:** moving, no moving, or frozen (NMPZ: no moving, panning or zooming).
- **Time per round:** none, 10 s, 30 s, 1 min or 2 min.
- **Street View:** official (Google's cars), unofficial (people's photos) or both.

Press **R** to go back to the start of the round. Ordinary Google Maps is untouched.

## Updating
Replace the files in your folder with the new ones, then click the extension's icon. It loads the new version by itself.

Guess map: [MapLibre](https://maplibre.org) (bundled) with [OpenFreeMap](https://openfreemap.org) tiles, data from OpenStreetMap. Country shapes: Natural Earth, via [world-atlas](https://github.com/topojson/world-atlas).

Repo: https://github.com/AdrianK2013/street-view-blackout
