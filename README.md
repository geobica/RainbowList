# RainbowList (beta)

I have been compiling a long list of websites tagged as either human-generated content, or AI-generated SEO slop, and with that I have put together this browser extension to mark those websites when they appear in search results or on social media.

Below is an example showing the meaning of some colors seen in the DuckDuckGo search results for "cobalt melting point":

![How the extension looks in DuckDuckGo search results for "cobalt melting point"](resources/search_sample.png)

The extension allows you to tag either websites (like `*.github.com/*` is tagged as "user_generated_content") or individual users (`*.github.com/geobica/*` is tagged as "owner_generated_content"), so social media profiles can be tagged as well based on whether they belong to bots or real people.

There are seven tags used to categorize websites:

![The seven colored categories websites can be marked with](resources/categories.png)

I plan to refine these categories and add more as I see fit, and depending on what would be useful for others to categorize pages based on. Because there are millions of websites out there, determining whether every page is legitimate is a monumental undertaking. To help with taht, this extension has built-in crowdsourcing features, so you can contribute your findings as you browse!

This is built in with a Web of Trust system to prevent bad actors from contributing fraudulent ratings, a choice somewhat inspired by [the recent xkcd comic about the topic](https://xkcd.com/3338/). By default, the markings shown to users are those from the list curated by geobica@web.jackys.club, with additional ratings contributed by users within a connected network. You will see ratings submitted by yourself and whatever users you list in the subscriptions textbox as set on the dashboard.

The most helpful thing you can do as a casual user is marking the websites and pages that you know for sure are human authored, such as your own profiles and those of people you know or have been following for a long time.

## How to install:

The Mozilla install page for v0.0.2 is at https://addons.mozilla.org/en-US/firefox/addon/rainbowlist/

To install a potentially buggy but more recent version on Desktop Firefox:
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

## Roadmap:

If anyone would be available to contribute to this project, I have outlined a few issues needing attention:
1. Obfuscated links in Google Search results; some progress has been made but it still needs more care in main.js
2. An easy method of syncing profiles across devices is needed
3. A way to view what you've tagged, what see who contributed what tags would be nice
4. A way to mouse over a box and see details about the tag (like who contributed it, and when) would be useful
5. Protection against DDoS attacks

The next big step in this project is to implement a system for user privacy. I've been working on this in the new_dashboard branch, which does a major refactor on the way that user profiles are set up. The end goal here is to have it so that tag submissions are sent to friends who are adjacent to you in the network, rather than to the centralized server, as a way to have the sort of Web of Trust functionality that I wanted without needing every association to be public knowledge. I am not sure how long this will take to implement; That will depend on whether I can get help from anyone, and how meticulous I want to be in having the implementation be scalable.