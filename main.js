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
  for(const subname of subscriptions){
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
        if(!chosen.has(domain)){
          chosen.set(domain, choose_match(domain, candidates));
        }
        const which_match_url = chosen.get(domain);
        if(which_match_url){
          if(which_match_url.categories.includes("ai_generated_content")){
              draw_square(a, "#ff0000");
          }else if(which_match_url.categories.includes("owner_generated_content")){
              draw_square(a, "#00ff00");
          }else if(which_match_url.categories.includes("user_generated_content")){
              draw_square(a, "#ffff00");
          }
        }
      });

  color(document);
  new MutationObserver((ms) => ms.forEach((m) => color(m.target)))
    .observe(document.body, { childList: true, subtree: true });
})();




