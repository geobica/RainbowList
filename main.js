function match(value, pattern) {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`^${escaped.replace(/\*/g, ".*")}$`);
  return regex.test(value);
}

(async () => {
  const { subscriptions = ["geobica@web.jackys.club"] } = await browser.storage.local.get("subscriptions");
  const { source_categorizations = {} } = await browser.storage.local.get("source_categorizations");
  const { own_categorizations = {} } = await browser.storage.local.get("own_categorizations");
  let url_list = {};
  console.log(own_categorizations);
  for(const name of subscriptions){
    if(name in source_categorizations){
      for(const url of Object.keys(source_categorizations[name])){
        if(source_categorizations[name][url].length>0){
          let url_to_use = "";
          url_to_use = url.replace(/\/\*$/, "");
          console.log(url_to_use);
          if(url_to_use[0]!="*"){
            if(url_to_use[0]!="."){
              url_to_use = "."+url_to_use;
            }
            url_to_use = "*"+url_to_use;
          }
          url_list[url_to_use] = source_categorizations[name][url];
        }
      }
    }
    if(name in own_categorizations){
      for(const url of Object.keys(own_categorizations[name])){
        if(own_categorizations[name][url].length>0){
          let url_to_use = "";
          url_to_use = url.replace(/\/\*$/, "");
          console.log(url_to_use);
          if(url_to_use[0]!="*"){
            if(url_to_use[0]!="."){
              url_to_use = "."+url_to_use;
            }
            url_to_use = "*"+url_to_use;
          }
          url_list[url_to_use] = own_categorizations[name][url];
        }
      }
    }
  }

  const current_domain = window.location.hostname;
  let processed_current_domain = ""+current_domain;
  if(processed_current_domain[0]!="."){
    processed_current_domain = "."+processed_current_domain;
  }
  processed_current_domain = "*"+processed_current_domain;

  const color = (root) =>
    root.querySelectorAll("a[href]").forEach((a) => {
      let processed_url = a.href.replace("https://","").replace("http://","");
      if(processed_url[0]!="."){
        processed_url = "."+processed_url;
      }
      let processed_domain = processed_url.split("/")[0];
      let processed_after_domain = processed_url.split("/").slice(1).join("/");

      let any_match = false;
      let which_match_url = "";
      for(const match_url of Object.keys(url_list)){
        if(match(processed_domain,match_url)&&(!match(processed_domain,processed_current_domain))){
          any_match = true;
          which_match_url = match_url;
        }
      }
      if(any_match){
        if(url_list[which_match_url].includes("ai_generated_content")){
            a.style.setProperty("color", "#ff0000", "important");
        }else if(url_list[which_match_url].includes("owner_generated_content")){
            a.style.setProperty("color", "#00ff00", "important");
        }else if(url_list[which_match_url].includes("user_generated_content")){
            a.style.setProperty("color", "#ffff00", "important");
        }
      }
    });

  color(document);
  new MutationObserver((ms) => ms.forEach((m) => color(m.target)))
    .observe(document.body, { childList: true, subtree: true });
})();