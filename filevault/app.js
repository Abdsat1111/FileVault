// FileVault: browser-side PBKDF2 + AES-GCM decryption.
// Only publish ciphertext in this repository. Never publish your vault password.
const CATALOG = "files/catalog.json";
const ITERATIONS = 600000;
let vaultPassword = "";

const $ = (id) => document.getElementById(id);
const bytes = (b64) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));

async function deriveKey(password, salt) {
  const material = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {name:"PBKDF2", salt, iterations:ITERATIONS, hash:"SHA-256"},
    material, {name:"AES-GCM", length:256}, false, ["decrypt"]
  );
}
async function decryptRecord(record, password) {
  const salt = bytes(record.salt), iv = bytes(record.iv);
  const key = await deriveKey(password, salt);
  const cipher = bytes(record.data);
  const plain = await crypto.subtle.decrypt({name:"AES-GCM",iv,tagLength:128},key,cipher);
  return new Blob([plain], {type:record.type || "application/octet-stream"});
}
function formatSize(n) {
  if (!n) return "0 B";
  const units=["B","KB","MB","GB"]; const i=Math.min(Math.floor(Math.log(n)/Math.log(1024)),3);
  return `${(n/1024**i).toFixed(i?1:0)} ${units[i]}`;
}
function iconFor(name) {
  const ext=(name.split(".").pop()||"FILE").toUpperCase();
  return ext.length>5 ? "FILE" : ext;
}
async function loadCatalog(password) {
  const res=await fetch(CATALOG,{cache:"no-store"});
  if(!res.ok) throw new Error("Could not load files/catalog.json.");
  const catalog=await res.json();
  // The catalog itself is encrypted, so a wrong password cannot reveal filenames.
  const plain=await decryptRecord(catalog,password);
  return JSON.parse(await plain.text());
}
function renderFiles(items) {
  const query=$("search").value.trim().toLowerCase();
  const shown=items.filter(x=>x.name.toLowerCase().includes(query));
  $("file-list").innerHTML="";
  $("count").textContent=`${shown.length} ${shown.length===1?"file":"files"}`;
  $("empty").hidden=shown.length!==0;
  for(const item of shown) {
    const row=document.createElement("div"); row.className="file-row";
    const ico=document.createElement("div"); ico.className="file-icon"; ico.textContent=iconFor(item.name);
    const info=document.createElement("div"); info.className="file-info";
    const name=document.createElement("div"); name.className="file-name"; name.textContent=item.name;
    const size=document.createElement("div"); size.className="file-size"; size.textContent=formatSize(item.size);
    info.append(name,size);
    const btn=document.createElement("button"); btn.className="download"; btn.textContent="Download ↓";
    btn.addEventListener("click",()=>downloadItem(item,btn));
    row.append(ico,info,btn); $("file-list").append(row);
  }
}
async function downloadItem(item,button) {
  button.disabled=true; button.textContent="Decrypting…"; $("vault-error").textContent="";
  try {
    const res=await fetch(item.path);
    if(!res.ok) throw new Error("Could not fetch encrypted file.");
    const record=await res.json();
    const blob=await decryptRecord(record,vaultPassword);
    const url=URL.createObjectURL(blob), a=document.createElement("a");
    a.href=url; a.download=item.name; document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  } catch(e) { $("vault-error").textContent="Download failed. The file may be damaged or the password may be incorrect."; }
  finally { button.disabled=false; button.textContent="Download ↓"; }
}
$("unlock-form").addEventListener("submit",async e=>{
  e.preventDefault(); $("login-error").textContent="";
  const password=$("password").value;
  const button=e.submitter; button.disabled=true; button.textContent="Unlocking…";
  try {
    const files=await loadCatalog(password);
    vaultPassword=password;
    $("login").hidden=true; $("vault").hidden=false; $("status").textContent="Unlocked";
    $("password").value=""; renderFiles(files);
    $("search").oninput=()=>renderFiles(files);
  } catch(err) {
    $("login-error").textContent="Unable to unlock. Check the password and try again.";
  } finally {button.disabled=false;button.innerHTML='Unlock vault <span>→</span>';}
});
$("lock").addEventListener("click",()=>{
  vaultPassword=""; $("vault").hidden=true; $("login").hidden=false;
  $("status").textContent="Locked"; $("file-list").innerHTML=""; $("search").value="";
});
