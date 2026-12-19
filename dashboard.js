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

document.getElementById("privatekey").addEventListener("input", async (event) => {
    privkey = privatekey.value;
    pubkey = await publicKeyFromPrivate(privkey);
    console.log(pubkey);

    try{
        const response = await fetch("https://web.jackys.club/pubkeytoname", { method: "POST" });
        if(!response.ok){
            throw new Error(`Request failed: ${response.status}`);
        }

        const pubkey_to_name = await response.json();
        console.log("pubkey_to_name");
        console.log(pubkey_to_name);
        console.log(pubkey in pubkey_to_name);
        if(pubkey in pubkey_to_name){
            document.getElementById("username").innerHTML = "Logged in as: "+pubkey_to_name[pubkey];
            await browser.storage.local.set({ privkey: privkey });
            await browser.storage.local.set({ pubkey: pubkey });
            await browser.storage.local.set({ name: pubkey_to_name[pubkey] });
        }
    }catch(error){
        console.log(error.message);
    }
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
    for(const url of Object.keys(own_categorizations)){
        const marking_string = name+" marks "+url+" as "+own_categorizations[url];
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

    if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
    }

    const result = await response.json();
    console.log(result);
});
