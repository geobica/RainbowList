import { ml_dsa87 } from "./vendor/ml-dsa.js";

const status_text = document.getElementById("status");

async function signstring(privB64, text){
    const der = Uint8Array.from(atob(privB64), c => c.charCodeAt(0));
    const { secretKey } = ml_dsa87.keygen(der.slice(-32));
    const signature = ml_dsa87.sign(new TextEncoder().encode(text), secretKey);
    return btoa(String.fromCharCode(...signature));
}

async function get_vouches(username){
    const response = await fetch("https://web.jackys.club/api/k/"+encodeURIComponent(username));
    if(!response.ok){
        throw new Error(username+" is not a registered user");
    }
    return (await response.json()).vouches_for;
}

async function vouch(){
    const target = new URLSearchParams(window.location.search).get("name") ?? "";
    const { name = "" } = await browser.storage.local.get("name");
    const { privkey = "" } = await browser.storage.local.get("privkey");
    const { pubkey = "" } = await browser.storage.local.get("pubkey");
    if(name.length==0){
        status_text.textContent = "This page cannot be used while logged out.";
        return;
    }
    const yourname = name.split("@")[0];

    await get_vouches(target.split("@")[0]);
    let vouches_for = await get_vouches(yourname);
    if(!vouches_for.includes(target)){
        const content = name+" vouches for "+target;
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
        vouches_for = await get_vouches(yourname);
        if(!vouches_for.includes(target)){
            throw new Error("Something went wrong on the server side.");
        }
    }
    await browser.storage.local.set({ vouches_for: vouches_for });
    status_text.textContent = name+" now vouches for "+target;
}

vouch().catch(error => {
    status_text.textContent = "Could not send the voucher: "+error.message;
});