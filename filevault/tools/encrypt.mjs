// Run with Node.js 20+:
//   node tools/encrypt.mjs "your shared vault password" "path/to/file1.zip" "path/to/file2.exe"
// This writes encrypted file records and an encrypted catalogue under files/.
// Commit ONLY the generated encrypted files, never the originals or password.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { randomBytes, pbkdf2Sync, createCipheriv } from "node:crypto";

const [password, ...inputs] = process.argv.slice(2);
if (!password || inputs.length === 0) {
  console.error('Usage: node tools/encrypt.mjs "password" file1 [file2 ...]');
  process.exit(1);
}
if (password.length < 14) {
  console.error("Use a long shared passphrase (at least 14 characters).");
  process.exit(1);
}
const iterations=600000;
function encrypt(buffer) {
  const salt=randomBytes(16), iv=randomBytes(12);
  const key=pbkdf2Sync(password,salt,iterations,32,"sha256");
  const cipher=createCipheriv("aes-256-gcm",key,iv);
  const data=Buffer.concat([cipher.update(buffer),cipher.final(),cipher.getAuthTag()]);
  return {v:1,iterations,salt:salt.toString("base64"),iv:iv.toString("base64"),data:data.toString("base64")};
}
await mkdir("files/data",{recursive:true});
const items=[];
for (const input of inputs) {
  const content=await readFile(input);
  const id=randomBytes(12).toString("hex");
  const name=basename(input);
  const record=encrypt(content);
  const path=join("files","data",`${id}.json`).replaceAll("\\","/");
  await writeFile(path,JSON.stringify(record));
  items.push({name,size:content.length,type:"application/octet-stream",path});
  console.log(`Encrypted ${name} -> ${path}`);
}
const catalog=encrypt(Buffer.from(JSON.stringify(items)));
await writeFile("files/catalog.json",JSON.stringify(catalog));
console.log(`\nEncrypted catalogue with ${items.length} file(s).`);
console.log("Commit files/catalog.json and files/data/*.json to GitHub. Do not commit originals.");
