async function update_pulled_tags(){
    const response = await fetch("https://web.jackys.club/allusercategorizations", { method: "POST" });
    if(!response.ok){
        throw new Error(`Request failed: ${response.status}`);
    }

    const allusercategorizations = await response.json();

    await browser.storage.local.set({ source_categorizations: allusercategorizations });
}

browser.runtime.onInstalled.addListener(async (details) => {
  if(details.reason === "install"){
    await update_pulled_tags();
    await browser.storage.local.set({ subscriptions: ["geobica@web.jackys.club"] });
    const { source_categorizations = {} } = await browser.storage.local.get("source_categorizations");
    await browser.runtime.openOptionsPage();
  }
});

browser.runtime.onMessage.addListener((message, sender) => {
    if(message.vouch_for && sender.url.startsWith("https://web.jackys.club/k/")){
        browser.tabs.update(sender.tab.id, { url: browser.runtime.getURL("vouch.html")+"?name="+encodeURIComponent(message.vouch_for) });
    }
});