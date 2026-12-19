document.querySelectorAll("button").forEach(async button => {
    button.addEventListener("click", async function() {
        const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
        const { own_categorizations = {} } = await browser.storage.local.get("own_categorizations");
        if(!(new URL(tab.url).hostname in own_categorizations)){
            own_categorizations[new URL(tab.url).hostname] = [];
        }
        if(own_categorizations[new URL(tab.url).hostname].includes(this.value)){
            button.style.backgroundColor = "";
            own_categorizations[new URL(tab.url).hostname] = own_categorizations[new URL(tab.url).hostname].filter(item => item !== this.value);
        }else{
            button.style.backgroundColor = "#777777";
            own_categorizations[new URL(tab.url).hostname].push(this.value);
        }
        await browser.storage.local.set({ own_categorizations });
    });
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    const { own_categorizations = {} } = await browser.storage.local.get("own_categorizations");
    const trimmed_url = new URL(tab.url).hostname;
    button.style.backgroundColor = "";
    if(trimmed_url in own_categorizations){
        if(own_categorizations[new URL(tab.url).hostname].includes(button.value)){
            button.style.backgroundColor = "#777777";
        }
    }
});

document.addEventListener("DOMContentLoaded", async () => {
    const { name = "" } = await browser.storage.local.get("name");
    if(name.length==0){
        document.getElementById("taggingasnamearea").innerHTML = 'Tags will be stored in local storage, and can be submitted by logging in or registering on <a href="'+browser.runtime.getURL("dashboard.html")+'" target="_blank">the dashboard</a>.';
    }else{
        document.getElementById("taggingasnamearea").innerHTML = 'Tagging as '+name+'. You can submit your tags through <a href="'+browser.runtime.getURL("dashboard.html")+'" target="_blank">the dashboard</a>.'
    }
});