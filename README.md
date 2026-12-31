# Street View Blackout

Browser extension that drops you somewhere random, with everything that says where you are blacked out.

## Install
Unzip first and keep the folder; the browser runs the extension from it.

- **Chrome, Edge, Brave, Opera, Vivaldi:** open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, choose this folder.
- **Firefox 128+:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, choose `manifest.json`. Firefox removes it when it closes.
- **Safari:** needs converting with Apple's Xcode first.

Refresh any Google Maps tab that was already open.

## Use
Click the icon from any tab to jump to a random Street View. The ticks choose official, unofficial or both, and apply from the next click.

Use the map in the bottom-left corner to drop a pin on where you think you are, then press **Guess** to see how far off you were.

Everything is blacked out only during a round the extension started. Ordinary Google Maps is untouched. The X (or Esc) asks if you give up, then shows the answer.

## Updating
Replace the files in your folder with the new ones, then press the reload arrow on the extension's card in `chrome://extensions`.

Guess map: [MapLibre](https://maplibre.org) (bundled) with [OpenFreeMap](https://openfreemap.org) tiles, data from OpenStreetMap.

Repo: https://github.com/AdrianK2013/street-view-blackout
