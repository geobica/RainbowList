import { ml_dsa87 } from "./vendor/ml-dsa.js";
import { ml_kem1024 } from "./vendor/ml-kem.js";

const b64 = (bytes) => btoa(String.fromCharCode(...bytes)); // note: this might fail if trying to do more than like 100kB
const from_b64 = (text) => Uint8Array.from(atob(text), c => c.charCodeAt(0));
const concat_bytes = (...a) => new Uint8Array(a.flatMap(x => [...x]));

document.getElementById("download_data").addEventListener("click", async () => {
    const { dsa_privkey = "" } = await browser.storage.local.get("dsa_privkey");
    const { kem_privkey = "" } = await browser.storage.local.get("kem_privkey");
    const { pubkeyregistry = {} } = await browser.storage.local.get("pubkeyregistry");
    const { sharedSecret_by_targetpubkey = {} } = await browser.storage.local.get("sharedSecret_by_targetpubkey");
    const { known_users = {} } = await browser.storage.local.get("known_users");
    const { displayname = "" } = await browser.storage.local.get("displayname");
    const { left_code = "" } = await browser.storage.local.get("left_code");

    const all_data = {"dsa_privkey":dsa_privkey,
                     "kem_privkey":kem_privkey,
                     "pubkeyregistry":pubkeyregistry,
                     "sharedSecret_by_targetpubkey":sharedSecret_by_targetpubkey,
                     "known_users":known_users,
                     "displayname":displayname,
                     "left_code":left_code};

    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(all_data, null, 2)], { type: "application/json" }));
    link.download = "RainbowList_"+displayname+"_userdata.json";
    link.click();
});

document.getElementById("upload_data").addEventListener("click", () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";

    input.addEventListener("change", async () => {
        try{
            const parsed = JSON.parse(await input.files[0].text());
            const defaults = { dsa_privkey: "",
                                kem_privkey: "",
                                pubkeyregistry: {},
                                sharedSecret_by_targetpubkey: {},
                                known_users: {},
                                displayname: "",
                                left_code: "" };
            const all_data = {};
            for(const key in defaults){
                const value = parsed?.[key];
                all_data[key] = value;
            }
            const me = all_data.pubkeyregistry[all_data.left_code];
            all_data.dsa_pubkey = me.dsapubkey;
            all_data.kem_pubkey = me.kempubkey;
            for(const [k, v] of Object.entries(all_data.sharedSecret_by_targetpubkey ?? {})){
                if(typeof v !== "string"){
                    all_data.sharedSecret_by_targetpubkey[k] = Uint8Array.from(Object.values(v));
                }
            }
            await browser.storage.local.set(all_data);
        }catch(e){
            console.log(e.message);
        }
    });
    input.click();
});

async function makekeypair_dsa(){
    // ML-DSA
    let dsa_privkey = 0;
    let dsa_pubkey = 0;
    const seed = crypto.getRandomValues(new Uint8Array(32));
    const pub = ml_dsa87.keygen(seed).publicKey;
    dsa_privkey = b64([0x30,0x34,0x02,0x01,0x00,0x30,0x0b,0x06,0x09,0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x03,0x13,0x04,0x22,0x80,0x20, ...seed]);
    dsa_pubkey = b64([0x30,0x82,0x0a,0x32,0x30,0x0b,0x06,0x09,0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x03,0x13,0x03,0x82,0x0a,0x21,0x00, ...pub]);
    await browser.storage.local.set({ dsa_privkey });
    await browser.storage.local.set({ dsa_pubkey });
}
async function makekeypair_kem(){
    // ML-KEM
    let kem_privkey = 0;
    let kem_pubkey = 0;
    const seed = crypto.getRandomValues(new Uint8Array(64));
    const pub = ml_kem1024.keygen(seed).publicKey;
    kem_privkey = b64([0x30,0x54,0x02,0x01,0x00,0x30,0x0b,0x06,0x09,0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x04,0x03,0x04,0x42,0x80,0x40, ...seed]);
    kem_pubkey = b64([0x30,0x82,0x06,0x32,0x30,0x0b,0x06,0x09,0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x04,0x03,0x03,0x82,0x06,0x21,0x00, ...pub]);
    await browser.storage.local.set({ kem_privkey });
    await browser.storage.local.set({ kem_pubkey });
}
async function publicKeyFromPrivate(privB64){
    const der = Uint8Array.from(atob(privB64), c => c.charCodeAt(0));
    const seed = der.slice(22);
    const pub = ml_dsa87.keygen(seed).publicKey;
    return b64([0x30,0x82,0x0a,0x32,0x30,0x0b,0x06,0x09,0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x03,0x13,0x03,0x82,0x0a,0x21,0x00, ...pub]);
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
async function retrieve_pubkey_registry(){
    const response = await fetch("https://web.jackys.club/api/getpubkeyregistry", {method: "POST"});
    const pubkeyregistry = await response.json();
    await browser.storage.local.set({ pubkeyregistry });
    return pubkeyregistry;
}
async function check_packet_for_new_identity(packet){
    // ML-KEM-1024 ciphertext length is 1568
    // signature length is 4627
    if(packet.length !== 6196 || packet[0] !== 1){
        return null;
    }

    const kemCt = packet.slice(1, 1569);
    const sig = packet.slice(1569);

    let { kem_pubkey = "" } = await browser.storage.local.get("kem_pubkey");
    const signed = new TextEncoder().encode(b64(concat_bytes(from_b64(kem_pubkey).slice(-1568), kemCt)));
    let { pubkeyregistry = {} } = await browser.storage.local.get("pubkeyregistry");

    const sender = Object.keys(pubkeyregistry).find(k => ml_dsa87.verify(sig, signed, from_b64(pubkeyregistry[k].dsapubkey).slice(-2592)));
    if(!sender){
        return null;
    }

    let { sharedSecret_by_targetpubkey = {} } = await browser.storage.local.get("sharedSecret_by_targetpubkey");
    const { kem_privkey } = await browser.storage.local.get("kem_privkey");
    const { secretKey } = ml_kem1024.keygen(from_b64(kem_privkey).slice(-64));
    sharedSecret_by_targetpubkey[pubkeyregistry[sender].kempubkey] = ml_kem1024.decapsulate(kemCt, secretKey);
    await browser.storage.local.set({ sharedSecret_by_targetpubkey });
    let { known_users = {} } = await browser.storage.local.get("known_users");
    if(Object.keys(known_users).includes(pubkeyregistry[sender].kempubkey)){
        return null;
    }
    known_users[pubkeyregistry[sender].kempubkey] = {displayname: "Unknown",
                                                     pfp: "None",
                                                     pull_from: false,
                                                     send_to: false,
                                                     on_friends_list: false,
                                                     info_sent_ts: null,
                                                     dsapubkey: pubkeyregistry[sender].dsapubkey,
                                                     kempubkey: pubkeyregistry[sender].kempubkey};
    await browser.storage.local.set({ known_users });
    return pubkeyregistry[sender].kempubkey;
}
async function check_packet_for_user_info(packet){
    console.log("packet");
    // 12 byte iv + 16 byte tag is the minimum
    if(packet.length < 28){
        return null;
    }

    const iv = packet.slice(0, 12);
    const ct = packet.slice(12);

    const { sharedSecret_by_targetpubkey = {} } = await browser.storage.local.get("sharedSecret_by_targetpubkey");

    for(const targetpubkey of Object.keys(sharedSecret_by_targetpubkey)){
        const sharedSecret = sharedSecret_by_targetpubkey[targetpubkey]
        const base = await crypto.subtle.importKey("raw", sharedSecret, "HKDF", false, ["deriveKey"]);
        const key = await crypto.subtle.deriveKey(
                { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: new Uint8Array(0) },
                base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
        try{
            const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);

            const message = new TextDecoder().decode(plain);

            const message_parsed = Object.fromEntries(
              message.split("\n").filter(line => line.includes(":")).map(line => {
                const i = line.indexOf(":");
                return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
              })
            );

            let { invite_code = "" } = await browser.storage.local.get("invite_code");
            let { known_users = {} } = await browser.storage.local.get("known_users");
            let viable = false;
            console.log(message_parsed["Invite Code"]==invite_code);
            if(message_parsed["Invite Code"]==invite_code){
                viable = true;
            }
            console.log(Object.keys(known_users).includes(targetpubkey));
            if(Object.keys(known_users).includes(targetpubkey)){
                if(known_users[targetpubkey].info_sent_ts){
                    viable = true;
                }
            }
            if(viable){
                known_users[targetpubkey].displayname = message_parsed["Display Name"];
                known_users[targetpubkey].pull_from = true;
                known_users[targetpubkey].send_to = true;
                known_users[targetpubkey].on_friends_list = true;
                await browser.storage.local.set({ known_users });
            }


            return new TextDecoder().decode(plain);
        }catch{
        }
    }
    return null;
}
function createTableWithInnerHTML(data){
    let tableHTML = '<table border="1"><tr>';
    if(data.length==0){
        return null;
    }
    Object.keys(data[0]).forEach(key => {
        tableHTML += `<th>${key}</th>`;
    });

    tableHTML += '</tr>';

    data.forEach(item => {
        tableHTML += '<tr>';
        Object.values(item).forEach(value => {
            tableHTML += `<td>${value}</td>`;
        });
        tableHTML += '</tr>';
    });

    tableHTML += '</table>';

    return tableHTML;
}
async function check_for_lake_messages(){
    await retrieve_pubkey_registry();

    const response = await (await fetch("https://web.jackys.club/api/getlakemessagessince?since_ts="+0)).arrayBuffer();

    const view = new DataView(response);

    let pos = 0;
    while (pos < response.byteLength){
        const len = view.getUint32(pos);
        const packet = new Uint8Array(response, pos + 4, len);
        await check_packet_for_new_identity(new Uint8Array(response, pos + 4, len));
        pos += 4 + len;
    }

    pos = 0;
    while (pos < response.byteLength){
        const len = view.getUint32(pos);
        const packet = new Uint8Array(response, pos + 4, len);
        const message = await check_packet_for_user_info(new Uint8Array(response, pos + 4, len));
        if(message){
        }

        pos += 4 + len;
    }
    let { known_users = {} } = await browser.storage.local.get("known_users");
    let friendslist_table = [];
    for(const ku_pubkey of Object.keys(known_users)){
        if(known_users[ku_pubkey].on_friends_list){
            if(!known_users[ku_pubkey].info_sent_ts){
                let { displayname = "" } = await browser.storage.local.get("displayname");
                let { left_code = "" } = await browser.storage.local.get("left_code");
                let { sharedSecret_by_targetpubkey = {} } = await browser.storage.local.get("sharedSecret_by_targetpubkey");
                const message = "Display Name: "+displayname.replace(/[^a-zA-Z0-9_-]/g, '')+"\nPFP: none\nInvite Code: "+left_code+"ykm";

                const next_message = await encryptMessage(message, sharedSecret_by_targetpubkey[ku_pubkey]);

                const response_3 = await fetch("https://web.jackys.club/api/addlakemessage", {
                    method: "POST",
                    headers: { "Content-Type": "application/octet-stream" },
                    body: from_b64(next_message),
                });
            }
            friendslist_table.push({"Name": known_users[ku_pubkey].displayname,
                                      "Pull from": known_users[ku_pubkey].pull_from,
                                      "Send to": known_users[ku_pubkey].send_to});
        }
    }
    document.getElementById("friendslist").innerHTML = createTableWithInnerHTML(friendslist_table);
}

document.addEventListener("DOMContentLoaded", async () => {
    let { displayname = "" } = await browser.storage.local.get("displayname");
    document.getElementById("displayname").value = displayname;
    let { pubkeyregistry = {} } = await browser.storage.local.get("pubkeyregistry");
    pubkeyregistry = await retrieve_pubkey_registry();
    if(Object.keys(pubkeyregistry).length==0){
        pubkeyregistry = await retrieve_pubkey_registry();
    }
    const { dsa_privkey = "" } = await browser.storage.local.get("dsa_privkey");
    if(dsa_privkey.length>0){
        //replace the dashboard with the logged in screen
        //and check that they key is legit
        let dsa_pubkey = await publicKeyFromPrivate(dsa_privkey);
        let left_code = "";
        for(const code of Object.keys(pubkeyregistry)){
            if(pubkeyregistry[code].dsapubkey==dsa_pubkey){
                left_code = code;
            }
        }
        if(left_code.length==0){
            console.log("ERROR");
        }else{
            await browser.storage.local.set({ left_code });
            document.getElementById("loggedinaccounttab").hidden = false;
            let { invite_code = "" } = await browser.storage.local.get("invite_code");
            document.getElementById("invidecode_shown").innerText = invite_code;

            await check_for_lake_messages();
        }
    }else{
        if(true){
        }
        //well, this is just wait, so remove this else
    }
});
document.getElementById("displayname").addEventListener("input", async (event) => {
    document.getElementById("displayname").value = document.getElementById("displayname").value.replace(/[^a-zA-Z0-9_-]/g, '');
    await browser.storage.local.set({ displayname: document.getElementById("displayname").value });
});
async function encryptMessage(text, sharedSecret){
    const base = await crypto.subtle.importKey("raw",sharedSecret,"HKDF",false,["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32),info: new Uint8Array(0) },base,{ name: "AES-GCM", length: 256 },false,["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12)); // new for every message
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text)));
    return b64(concat_bytes(iv, ct));
}
document.getElementById("invitecode").addEventListener("input", async (event) => {
    const code_used = document.getElementById("invitecode").value;
    if(code_used.length==6){
        const { pubkeyregistry = {} } = await browser.storage.local.get("pubkeyregistry");
        if(Object.keys(pubkeyregistry).includes(code_used.substring(0, 3))){
            const pubkeys_to_use = pubkeyregistry[code_used.substring(0, 3)];

            let left_code = "";
            let { dsa_pubkey: dsa_pubkey_ = "" } = await browser.storage.local.get("dsa_pubkey");
            let { kem_pubkey: kem_pubkey_ = "" } = await browser.storage.local.get("kem_pubkey");

            for(const code of Object.keys(pubkeyregistry)){
                if(pubkeyregistry[code].dsapubkey==dsa_pubkey_){
                    left_code = code;
                }
            }
            let { dsa_pubkey = "" } = await browser.storage.local.get("dsa_pubkey");
            let { kem_pubkey = "" } = await browser.storage.local.get("kem_pubkey");
            let { dsa_privkey = "" } = await browser.storage.local.get("dsa_privkey");
            if(left_code.length==0){
                //submit some public keys
                if(dsa_pubkey_.length==0){
                    await makekeypair_dsa();
                }
                if(kem_pubkey_.length==0){
                    await makekeypair_kem();
                }
                ({ dsa_pubkey = "" } = await browser.storage.local.get("dsa_pubkey"));
                ({ kem_pubkey = "" } = await browser.storage.local.get("kem_pubkey"));
                ({ dsa_privkey = "" } = await browser.storage.local.get("dsa_privkey"));
                const content = dsa_pubkey + "," + kem_pubkey;

                const response = await fetch("https://web.jackys.club/api/addpubkeytoregistry", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        dsapubkey: dsa_pubkey,
                        kempubkey: kem_pubkey,
                        signature: await signstring(dsa_privkey, content)
                    }),
                });
                left_code = (await response.json()).code;
                await browser.storage.local.set({ left_code });
                pubkeyregistry[left_code] = {"dsapubkey": dsa_pubkey,"kempubkey":kem_pubkey};
            }else{
                ({ dsa_pubkey = "" } = await browser.storage.local.get("dsa_pubkey"));
                ({ kem_pubkey = "" } = await browser.storage.local.get("kem_pubkey"));
                ({ dsa_privkey = "" } = await browser.storage.local.get("dsa_privkey"));
            }

            const { cipherText, sharedSecret } = ml_kem1024.encapsulate(from_b64(pubkeys_to_use.kempubkey).slice(22));
            let { sharedSecret_by_targetpubkey = {} } = await browser.storage.local.get("sharedSecret_by_targetpubkey");
            if(!Object.keys(sharedSecret_by_targetpubkey).includes(pubkeys_to_use.kempubkey)){
                sharedSecret_by_targetpubkey[pubkeys_to_use.kempubkey] = sharedSecret;
                await browser.storage.local.set({ sharedSecret_by_targetpubkey });
                const signature = from_b64(await signstring(dsa_privkey, b64(concat_bytes(from_b64(pubkeys_to_use.kempubkey).slice(-1568), cipherText))));

                const to_inviter = concat_bytes(new Uint8Array([1]), cipherText, signature);
                const response_2 = await fetch("https://web.jackys.club/api/addlakemessage", {
                    method: "POST",
                    headers: { "Content-Type": "application/octet-stream" },
                    body: to_inviter,
                });
            }

            // now the user actually sends the name
            let { displayname = "" } = await browser.storage.local.get("displayname");
            const message = "Display Name: "+displayname.replace(/[^a-zA-Z0-9_-]/g, '')+"\nPFP: none\nInvite Code: "+code_used;


            let { known_users = {} } = await browser.storage.local.get("known_users");
            if(Object.keys(known_users).includes(pubkeys_to_use.kempubkey)){
                return null;
            }
            known_users[pubkeys_to_use.kempubkey] = {displayname: "Unknown",
                                                             pfp: "None",
                                                             pull_from: false,
                                                             send_to: false,
                                                             on_friends_list: false,
                                                             info_sent_ts: Date.now(),
                                                             dsapubkey: pubkeys_to_use.dsapubkey,
                                                             kempubkey: pubkeys_to_use.kempubkey};
            await browser.storage.local.set({ known_users });

            const next_message = await encryptMessage(message, sharedSecret_by_targetpubkey[pubkeys_to_use.kempubkey]);

            const response_3 = await fetch("https://web.jackys.club/api/addlakemessage", {
                method: "POST",
                headers: { "Content-Type": "application/octet-stream" },
                body: from_b64(next_message),
            });
        }
    }
});
document.getElementById("button_invitecode").addEventListener("click", async () => {
    const { left_code = "" } = await browser.storage.local.get("left_code");
    const chars = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const code = Array.from({ length: 3 }, () =>
      chars[Math.floor(Math.random() * chars.length)]
    ).join("");
    const invite_code = left_code+code;
    document.getElementById("invidecode_shown").innerText = invite_code;
    await browser.storage.local.set({ invite_code });
    await browser.storage.local.set({ invite_code_ts: Date.now() });
});
document.getElementById("pull_from_lake_button").addEventListener("click", async () => {
    await check_for_lake_messages();
});