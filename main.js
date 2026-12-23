function match(value, pattern) {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`^${escaped.replace(/\*/g, ".*")}$`);
  return regex.test(value);
}

function normalize(url) {
  if(url[0]!="*"){
    url = (url[0]=="." ? "*" : "*.")+url;
  }
  return url.includes("/") ? url : url+"/*";
}

function choose_match(domain, candidates) {
  const matching_patterns = candidates.filter(c => match("."+domain+"/", c.pattern));
  const more_specific = (a, b) => match(a.pattern, b.pattern) && !match(b.pattern, a.pattern);
  const leaf_patterns = matching_patterns.filter(a => !matching_patterns.some(b => more_specific(b, a)));
  leaf_patterns.sort((a, b) => b.own-a.own || b.pattern.length-a.pattern.length);
  return leaf_patterns[0];
}

(async () => {
  const { subscriptions = ["geobica@web.jackys.club"] } = await browser.storage.local.get("subscriptions");
  const { source_categorizations = {} } = await browser.storage.local.get("source_categorizations");
  const { own_categorizations = {} } = await browser.storage.local.get("own_categorizations");
  const { name: own_name = "" } = await browser.storage.local.get("name");
  const candidates = [];
  const add_candidates = (categorizations, own) => {
    for(const [url, categories] of Object.entries(categorizations)){
      if(categories.length>0){
        candidates.push({ pattern: normalize(url), categories: categories, own: own });
      }
    }
  };
  for(const name of subscriptions){
    if(name in own_categorizations){
      add_candidates(own_categorizations[name], true);
    }
    if(name in source_categorizations){
      add_candidates(source_categorizations[name], false);
    }
  }

  const current_domain = window.location.hostname;
  const chosen = new Map();
  const color = (root) =>
      root.querySelectorAll("a[href]").forEach((a) => {
        const domain = a.hostname;
        if(!domain || domain==current_domain || domain.endsWith("."+current_domain)){
          return;
        }
        if(!chosen.has(domain)){
          chosen.set(domain, choose_match(domain, candidates));
        }
        const which_match_url = chosen.get(domain);
        if(which_match_url){
          if(which_match_url.categories.includes("ai_generated_content")){
              a.style.setProperty("color", "#ff0000", "important");
          }else if(which_match_url.categories.includes("owner_generated_content")){
              a.style.setProperty("color", "#00ff00", "important");
          }else if(which_match_url.categories.includes("user_generated_content")){
              a.style.setProperty("color", "#ffff00", "important");
          }
        }
      });

  color(document);
  new MutationObserver((ms) => ms.forEach((m) => color(m.target)))
    .observe(document.body, { childList: true, subtree: true });
})();




