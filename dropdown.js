function sameSet(a, b){
  const setA = new Set(a);
  const setB = new Set(b);

  return setA.size === setB.size &&
    [...setA].every(value => setB.has(value));
}

async function refresh_button(button){
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    const { source_categorizations = {} } = await browser.storage.local.get("source_categorizations");
    const { own_categorizations = {} } = await browser.storage.local.get("own_categorizations");
    const { name = "" } = await browser.storage.local.get("name");
    const trimmed_url = new URL(tab.url).hostname;
    button.style.backgroundColor = "";
    if(name in own_categorizations && name in source_categorizations){
        if(trimmed_url in own_categorizations[name] && trimmed_url in source_categorizations[name]){
            if(sameSet(own_categorizations[name][trimmed_url], source_categorizations[name][trimmed_url])){
                document.getElementById("unsubmittedchanges").hidden = true;
                delete own_categorizations[name].trimmed_url;
                if(source_categorizations[name][trimmed_url].includes(button.value)){
                    button.style.backgroundColor = "#777777";
                }
            }else{
                document.getElementById("unsubmittedchanges").hidden = false;
                if(own_categorizations[name][trimmed_url].includes(button.value)){
                    button.style.backgroundColor = "#777777";
                }
            }
        }else if(trimmed_url in own_categorizations[name]){
            if(sameSet(own_categorizations[name][trimmed_url], [])){
                document.getElementById("unsubmittedchanges").hidden = true;
                delete own_categorizations[name].trimmed_url;
            }else{
                document.getElementById("unsubmittedchanges").hidden = false;
                if(own_categorizations[name][trimmed_url].includes(button.value)){
                    button.style.backgroundColor = "#777777";
                }
            }
        }else if(trimmed_url in source_categorizations[name]){
            document.getElementById("unsubmittedchanges").hidden = true;
            if(source_categorizations[name][trimmed_url].includes(button.value)){
                button.style.backgroundColor = "#777777";
            }
        }else{
            document.getElementById("unsubmittedchanges").hidden = true;
        }
    }else if(name in own_categorizations){
        if(trimmed_url in own_categorizations[name]){
            if(sameSet(own_categorizations[name][trimmed_url], [])){
                document.getElementById("unsubmittedchanges").hidden = true;
                delete own_categorizations[name].trimmed_url;
            }else{
                document.getElementById("unsubmittedchanges").hidden = false;
                if(own_categorizations[name][trimmed_url].includes(button.value)){
                    button.style.backgroundColor = "#777777";
                }
            }
        }
    }else if(name in source_categorizations){
        if(trimmed_url in source_categorizations[name]){
            document.getElementById("unsubmittedchanges").hidden = true;
            if(source_categorizations[name][trimmed_url].includes(button.value)){
                button.style.backgroundColor = "#777777";
            }
        }
    }else{
        document.getElementById("unsubmittedchanges").hidden = true;
    }
}

document.querySelectorAll("button").forEach(async button => {
    button.addEventListener("click", async function() {
        const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
        const { source_categorizations = {} } = await browser.storage.local.get("source_categorizations");
        const { own_categorizations = {} } = await browser.storage.local.get("own_categorizations");
        const { name = "" } = await browser.storage.local.get("name");
        if(!(name in own_categorizations)){
            own_categorizations[name] = {};
        }
        if(!(new URL(tab.url).hostname in own_categorizations[name])){
            own_categorizations[name][new URL(tab.url).hostname] = [];
            if(name in source_categorizations){
                if(new URL(tab.url).hostname in source_categorizations[name]){
                    own_categorizations[name][new URL(tab.url).hostname] = source_categorizations[name][new URL(tab.url).hostname];
                }
            }
        }
        if(own_categorizations[name][new URL(tab.url).hostname].includes(this.value)){
            own_categorizations[name][new URL(tab.url).hostname] = own_categorizations[name][new URL(tab.url).hostname].filter(item => item !== this.value);
        }else{
            own_categorizations[name][new URL(tab.url).hostname].push(this.value);
        }
        await browser.storage.local.set({ own_categorizations });
        await refresh_button(this);
    });
    await refresh_button(button);
});

document.addEventListener("DOMContentLoaded", async () => {
    const { name = "" } = await browser.storage.local.get("name");
    if(name.length==0){
        document.getElementById("taggingasnamearea").innerHTML = 'Tags will be stored in local storage, and can be submitted by logging in or registering on <a href="'+browser.runtime.getURL("dashboard.html")+'" target="_blank">the dashboard</a>.';
    }else{
        document.getElementById("taggingasnamearea").innerHTML = 'Tagging as '+name+'. You can submit your tags through <a href="'+browser.runtime.getURL("dashboard.html")+'" target="_blank">the dashboard</a>.'
    }
});