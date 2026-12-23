function sameSet(a, b){
  const setA = new Set(a);
  const setB = new Set(b);

  return setA.size === setB.size &&
    [...setA].every(value => setB.has(value));
}

const PERSONAL_CATEGORIES = ["own_page", "known_owner"];

async function refresh_button(button){
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    const { source_categorizations = {} } = await browser.storage.local.get("source_categorizations");
    const { own_categorizations = {} } = await browser.storage.local.get("own_categorizations");
    const { name = "" } = await browser.storage.local.get("name");
    const { subscriptions = ["geobica@web.jackys.club"] } = await browser.storage.local.get("subscriptions");
    const url_being_tagged = document.getElementById("url_being_tagged").value;

    let tagged_by_subscription = false;
    if(!PERSONAL_CATEGORIES.includes(button.value)){
        for(const user of subscriptions){
            if(user==name || !(user in source_categorizations)){
                continue;
            }
            for(const url of Object.keys(source_categorizations[user])){
                if(url_to_tag(url)==url_to_tag(url_being_tagged)){
                    if(source_categorizations[user][url].includes(button.value)){
                        tagged_by_subscription = true;
                    }
                }
            }
        }
    }

    button.style.backgroundColor = tagged_by_subscription ? "#777777" : "";
    if(name in own_categorizations && name in source_categorizations){
        if(url_being_tagged in own_categorizations[name] && url_being_tagged in source_categorizations[name]){
            if(sameSet(own_categorizations[name][url_being_tagged], source_categorizations[name][url_being_tagged])){
                document.getElementById("unsubmittedchanges").hidden = true;
                delete own_categorizations[name].url_being_tagged;
                if(source_categorizations[name][url_being_tagged].includes(button.value)){
                    button.style.backgroundColor = "#777777";
                }
            }else{
                document.getElementById("unsubmittedchanges").hidden = false;
                if(own_categorizations[name][url_being_tagged].includes(button.value)){
                    button.style.backgroundColor = "#777777";
                }
            }
        }else if(url_being_tagged in own_categorizations[name]){
            if(sameSet(own_categorizations[name][url_being_tagged], [])){
                document.getElementById("unsubmittedchanges").hidden = true;
                delete own_categorizations[name].url_being_tagged;
            }else{
                document.getElementById("unsubmittedchanges").hidden = false;
                if(own_categorizations[name][url_being_tagged].includes(button.value)){
                    button.style.backgroundColor = "#777777";
                }
            }
        }else if(url_being_tagged in source_categorizations[name]){
            document.getElementById("unsubmittedchanges").hidden = true;
            if(source_categorizations[name][url_being_tagged].includes(button.value)){
                button.style.backgroundColor = "#777777";
            }
        }else{
            document.getElementById("unsubmittedchanges").hidden = true;
        }
    }else if(name in own_categorizations){
        if(url_being_tagged in own_categorizations[name]){
            if(sameSet(own_categorizations[name][url_being_tagged], [])){
                document.getElementById("unsubmittedchanges").hidden = true;
                delete own_categorizations[name].url_being_tagged;
            }else{
                document.getElementById("unsubmittedchanges").hidden = false;
                if(own_categorizations[name][url_being_tagged].includes(button.value)){
                    button.style.backgroundColor = "#777777";
                }
            }
        }
    }else if(name in source_categorizations){
        if(url_being_tagged in source_categorizations[name]){
            document.getElementById("unsubmittedchanges").hidden = true;
            if(source_categorizations[name][url_being_tagged].includes(button.value)){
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
        const url_being_tagged = document.getElementById("url_being_tagged").value;
        if(!(url_being_tagged in own_categorizations[name])){
            own_categorizations[name][url_being_tagged] = [];
            if(name in source_categorizations){
                if(url_being_tagged in source_categorizations[name]){
                    own_categorizations[name][url_being_tagged] = source_categorizations[name][url_being_tagged];
                }
            }
        }
        if(own_categorizations[name][url_being_tagged].includes(this.value)){
            own_categorizations[name][url_being_tagged] = own_categorizations[name][url_being_tagged].filter(item => item !== this.value);
        }else{
            own_categorizations[name][url_being_tagged].push(this.value);
        }
        await browser.storage.local.set({ own_categorizations });
        await refresh_button(this);
    });
    await refresh_button(button);
});

function url_to_tag(url){
  let url_to_use = "";
  url_to_use = url.replace(/\/\*$/, "");
  if(url_to_use.startsWith("www.")){
    url_to_use = url_to_use.slice(4);
  }
  if(url_to_use[0]!="*"){
    if(url_to_use[0]!="."){
      url_to_use = "."+url_to_use;
    }
    url_to_use = "*"+url_to_use;
  }
  url_to_use = url_to_use+"/*";
  return url_to_use;
}

document.addEventListener("DOMContentLoaded", async () => {
    const { name = "" } = await browser.storage.local.get("name");
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    document.getElementById("url_being_tagged").value = url_to_tag(new URL(tab.url).hostname);
    document.querySelectorAll("button").forEach(button => refresh_button(button));
    if(name.length==0){
        document.getElementById("taggingasnamearea").innerHTML = 'Tags will be stored in local storage, and can be submitted by logging in or registering on <a href="'+browser.runtime.getURL("dashboard.html")+'" target="_blank">the dashboard</a>.';
    }else{
        document.getElementById("taggingasnamearea").innerHTML = 'Tagging as '+name+'. You can submit your tags through <a href="'+browser.runtime.getURL("dashboard.html")+'" target="_blank">the dashboard</a>.'
    }
});

document.getElementById("url_being_tagged").addEventListener("input", async (event) => {
    document.querySelectorAll("button").forEach(button => refresh_button(button));
});