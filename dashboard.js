import { ml_dsa87 } from "./vendor/ml-dsa.js";

let privkey = "";
let pubkey = "";
async function publicKeyFromPrivate(privB64) {
    const b64 = (bytes) => btoa(String.fromCharCode(...bytes));
    const der = Uint8Array.from(atob(privB64), c => c.charCodeAt(0));
    const seed = der.slice(22);
    const pub = ml_dsa87.keygen(seed).publicKey;
    return b64([0x30,0x82,0x0a,0x32,0x30,0x0b,0x06,0x09,0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x03,0x13,0x03,0x82,0x0a,0x21,0x00, ...pub]);
}

function sameSet(a, b){
  const setA = new Set(a);
  const setB = new Set(b);

  return setA.size === setB.size &&
    [...setA].every(value => setB.has(value));
}

async function privkeychanged(){
    privkey = privatekey.value;

    try{
        pubkey = await publicKeyFromPrivate(privkey);

        const response = await fetch("https://web.jackys.club/pubkeytoname", { method: "POST" });
        if(!response.ok){
            throw new Error(`Request failed: ${response.status}`);
        }

        const pubkey_to_name = await response.json();
        if(pubkey in pubkey_to_name){
            await update_pulled_tags();
            const { name = "" } = await browser.storage.local.get("name");
            const { own_categorizations = {} } = await browser.storage.local.get("own_categorizations");
            const { source_categorizations = {} } = await browser.storage.local.get("source_categorizations");
            if(!(pubkey_to_name[pubkey] in own_categorizations)){
                own_categorizations[pubkey_to_name[pubkey]] = {};
            }
            if(name.length==0){
                if(name in own_categorizations){
                    for(const url of Object.keys(own_categorizations[name])){
                        if(pubkey_to_name[pubkey] in source_categorizations){
                            if(!(url in source_categorizations[pubkey_to_name[pubkey]])){
                                own_categorizations[pubkey_to_name[pubkey]][url] = own_categorizations[name][url];
                            }else if(!sameSet(source_categorizations[pubkey_to_name[pubkey]][url],own_categorizations[name][url])){
                                own_categorizations[pubkey_to_name[pubkey]][url] = own_categorizations[name][url];
                            }
                        }else{
                            own_categorizations[pubkey_to_name[pubkey]][url] = own_categorizations[name][url];
                        }
                    }
                }
            }
            await browser.storage.local.set({ own_categorizations: own_categorizations });

            document.getElementById("username").textContent = "Logged in as: "+pubkey_to_name[pubkey];
            await browser.storage.local.set({ privkey: privkey });
            await browser.storage.local.set({ pubkey: pubkey });
            await browser.storage.local.set({ name: pubkey_to_name[pubkey] });
        }
    }catch(error){
        console.log(error.message);
    }
}

document.getElementById("privatekey").addEventListener("input", async (event) => {
    await privkeychanged();
});

async function fieldchanged(){
    namefield.value = namefield.value.replace(/[^a-zA-Z0-9_-]/g, '');
    if(namefield.value.length==0||privatekey.value.length==0||url.value.length==0||checkedBoxes.length==0){
        submittablemessage.value = "";
        messagepublickey.value = "";
        messagesignature.value = "";
    }else{
        submittablemessage.value = namefield.value+"@web.jackys.club marks "+url.value+" as "+Array.from(checkedBoxes, item => item.value).join(",");
        messagepublickey.value = await publicKeyFromPrivate(privatekey.value);
        messagesignature.value = await signstring(privatekey.value, submittablemessage.value);
    }
}

async function signstring(privB64, text){
    const der = Uint8Array.from(atob(privB64), c => c.charCodeAt(0));
    const msg = new TextEncoder().encode(text);
    let sig;
    try{
        const key = await crypto.subtle.importKey("pkcs8", der, {name: "ML-DSA-87"}, false, ["sign"]);
        sig = new Uint8Array(await crypto.subtle.sign({name: "ML-DSA-87"}, key, msg));
    }catch{
        const { secretKey } = ml_dsa87.keygen(der.slice(-32));
        sig = ml_dsa87.sign(msg, secretKey);
    }
    return btoa(String.fromCharCode(...sig));
}

async function update_pulled_tags(){
    const response = await fetch("https://web.jackys.club/allusercategorizations", { method: "POST" });
    if(!response.ok){
        throw new Error(`Request failed: ${response.status}`);
    }

    const allusercategorizations = await response.json();

    await browser.storage.local.set({ source_categorizations: allusercategorizations });
    show_totals(allusercategorizations);
}

function show_totals(categorizations_by_user){
    const pages = new Set();
    const domains = new Set();
    const contributors = new Set();
    for(const [user, categorizations] of Object.entries(categorizations_by_user)){
        for(const [url, categories] of Object.entries(categorizations)){
            if(categories.length==0){
                continue;
            }
            const page = url.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
            pages.add(page);
            domains.add(page.split(/[\/?#:]/)[0].replace(/^\*?\./, "").toLowerCase());
            contributors.add(user);
        }
    }
    document.getElementById("pagecount").innerText = pages.size;
    document.getElementById("domaincount").innerText = domains.size;
    document.getElementById("contributorcount").innerText = contributors.size;
}

async function show_unsubmitted_count(){
    const { name = "", own_categorizations = {}, source_categorizations = {} } = await browser.storage.local.get(["name", "own_categorizations", "source_categorizations"]);
    const own = own_categorizations[name] ?? {};
    const submitted = source_categorizations[name] ?? {};
    document.getElementById("unsubmittedcount").innerText = Object.keys(own).filter(url => !sameSet(own[url], submitted[url] ?? [])).length;
}

browser.storage.onChanged.addListener(show_unsubmitted_count);
show_unsubmitted_count();

document.getElementById("userview").addEventListener("input", async () => {
    const typed = userview.value;
    vouchedusers.innerText = "";
    ownwebsites.innerText = "";
    vouchstatus.innerText = "";
    vouchbutton.innerText = "Vouch for "+typed.trim()+"@web.jackys.club";
    vouchbutton.disabled = true;
    if(typed.trim().length==0){
        return;
    }
    const response = await fetch("https://web.jackys.club/api/k/"+encodeURIComponent(typed.trim()));
    console.log(response);
    if(!response.ok){
        return;
    }
    const user = await response.json();
    if(userview.value!=typed){ // in case the name field was edited while the API was loading
        return;
    }
    vouchedusers.innerText = user.vouches_for.join("\n");
    ownwebsites.innerText = user.own_websites.join("\n");
    vouchbutton.value = user.name;
    vouchbutton.disabled = false;
});

document.getElementById("vouchbutton").addEventListener("click", async () => {
    const vouched = vouchbutton.value;
    const { name = "" } = await browser.storage.local.get("name");
    const { privkey = "" } = await browser.storage.local.get("privkey");
    const { pubkey = "" } = await browser.storage.local.get("pubkey");
    if(name.length==0){
        vouchstatus.innerText = "Log in to vouch for someone.";
        return;
    }
    const content = name+" vouches for "+vouched;
    try{
        const response = await fetch("https://web.jackys.club/api/ledgerappend", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                content: content,
                pubkey: pubkey,
                signature: await signstring(privkey, content)
            }),
        });
        if(!response.ok){
            throw new Error(`Request failed: ${response.status}`);
        }
        vouchstatus.innerText = "Submitted: "+content;
    }catch(error){
        vouchstatus.innerText = "Could not vouch for "+vouched+": "+error.message;
    }
});

document.getElementById("submittags").addEventListener("click", async () => {
    const { own_categorizations = {} } = await browser.storage.local.get("own_categorizations");
    const { name = "" } = await browser.storage.local.get("name");
    const { privkey = "" } = await browser.storage.local.get("privkey");
    const { pubkey = "" } = await browser.storage.local.get("pubkey");
    if(name.length==0){
        return;
    }
    let content = [];
    let signature = [];
    if(!(name in own_categorizations)){
        own_categorizations[name] = {};
    }
    for(const url of Object.keys(own_categorizations[name])){
        const marking_string = name+" marks "+url+" as "+(own_categorizations[name][url].join(",") || "none");
        content.push(marking_string);
        signature.push(await signstring(privkey, marking_string));
    }

    const response = await fetch("https://web.jackys.club/api/ledgerappendseveral", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            content: content,
            pubkey: pubkey,
            signature: signature
        }),
    });

    await update_pulled_tags();

    if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
    }

    const result = await response.json();
});

document.getElementById("subscriptions").addEventListener("input", async (event) => {
    const subscriptions = str.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    await browser.storage.local.set({ subscriptions: subscriptions });
});

document.addEventListener("DOMContentLoaded", async () => {
    const { privkey = "" } = await browser.storage.local.get("privkey");
    if(privkey.length>0){
        document.getElementById("privatekey").value = privkey;
    }
    const { subscriptions = ["geobica@web.jackys.club"] } = await browser.storage.local.get("subscriptions");
    document.getElementById("subscriptions").value = subscriptions.join("\n");
    await privkeychanged();
    await update_pulled_tags();
});


async function makekeypair(){
    const b64 = (bytes) => btoa(String.fromCharCode(...bytes));
    try{ // firefox doesn't have this but I guess chrome does
      const k = await crypto.subtle.generateKey({name: "ML-DSA-87"}, true, ["sign", "verify"]);
      storageprivatekey.value = b64(new Uint8Array(await crypto.subtle.exportKey("pkcs8", k.privateKey)));
      storagepublickey.value = b64(new Uint8Array(await crypto.subtle.exportKey("spki", k.publicKey)));
    }catch{
      const seed = crypto.getRandomValues(new Uint8Array(32));
      const pub = ml_dsa87.keygen(seed).publicKey;
      storageprivatekey.value = b64([0x30,0x34,0x02,0x01,0x00,0x30,0x0b,0x06,0x09,0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x03,0x13,0x04,0x22,0x80,0x20, ...seed]);
      storagepublickey.value = b64([0x30,0x82,0x0a,0x32,0x30,0x0b,0x06,0x09,0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x03,0x13,0x03,0x82,0x0a,0x21,0x00, ...pub]);
    }
    await namefieldchanged();
}
async function namefieldchanged(){
    namefield.value = namefield.value.replace(/[^a-zA-Z0-9_-]/g, '');
    if(namefield.value.length==0||storagepublickey.value.length==0){
      postablemessage.value = "";
      postablepublickey.value = "";
      postablesignature.value = "";
    }else{
      postablemessage.value = namefield.value+"@web.jackys.club claims web.jackys.club/k/"+namefield.value;
      postablepublickey.value = storagepublickey.value;
      postablesignature.value = await signstring(storageprivatekey.value, postablemessage.value);
    }
}
document.getElementById("namefield").addEventListener("input", async (event) => {
    const { source_categorizations = {} } = await browser.storage.local.get("source_categorizations");
    document.getElementById("usernametaken").hidden=true;
    if(Object.keys(source_categorizations).includes(namefield.value+"@web.jackys.club")){
        document.getElementById("usernametaken").hidden=false;
    }
    await namefieldchanged();
});
document.getElementById("registerbutton").addEventListener("click", async () => {
    await makekeypair();

    const response = await fetch("https://web.jackys.club/api/ledgerappend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            content: postablemessage.value,
            pubkey: postablepublickey.value,
            signature: postablesignature.value
        }),
    });

    privatekey.value = storageprivatekey.value;

    if(response.ok && usernametaken.hidden){
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([storageprivatekey.value], { type: "text/plain" }));
        link.download = "privatekey_"+namefield.value+".web.jackys.club.txt";
        link.click();
    }
});