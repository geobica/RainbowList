import { ml_dsa87 } from "./vendor/ml-dsa.js";
import { ml_kem1024 } from "./vendor/ml-kem.js";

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
    const { name = "" } = await browser.storage.local.get("name");
    if(name.length>0){
        const { privkey = "" } = await browser.storage.local.get("privkey");
        privatekey.value = privkey;
    }else{
        document.getElementById("username").textContent = "Checking keys...";
        let thisprivkey = privatekey.value;

        try{
            let pubkey = await publicKeyFromPrivate(thisprivkey);

            const response = await fetch("https://web.jackys.club/pubkeytoname", { method: "POST" });
            if(!response.ok){
                throw new Error(`Request failed: ${response.status}`);
            }

            const pubkey_to_name = await response.json();
            if(pubkey in pubkey_to_name){
                await update_pulled_tags();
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
                loginsection.style.backgroundColor = "#ccffcc";
                logout.disabled = false;
                const [user, host] = pubkey_to_name[pubkey].split("@");
                vouchlink.value = "https://"+host+"/k/"+user;
                vouchlinkstatus.innerText = "Click to copy";
                vouchlinksection.hidden = false;
                await browser.storage.local.set({ privkey: thisprivkey });
                privatekey.value = thisprivkey;
                await browser.storage.local.set({ pubkey: pubkey });
                await browser.storage.local.set({ name: pubkey_to_name[pubkey] });
                await check_who_is_vouched_for();
            }else{
                document.getElementById("username").textContent = "Invalid key. You are not currently logged in.";
            }
        }catch(error){
            console.log(error.message);
            document.getElementById("username").textContent = "Invalid key. You are not currently logged in.";
        }
    }
}

function show_panel(panel){
    if(panel=="login"){
        registertogglebutton.style.backgroundColor = "";
        logintogglebutton.style.backgroundColor = "#777777";
        registersection.style.visibility = "hidden";
        loginsection.style.visibility = "visible";
    }else{
        registertogglebutton.style.backgroundColor = "#777777";
        logintogglebutton.style.backgroundColor = "";
        registersection.style.visibility = "visible";
        loginsection.style.visibility = "hidden";
    }
}

document.getElementById("registertogglebutton").addEventListener("click", async () => {
    show_panel("register");
});
document.getElementById("logintogglebutton").addEventListener("click", async () => {
    show_panel("login");
});

document.getElementById("privatekey").addEventListener("input", async (event) => {
    await privkeychanged();
});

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

async function update_trusted_users(){
    const { subscriptions = ["geobica@web.jackys.club"] } = await browser.storage.local.get(["subscriptions"]);
    const { source_vouchers = {} } = await browser.storage.local.get(["source_vouchers"]);
    const trusted_users = new Set(subscriptions);
    for(let degree = 1; degree<=2; degree++){
        for(const user of [...trusted_users]){
            if(user in source_vouchers){
                for(const vouched of source_vouchers[user]){
                    trusted_users.add(vouched);
                }
            }
        }
    }
    await browser.storage.local.set({ trusted_users: [...trusted_users] });
}

async function update_pulled_tags(){
    const response = await fetch("https://web.jackys.club/allusercategorizations", { method: "POST" });
    if(!response.ok){
        throw new Error(`Request failed: ${response.status}`);
    }

    const allusercategorizations = await response.json();

    await browser.storage.local.set({ source_categorizations: allusercategorizations });
    show_totals(allusercategorizations);

    const vouchers_response = await fetch("https://web.jackys.club/allvouchers", { method: "POST" });
    if(vouchers_response.ok){
        await browser.storage.local.set({ source_vouchers: await vouchers_response.json() });
    }
    await update_trusted_users();

    const { name = "" } = await browser.storage.local.get(["name"]);
    const { own_categorizations = {} } = await browser.storage.local.get(["own_categorizations"]);
    if(name in allusercategorizations && name in own_categorizations){
        const submitted = allusercategorizations[name];
        for(const url of Object.keys(own_categorizations[name])){
            if(url in submitted && sameSet(own_categorizations[name][url], submitted[url])){
                delete own_categorizations[name][url];
            }
        }
    }
    await browser.storage.local.set({ own_categorizations: own_categorizations });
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
        await check_who_is_vouched_for();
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
    const subscriptions = event.target.value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    await browser.storage.local.set({ subscriptions: subscriptions });
    await update_trusted_users();
});

document.addEventListener("DOMContentLoaded", async () => {
    const { displayname = "" } = await browser.storage.local.get("displayname");
    document.getElementById("displaynamefield").value = displayname;

    const { checked_boxes = {"cb_ai_generated_content":true} } = await browser.storage.local.get("checked_boxes");
    for(const cb of document.getElementsByClassName("cb")){
        if(!(cb.value in checked_boxes)){
            checked_boxes[cb.value] = false;
        }
        cb.checked = checked_boxes[cb.value];
        await browser.storage.local.set({ checked_boxes });
    }

    const { name = "" } = await browser.storage.local.get("name");
    const { privkey = "" } = await browser.storage.local.get("privkey");
    const { pubkey = "" } = await browser.storage.local.get("pubkey");
    if(privkey.length>0){
        show_panel("login");
        privatekey.value = privkey;
    }else{
        show_panel("register");
    }
    const { subscriptions = ["geobica@web.jackys.club"] } = await browser.storage.local.get("subscriptions");
    document.getElementById("subscriptions").value = subscriptions.join("\n");
    if(name.length>0){
        document.getElementById("username").textContent = "Logged in as: "+name;
        loginsection.style.backgroundColor = "#ccffcc";
        logout.disabled = false;
        const [user, host] = name.split("@");
        vouchlink.value = "https://"+host+"/k/"+user;
        vouchlinkstatus.innerText = "Click to copy";
        vouchlinksection.hidden = false;
    }
    await update_pulled_tags();
});


async function makekeypair(){
    // ML-DSA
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
async function makekeypair_kem(){
    // ML-KEM
    const b64 = (bytes) => btoa(String.fromCharCode(...bytes));
    let kem_privkey = 0;
    let kem_pubkey = 0;
      const seed = crypto.getRandomValues(new Uint8Array(64));
      const pub = ml_kem1024.keygen(seed).publicKey;
      kem_privkey = b64([0x30,0x54,0x02,0x01,0x00,0x30,0x0b,0x06,0x09,0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x04,0x03,0x04,0x42,0x80,0x40, ...seed]);
      kem_pubkey = b64([0x30,0x82,0x06,0x32,0x30,0x0b,0x06,0x09,0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x04,0x03,0x03,0x82,0x06,0x21,0x00, ...pub]);
    await browser.storage.local.set({ kem_privkey: kem_privkey });
    await browser.storage.local.set({ kem_pubkey: kem_pubkey });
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
        show_panel("login");
        privkeychanged();
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([storageprivatekey.value], { type: "text/plain" }));
        link.download = "privatekey_"+namefield.value+".web.jackys.club.txt";
        link.click();
    }
});
document.getElementById("logout").addEventListener("click", async () => {
    const dialog = document.getElementById("logoutdialog");
    dialog.returnValue = ""; // the default is "Not yet", in case it gets closed some other way
    dialog.showModal();
    await new Promise(resolve => dialog.addEventListener("close", resolve, { once: true }));
    if(dialog.returnValue!="yes"){
        return;
    }

    const { name = "" } = await browser.storage.local.get("name");
    const { own_categorizations = {} } = await browser.storage.local.get("own_categorizations");
    const { source_categorizations = {} } = await browser.storage.local.get("source_categorizations");
    if(name.length>0){
        if(name in own_categorizations){
            own_categorizations[""] = own_categorizations[name];
            delete own_categorizations[name];
        }
        await browser.storage.local.set({ own_categorizations: own_categorizations });
    }

    await browser.storage.local.remove(["privkey", "pubkey", "name", "vouches_for"]);
    document.getElementById("privatekey").value = "";
    document.getElementById("storageprivatekey").value = "";
    document.getElementById("storagepublickey").value = "";
    document.getElementById("username").textContent = "You are not currently logged in.";
    loginsection.style.backgroundColor = "";
    logout.disabled = true;
    vouchlinksection.hidden = true;
});
document.getElementById("downloadtags").addEventListener("click", async () => {
    const { name = "" } = await browser.storage.local.get("name");
    const { own_categorizations = {} } = await browser.storage.local.get("own_categorizations");
    const { source_categorizations = {} } = await browser.storage.local.get("source_categorizations");

    if(name in own_categorizations){
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([JSON.stringify(own_categorizations[name], null, 2)], { type: "application/json" }));
        if(name.length>0){
            link.download = "localtags_"+name.split("@")[0]+"."+name.split("@")[1]+".json";
        }else{
            link.download = "localtags_loggedout.json";
        }
        link.click();
    }
});
document.getElementById("loginexisting").addEventListener("click", () => {
    show_panel("login");
    privatekey.focus();
});
document.getElementById("vouchlink").addEventListener("click", async () => {
    vouchlink.select();
    await navigator.clipboard.writeText(vouchlink.value);
    vouchlinkstatus.innerText = "Copied!";
});
async function check_who_is_vouched_for(){
    const { name = "" } = await browser.storage.local.get("name");
    const response = await fetch("https://web.jackys.club/api/k/"+encodeURIComponent(name.split("@")[0]));
    if(response.ok){
        const user = await response.json();
        await browser.storage.local.set({ vouches_for: user.vouches_for });
    }
}

for(const cb of document.getElementsByClassName("cb")){
    cb.addEventListener("click", async () => {
        const { checked_boxes = {"cb_ai_generated_content":true} } = await browser.storage.local.get("checked_boxes");
        checked_boxes[cb.value] = cb.checked;
        await browser.storage.local.set({ checked_boxes });
    });
}
document.getElementById("syncbutton").addEventListener("click", async () => {
    document.getElementById("syncdialog").hidden = false;
    const { privkey = "" } = await browser.storage.local.get("privkey");
    let pubkey = await publicKeyFromPrivate(privkey);
    document.getElementById("localsynccode").innerText = pubkey.substring(pubkey.length - 6);
    document.getElementById("remotesynccode").value = "";
    const { kem_privkey: kem_privkey_ = "" } = await browser.storage.local.get("kem_privkey");
    const { kem_pubkey: kem_pubkey_ = "" } = await browser.storage.local.get("kem_pubkey");
    if(kem_privkey_.length==0||kem_pubkey_.length==0){
        await makekeypair_kem();
    }
    const { kem_privkey = "" } = await browser.storage.local.get("kem_privkey");
    const { kem_pubkey = "" } = await browser.storage.local.get("kem_pubkey");
    try{
        const content = document.getElementById("localsynccode").innerText;
        const response = await fetch("https://web.jackys.club/api/tracklocalsynccode", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                localsynccodevalue: content,
                pubkey: pubkey,
                signature: await signstring(privkey, content),
                mlkempubkey: kem_pubkey
            }),
        });
        if(!response.ok){
            throw new Error(`Request failed: ${response.status}`);
        }
    }catch(error){
        console.log("error",error);
    }
});
document.getElementById("remotesynccode").addEventListener("input", async (event) => {
    if(document.getElementById("remotesynccode").value.length>=6){
        try{
            const content = document.getElementById("remotesynccode").value;
            const { privkey = "" } = await browser.storage.local.get("privkey");
            let pubkey = await publicKeyFromPrivate(privkey);

            const response = await fetch("https://web.jackys.club/api/checkremotesynccode", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    remotesynccodevalue: content,
                    pubkey: pubkey,
                    signature: await signstring(privkey, content)
                }),
            });
            const response_json = await response.json();
            if(!response.ok){
                throw new Error(`Request failed: ${response.status}`);
            }
            document.getElementById("syncdialog").hidden = true;
            document.getElementById("hashartdialog").hidden = false;
            document.getElementById("hashart_astext").innerText = response_json.hashseed;
            await browser.storage.local.set({ targetkempubkey: response_json.targetkempubkey });
            await browser.storage.local.set({ targetdsapubkey: response_json.targetdsapubkey });
        }catch(error){
            console.log("error",error);
        }
    }
});
document.getElementById("donebutton").addEventListener("click", async () => {
    try{
        const content = document.getElementById("localsynccode").innerText;
        const { privkey = "" } = await browser.storage.local.get("privkey");
        let pubkey = await publicKeyFromPrivate(privkey);

        const response = await fetch("https://web.jackys.club/api/checksynccodedone", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                localsynccodevalue: content,
                pubkey: pubkey,
                signature: await signstring(privkey, content)
            }),
        });
        const response_json = await response.json();
        if(!response.ok){
            throw new Error(`Request failed: ${response.status}`);
        }
        document.getElementById("syncdialog").hidden = true;
        document.getElementById("hashartdialog").hidden = false;
        document.getElementById("hashart_astext").innerText = response_json.hashseed;
        await browser.storage.local.set({ targetkempubkey: response_json.targetkempubkey });
        await browser.storage.local.set({ targetdsapubkey: response_json.targetdsapubkey });
    }catch(error){
        console.log("error",error);
    }
});
async function encrypt_message(content, targetkempubkey){
    const b64 = (bytes) => btoa(String.fromCharCode(...bytes));
    const from_b64 = (text) => Uint8Array.from(atob(text), c => c.charCodeAt(0));
    const { cipherText, sharedSecret } = ml_kem1024.encapsulate(from_b64(targetkempubkey).slice(22));
    const key = await crypto.subtle.importKey("raw", sharedSecret, "AES-GCM", false, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, new TextEncoder().encode(content));
    return b64([...cipherText, ...iv, ...new Uint8Array(encrypted)]);
}
async function decrypt_message(message, kem_privkey){
    const from_b64 = (text) => Uint8Array.from(atob(text), c => c.charCodeAt(0));
    const bytes = from_b64(message);
    const { secretKey } = ml_kem1024.keygen(from_b64(kem_privkey).slice(22));
    const sharedSecret = ml_kem1024.decapsulate(bytes.slice(0, 1568), secretKey);
    const key = await crypto.subtle.importKey("raw", sharedSecret, "AES-GCM", false, ["decrypt"]);
    const text = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(1568, 1580) }, key, bytes.slice(1580));
    return new TextDecoder().decode(text);
}

document.getElementById("hashart_yes").addEventListener("click", async () => {
    // send the username, pfp, and private key all encrypted with the other device's public key
    // if the API says the other device hasn't clicked yes, put "Click yes on the other device to confirm, then click yes again here."
    const { targetkempubkey = "" } = await browser.storage.local.get("targetkempubkey");
    const { targetdsapubkey = "" } = await browser.storage.local.get("targetdsapubkey");
    const { privkey = "" } = await browser.storage.local.get("privkey");
    const { displayname = "" } = await browser.storage.local.get("displayname");
    const plaintext_message = "Display name: "+displayname+"\nPrivate key: "+privkey;
    const message = await encrypt_message(plaintext_message, targetkempubkey);

    try{
        let pubkey = await publicKeyFromPrivate(privkey);

        const response = await fetch("https://web.jackys.club/api/deliveruserdata", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                message: message,
                pubkey: pubkey,
                signature: await signstring(message, content),
                target_mldsa_key: targetdsapubkey
            }),
        });
        const response_json = await response.json();
        if(response_json.message_recieved){
            const { kem_privkey = "" } = await browser.storage.local.get("kem_privkey");

            const decrypted_message = await decrypt_message(response_json.message,kem_privkey);

            // the private key from the other client
            console.log(decrypted_message);
        }else{
            console.log("click again");
        }
    }catch(error){
        console.log("error",error);
    }
});
document.getElementById("displaynamefield").addEventListener("input", async (event) => {
    await browser.storage.local.set({ displayname: document.getElementById("displaynamefield").value });
});