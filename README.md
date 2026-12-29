# RainbowList (beta)

RainbowList is a browser extension that marks websites by whether their content is known to be human-generated or AI-generated, so it's easier to avoid the SEO slop that fills up search results nowadays. There are millions of websites out there, so determining whether every page is legitimate is a monumental undertaking. That's why this extension also has built-in crowdsourcing features, so you can contribute your findings as you browse!

To prevent bad actors from contributing fraudulent ratings, the crowdsourcing mechanic relies on a Web of Trust system. By default, the markings shown to users are those from the list curated by geobica@web.jackys.club, with additional ratings contributed by users within a connected network. You will see ratings submitted by yourself and whatever users you list in the subscriptions textbox below.

## How to install:

The Mozilla install page is at https://addons.mozilla.org/en-US/firefox/addon/rainbowlist/, though that version is out of date, and this extension is being frequently updated at this state (as of 2026-12-29). To install the most recent version on Desktop Firefox:
1. Download the repository from https://github.com/geobica/RainbowList/archive/refs/heads/main.zip
2. Unzip it
3. Visit about:debugging in Firefox (type that into the search bar)
4. Go to the "This Firefox" tab
5. Press "Load Temporary Add-on..."
6. Select the manifest.json

Once added, it will stay installed until you close Firefox, as it is only loaded as a temporary add-on.

You can install the most recent version on Mobile Firefox by installing Firefox Nightly, though the version on the addons page should work on standard Firefox (this has not yet been tested).

It has not been submitted to Google yet, so on Chrome:
1. Download the repository from https://github.com/geobica/RainbowList/archive/refs/heads/main.zip
2. Unzip it
3. Visit chrome://extensions
4. Enable the checkbox for "Developer mode"
5. Click "Load unpacked"
6. Select the folder which contains the manifest.json
