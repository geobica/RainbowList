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
  if(!domain_after.includes("?") && !domain_after.endsWith("/")){ // because of youtube links and the like
    domain_after = domain_after+"/";
  }
  let matching_patterns = [];
  for(const c of candidates){
    const path_pattern = c.path_pattern;
    let after_pattern = c.pattern.split("/").slice(1).join("/");
    if(!after_pattern.includes("?")){ // needed if someone submits a pattern without a trailing slash
      if(!after_pattern.endsWith("*") && !after_pattern.endsWith("/")){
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
        const pattern = normalize(url);
        candidates.push({ pattern: pattern, path_pattern: pattern.split("/")[0], categories: categories, own: own });
      }
    }
  };
  trusted_users.push("");
  trusted_users.push(name);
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
  style.textContent = `a[data-square=before]::before, a[data-square=after]::after {
    all: initial !important;
    content: "" !important;
    position: absolute !important;
    display: inline-block !important;
    width: 14px !important;
    height: 14px !important;
    opacity: 0.5 !important;
    pointer-events: none !important;
    background: var(--square-color) !important;
    box-shadow: var(--more-squares) !important;
    font: inherit !important;
    margin-top: calc((1lh - 14px) / 2) !important;
  }`;
  document.documentElement.append(style);

  const draw_squares = (a, colors) => {
    if(!a.dataset.square){
      const free = ["before", "after"].find(which => ["none", "normal"].includes(getComputedStyle(a, "::"+which).content));
      a.dataset.square = free ?? "none";
    }
    const more_squares = [];
    for(let i = 1; i<colors.length; i++){
      more_squares.push((i*16)+"px 0 "+colors[i]);
    }
    a.style.setProperty("--square-color", colors[0]);
    a.style.setProperty("--more-squares", more_squares.join(", "));
  };

  const color_dict = {"ai_generated_content":["#ff5252","#953030"],
                      "owner_generated_content":["#6a7afe","#3e4794"],
                      "user_generated_content":["#00e060","#008338"],
                      "anonymous_owner":["#dba533","#80601e"],
                      "individual_owner":["#00e0fe","#008394"],
                      "organization_owner":["#eb6fff","#894195"],
                      "nuanced":["#feff06","#949504"],
                      "own_page":["#cccccc","#777777"],
                      "known_owner":["#cccccc","#777777"]};

  const { checked_boxes = {"cb_ai_generated_content":true} } = await browser.storage.local.get("checked_boxes");
  const to_include = Object.keys(checked_boxes).filter(c => checked_boxes[c]).map(c => c.substring(3));

  if(window.location.hostname=="www.google.com"||window.location.hostname=="google.com"){


      const color = (root) =>
          [root, ...root.querySelectorAll("a[href]"), ...root.querySelectorAll("cite")].forEach((a) => {
//            console.log(a);
            const domain = a.hostname;
            if(a.tagName=="CITE"){
                console.log(a.tagName);
                const template = document.createElement("template");
                template.innerHTML = a.innerHTML;
                const textOnly = template.content.textContent;
// Source - https://stackoverflow.com/a/67087706
// Posted by Amulya Kashyap, modified by community. See post 'Timeline' for change history
// Retrieved 2026-12-29, License - CC BY-SA 4.0

let searchString = "agencies";
//const regEx = ;

const url =  textOnly.replaceAll(" › ","/").replace(new RegExp(/^https\:\/\//, 'gm'), ``);
//console./log(newstr);

//                const url = textOnly.replaceAll(" › ","/");
console.log(url);
                if(!chosen.has(url)){
                  chosen.set(url, choose_match(url, candidates));
                }
                console.log("check1");
                const which_match_url = chosen.get(url);
                console.log("check2",which_match_url);
                if(which_match_url){
                  const which_colors = Object.keys(color_dict).filter(c => which_match_url.categories.includes(c)).filter(c => to_include.includes(c)).map(c => color_dict[c][0]);
                  console.log(which_colors);
                  if(which_colors.length>0){
                    draw_squares(a.parentElement.parentElement.parentElement.parentElement.parentElement, which_colors);
                  }
                }
                console.log("check3");

            }
            if(!domain || domain==current_domain || domain.endsWith("."+current_domain)){
              return;
            }
            const url = domain+a.pathname+a.search;
            if(!chosen.has(url)){
              chosen.set(url, choose_match(url, candidates));
            }
            const which_match_url = chosen.get(url);
            if(which_match_url){
              const which_colors = Object.keys(color_dict).filter(c => which_match_url.categories.includes(c)).filter(c => to_include.includes(c)).map(c => color_dict[c][0]);
              if(which_colors.length>0){
                draw_squares(a, which_colors);
              }
            }
          });

      color(document);
      new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((node) => {
        if(node.nodeType==Node.ELEMENT_NODE){
          color(node);
        }
      }))).observe(document.body, { childList: true, subtree: true });
  }else{

      const color = (root) =>
          [root, ...root.querySelectorAll("a[href]")].forEach((a) => {
            const domain = a.hostname;
            if(!domain || domain==current_domain || domain.endsWith("."+current_domain)){
              return;
            }
            const url = domain+a.pathname+a.search;
            console.log(url);
            if(!chosen.has(url)){
              chosen.set(url, choose_match(url, candidates));
            }
            const which_match_url = chosen.get(url);
            if(which_match_url){
              const which_colors = Object.keys(color_dict).filter(c => which_match_url.categories.includes(c)).filter(c => to_include.includes(c)).map(c => color_dict[c][0]);
              if(which_colors.length>0){
                draw_squares(a, which_colors);
              }
            }
          });

      color(document);
      new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((node) => {
        if(node.nodeType==Node.ELEMENT_NODE){
          color(node);
        }
      }))).observe(document.body, { childList: true, subtree: true });

  }
})();




