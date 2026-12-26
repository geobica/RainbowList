function sameSet(a, b){
  const setA = new Set(a);
  const setB = new Set(b);

  return setA.size === setB.size &&
    [...setA].every(value => setB.has(value));
}

const PERSONAL_CATEGORIES = ["own_page", "known_owner"];

function subscription_tags(url_being_tagged, name, trusted_users, source_categorizations){
    const tags = new Set();
    for(const user of trusted_users){
        if(user==name || !(user in source_categorizations)){
            continue;
        }
        for(const url of Object.keys(source_categorizations[user])){
            if(url_to_tag(url)==url_to_tag(url_being_tagged)){
                for(const category of source_categorizations[user][url]){
                    if(!PERSONAL_CATEGORIES.includes(category)){
                        tags.add(category);
                    }
                }
            }
        }
    }
    return [...tags];
}

async function refresh_button(button){
    if(button.value=="full_url_button"){
        return;
    }
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    const { source_categorizations = {} } = await browser.storage.local.get("source_categorizations");
    const { own_categorizations = {} } = await browser.storage.local.get("own_categorizations");
    const { name = "" } = await browser.storage.local.get("name");
    const { trusted_users = ["geobica@web.jackys.club"] } = await browser.storage.local.get("trusted_users");
    const url_being_tagged = document.getElementById("url_being_tagged").value;

    const color_dict = {"ai_generated_content":["#ff5252","#953030"],
                        "owner_generated_content":["#6a7afe","#3e4794"],
                        "user_generated_content":["#00e060","#008338"],
                        "anonymous_owner":["#dba533","#80601e"],
                        "individual_owner":["#00e0fe","#008394"],
                        "organization_owner":["#eb6fff","#894195"],
                        "nuanced":["#feff06","#949504"],
                        "own_page":["#cccccc","#777777"],
                        "known_owner":["#cccccc","#777777"]};

    button.style.backgroundColor = color_dict[button.value][0];
    if(!(url_being_tagged in (own_categorizations[name] ?? {})) && !(url_being_tagged in (source_categorizations[name] ?? {}))){
        if(subscription_tags(url_being_tagged, name, trusted_users, source_categorizations).includes(button.value)){
            button.style.backgroundColor = color_dict[button.value][1];
        }
    }

    if(name in own_categorizations && name in source_categorizations){
        if(url_being_tagged in own_categorizations[name] && url_being_tagged in source_categorizations[name]){
            if(sameSet(own_categorizations[name][url_being_tagged], source_categorizations[name][url_being_tagged])){
                document.getElementById("unsubmittedchanges").hidden = true;
                delete own_categorizations[name].url_being_tagged;
                if(source_categorizations[name][url_being_tagged].includes(button.value)){
                    button.style.backgroundColor = color_dict[button.value][1];
                }
            }else{
                document.getElementById("unsubmittedchanges").hidden = false;
                if(own_categorizations[name][url_being_tagged].includes(button.value)){
                    button.style.backgroundColor = color_dict[button.value][1];
                }
            }
        }else if(url_being_tagged in own_categorizations[name]){
            if(sameSet(own_categorizations[name][url_being_tagged], [])){
                document.getElementById("unsubmittedchanges").hidden = true;
                delete own_categorizations[name].url_being_tagged;
            }else{
                document.getElementById("unsubmittedchanges").hidden = false;
                if(own_categorizations[name][url_being_tagged].includes(button.value)){
                    button.style.backgroundColor = color_dict[button.value][1];
                }
            }
        }else if(url_being_tagged in source_categorizations[name]){
            document.getElementById("unsubmittedchanges").hidden = true;
            if(source_categorizations[name][url_being_tagged].includes(button.value)){
                button.style.backgroundColor = color_dict[button.value][1];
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
                    button.style.backgroundColor = color_dict[button.value][1];
                }
            }
        }else{
            document.getElementById("unsubmittedchanges").hidden = true;
        }
    }else if(name in source_categorizations){
        if(url_being_tagged in source_categorizations[name]){
            document.getElementById("unsubmittedchanges").hidden = true;
            if(source_categorizations[name][url_being_tagged].includes(button.value)){
                button.style.backgroundColor = color_dict[button.value][1];
            }
        }
    }else{
        document.getElementById("unsubmittedchanges").hidden = true;
    }
}

document.querySelectorAll("button").forEach(async button => {
    button.addEventListener("click", async function() {
        if(button.value=="full_url_button"){
            const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
            const a = new URL(tab.url);
            const full_url = "*."+a.hostname+a.pathname+a.search;
            const domain_path = full_url.split("/")[0];
            let domain_after = full_url.split("/").slice(1).join("/");
            if(!domain_after.includes("?")){ // because of youtube links and the like
                domain_after = domain_after+"/*";
            }
            document.getElementById("url_being_tagged").value = domain_path+"/"+domain_after;
            document.querySelectorAll("button").forEach(b => {
                if(b.value!=button.value){
                    refresh_button(b)
                }
            });
            return;
        }
        const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
        const { source_categorizations = {} } = await browser.storage.local.get("source_categorizations");
        const { own_categorizations = {} } = await browser.storage.local.get("own_categorizations");
        const { name = "" } = await browser.storage.local.get("name");
        if(!(name in own_categorizations)){
            own_categorizations[name] = {};
        }
        const url_being_tagged = document.getElementById("url_being_tagged").value;
        const { trusted_users = ["geobica@web.jackys.club"] } = await browser.storage.local.get("trusted_users");
        const default_tags = subscription_tags(url_being_tagged, name, trusted_users, source_categorizations);
        if(!(url_being_tagged in own_categorizations[name])){
            own_categorizations[name][url_being_tagged] = [...default_tags];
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
        if(!(url_being_tagged in (source_categorizations[name] ?? {})) && sameSet(own_categorizations[name][url_being_tagged], default_tags)){
            delete own_categorizations[name][url_being_tagged];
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

function match(value, pattern){
  const escaped = pattern.replace(/[.+^${}()|[\]\\?]/g, "\\$&");
  const regex = new RegExp(`^${escaped.replace(/\*/g, ".*")}$`);
  return regex.test(value)||regex.test(value.split("?")[0]);
}

function normalize(url){
  if(url[0]!="*"){
    url = (url[0]=="." ? "*" : "*.")+url;
  }
  return url.includes("/") ? url : url+"/*";
}

function choose_match(url, candidates){
  const full_url = "."+url;
  const domain_path = full_url.split("/")[0];
  let domain_after = full_url.split("/").slice(1).join("/");
  if(!domain_after.includes("?")){ // because of youtube links and the like
    domain_after = domain_after+"/";
  }
  let matching_patterns = [];
  for(const c of candidates){
    const path_pattern = c.pattern.split("/")[0];
    let after_pattern = c.pattern.split("/").slice(1).join("/");
    if(!after_pattern.includes("?")){ // needed if someone submits a pattern without a trailing slash
      if(!after_pattern.endsWith("*")){
        after_pattern = after_pattern+"/";
      }
    }
    if(match(domain_path,path_pattern)&&match(domain_after,after_pattern)){
      matching_patterns.push(c);
    }
  }
  const more_specific = (a, b) => match(a.pattern, b.pattern) && !match(b.pattern, a.pattern);
  const leaf_patterns = matching_patterns.filter(a => !matching_patterns.some(b => more_specific(b, a)));
  leaf_patterns.sort((a, b) => b.own-a.own || b.pattern.length-a.pattern.length);
  return leaf_patterns[0];
}

document.addEventListener("DOMContentLoaded", async () => {
    const { name = "" } = await browser.storage.local.get("name");
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });

    const { trusted_users = ["geobica@web.jackys.club"] } = await browser.storage.local.get("trusted_users");
    const { source_categorizations = {} } = await browser.storage.local.get("source_categorizations");
    const { own_categorizations = {} } = await browser.storage.local.get("own_categorizations");
    const candidates = [];
    const add_candidates = (categorizations, own) => {
        for(const [url, categories] of Object.entries(categorizations)){
            if(categories.length>0){
                candidates.push({ pattern: normalize(url), categories: categories, own: own });
            }
        }
    };
    trusted_users.push("");
    for(const subname of trusted_users){
        if(subname in own_categorizations){
            add_candidates(own_categorizations[subname], true);
        }
        if(subname in source_categorizations){
            add_candidates(source_categorizations[subname], false);
        }
    }

    const a = new URL(tab.url);
    const full_url = a.hostname+a.pathname+a.search;
    const chosen_match = choose_match(normalize(full_url),candidates);
    if(chosen_match === undefined){
        document.getElementById("url_being_tagged").value = url_to_tag(new URL(tab.url).hostname);
    }else{
        document.getElementById("url_being_tagged").value = chosen_match.pattern;
    }

    document.querySelectorAll("button").forEach(button => refresh_button(button));

    const link = document.createElement("a");
    link.href = browser.runtime.getURL("dashboard.html");
    link.target = "_blank";
    link.textContent = "the dashboard";
    const area = document.getElementById("taggingasnamearea");
    if(name.length==0){
        area.replaceChildren("Tags will be stored in local storage, and can be submitted by logging in or registering on ", link, ".");
    }else{
        area.replaceChildren("Tagging as "+name+". You can submit your tags through ", link, ".");
    }
});

document.getElementById("url_being_tagged").addEventListener("input", async (event) => {
    document.querySelectorAll("button").forEach(button => refresh_button(button));
});