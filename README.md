# Street View Blackout

Browser extension that turns Google Maps into a location guessing game: 5 random Street Views, with everything that says where you are blacked out.

## Install
Unzip first and keep the folder; the browser runs the extension from it.

- **Chrome, Edge, Brave, Opera, Vivaldi:** open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, choose this folder.
- **Firefox 128+:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, choose `manifest.json`. Firefox removes it when it closes.
- **Safari:** needs converting with Apple's Xcode first.

Refresh any Google Maps tab that was already open.

## Play
Click the icon from any tab, pick your rules and press **Play 5 rounds**.

- **Street View:** official, unofficial or both.
- **Rules:** moving on or off, and a time limit per round (none, 30 s, 1, 2 or 5 min).
- Drop a pin on the map in the bottom-left corner and press **Guess**. Each round is worth up to 5,000 points, 25,000 in total.
- The X (or Esc) asks before quitting, then shows where you are.

Everything is blacked out only during a game. Ordinary Google Maps is untouched.

## Updating
Replace the files in your folder with the new ones, then press the reload arrow on the extension's card in `chrome://extensions`.

Guess map: [MapLibre](https://maplibre.org) (bundled) with [OpenFreeMap](https://openfreemap.org) tiles, data from OpenStreetMap.

Repo: https://github.com/AdrianK2013/street-view-blackout
