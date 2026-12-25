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

//console.log("run tests:");
//let matchables = [{ pattern: normalize("*.example.com/*"), categories: ["categories"], own: true },
//                  { pattern: normalize("*.example.com/page/*"), categories: ["categories"], own: true },
//                  { pattern: normalize("*.example.com/page*"), categories: ["categories"], own: true },
//                  { pattern: normalize("*.youtube.com/watch?v=dQw4w9WgXcQ"), categories: ["categories"], own: true },
//                  { pattern: normalize("*.youtube.com/watch?v=*"), categories: ["categories"], own: true },
//                  { pattern: normalize("*.youtube.com/watch/*"), categories: ["categories"], own: true },
//                  { pattern: normalize("*.news.com/?month=*&year=2011"), categories: ["categories"], own: true },
//                  { pattern: normalize("*.news.com/?month=*&year=2011*"), categories: ["categories"], own: true },
//                  { pattern: normalize("*.youtube.com/watch"), categories: ["categories"], own: true },];
//console.log(choose_match("example.com",matchables));
//console.log(choose_match("example.com/",matchables));
//console.log(choose_match("example.com/page",matchables));
//console.log(choose_match("example.com/page/",matchables));
//console.log(choose_match("example.com/page/alice",matchables));
//console.log(choose_match("virus.com/a.example.com/page/alice",matchables));
//console.log(choose_match("www.youtube.com/watch?v=dQw4w9WgXcQ",matchables));
//console.log(choose_match("www.youtube.com/watch?v=dQw4w9WgXcQ/",matchables));
//console.log(choose_match("www.youtube.com/watch?v=somethingelse",matchables));
//console.log(choose_match("news.com/?month=01&year=2011",matchables));
//console.log(choose_match("news.com/?month=01&year=2011&day=02",matchables));

function ask_for_vouch(name,target){
    return new Promise(resolve => {
        const dialog = document.createElement("dialog");
        const message = document.createElement("p");
        const yes = document.createElement("button");
        const no = document.createElement("button");

        message.textContent = "You are logged in as "+name+"</br>Would you like to vouch for "+target+"?";
        yes.textContent = "Yes, I know this person";
        no.textContent = "No";

        yes.addEventListener("click", () => dialog.close("yes"));
        no.addEventListener("click", () => dialog.close("no"));
        dialog.addEventListener("close", () => {
            dialog.remove();
            resolve(dialog.returnValue=="yes");
        });

        dialog.append(message, yes, no);
        document.body.append(dialog);
        dialog.showModal();
    });
}

let proposed_vouch = false;

(async () => {
  const { name = "" } = await browser.storage.local.get("name");
  if(window.location.hostname=="web.jackys.club"&&!proposed_vouch&&name.length>0){
    const { vouches_for = [] } = await browser.storage.local.get("vouches_for");
    if(window.location.pathname.startsWith("/k/")){
        if(!(vouches_for.includes(window.location.pathname.split("/")[2]+"@"+window.location.hostname)||name==window.location.pathname.split("/")[2]+"@"+window.location.hostname)){
            if(await ask_for_vouch(name,window.location.pathname.split("/")[2]+"@"+window.location.hostname)){
                browser.runtime.sendMessage({ vouch_for: window.location.pathname.split("/")[2]+"@"+window.location.hostname });
            }
        }
        proposed_vouch = true;
    }
  }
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

  const current_domain = window.location.hostname;
  const chosen = new Map();

  // checked to not mess with the weird "img:first-child" rule used in the CSS of geobica.com
  const style = document.createElement("style");
  style.textContent = `a[data-wot-square=before]::before, a[data-wot-square=after]::after {
    all: initial !important;
    content: "" !important;
    position: absolute !important;
    display: inline-block !important;
    width: 14px !important;
    height: 14px !important;
    opacity: 0.4 !important;
    pointer-events: none !important;
    background: var(--wot-square-color) !important;
    font: inherit !important;
    margin-top: calc((1lh - 14px) / 2) !important;
  }`;
  document.documentElement.append(style);

  const draw_square = (a, square_color) => {
    if(!a.dataset.wotSquare){
      const free = ["before", "after"].find(which => ["none", "normal"].includes(getComputedStyle(a, "::"+which).content));
      a.dataset.wotSquare = free ?? "none";
    }
    a.style.setProperty("--wot-square-color", square_color);
  };
  const color = (root) =>
      root.querySelectorAll("a[href]").forEach((a) => {
        const domain = a.hostname;
        if(!domain || domain==current_domain || domain.endsWith("."+current_domain)){
          return;
        }
        const url = domain+a.pathname+a.search;
        if(!chosen.has(url)){
          chosen.set(url, choose_match(url, candidates));
        }
        const which_match_url = chosen.get(url);
        if(which_match_url){
          if(which_match_url.categories.includes("ai_generated_content")){
              draw_square(a, "#ff0000");
          }else if(which_match_url.categories.includes("owner_generated_content")){
              draw_square(a, "#0000ff");
          }else if(which_match_url.categories.includes("user_generated_content")){
              draw_square(a, "#00ff00");
          }
        }
      });

  color(document);
  new MutationObserver((ms) => ms.forEach((m) => color(m.target)))
    .observe(document.body, { childList: true, subtree: true });
})();




