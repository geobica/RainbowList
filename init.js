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
  }
});