🔵 **You:** can you make me a extensino for any browser where it covers with black boxes like this when you are in any street view unofficial or official and also it removes all stret names on bottom universally on any street view and lastly make it so you cnat copy any data under black boxes and make the extension no way to know where you are and also when oyu click the extension if you are in google map it randomly opens any street view and there a tick to choose if you want both one and thats it you cant choose zero though and these ticks choose official or unofficial

🟠 **Claude:** **Your extension is ready: Street View Blackout.** Download `street-view-blackout.zip` and unzip it.

**Install it**
- **Chrome, Edge, Brave, Opera:** go to `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the unzipped folder. Keep that folder, because the browser runs the extension from it.
- **Firefox:** go to `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and pick `manifest.json`. Firefox removes it each time you close it.
- **Safari:** this version won't work there without converting it in Apple's Xcode.

Then refresh Google Maps once.

**What it does**
- **Black boxes:** they cover the address and mini-map, fit exactly, and grow when you hover. They work on official and unofficial photos.
- **Street names:** gone from the road.
- **No copying:** the address text under the box is wiped, and copy and right-click are off in Street View.
- **No clues:** the web address, tab title, place names, Share button and report link are hidden too.
- **Refreshing is safe:** you come back to the same spot with the boxes still on.
- **Random spot:** click the icon on Google Maps and it takes you somewhere random. You can tick Official, Unofficial or both, but never neither. Changing a tick counts from your next click.

**Good to know**
- **The X shows the answer.** Closing Street View opens the map at that spot, so only press it when you give up.
- **It isn't cheat-proof.** Someone who knows a browser's developer tools could still dig out the location.
- **Google could break it.** If they redesign Maps, the boxes or random button may need a fix.

I tested the boxes on real Google Maps, and the full extension in Chrome with a stand-in Maps page, so your install is its first full run on the real site. I haven't tried it in Firefox, or on maps built into other websites.

The code is on [GitHub](https://github.com/AdrianK2013/street-view-blackout). I skipped Vercel and the artifact because an extension has no web page to show.
