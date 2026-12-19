console.log("drsrsdrsdrsdrsdrsdrsdrsdrsdrsdTRSDRSD");

(async () => {
//  const { subscriptions = [] } = await browser.storage.local.get("subscriptions");
  const { source_categorizations = {} } = await browser.storage.local.get("source_categorizations");
  let url_list = [];
  for(const name of Object.keys(source_categorizations)){
    for(const url of Object.keys(source_categorizations[name])){
      if(source_categorizations[name][url].length>0){
        url_list.push(url);
      }
    }
  }

  const color = (root) =>
    root.querySelectorAll("a[href]").forEach((a) => {
      if (url_list.has(norm(a.href))) a.style.setProperty("color", "#ff0000", "important");
    });

  color(document);
  new MutationObserver((ms) => ms.forEach((m) => color(m.target)))
    .observe(document.body, { childList: true, subtree: true });
})();