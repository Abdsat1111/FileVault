# FileVault

Static GitHub Pages frontend. Files are encrypted locally before being committed.
The website decrypts them in the browser after the shared passphrase is entered.

## Requirements
- Node.js 20+
- GitHub Pages
- A strong shared passphrase (14+ characters; use a long random phrase)

## Add files
From the repository root, run:

```bash
node tools/encrypt.mjs "YOUR-LONG-SHARED-PASSPHRASE" "C:\path\to\file.zip" "C:\path\to\file.exe"
```

Commit and push:
- `files/catalog.json`
- all new `files/data/*.json`
- never commit original files or your password

The catalogue is encrypted too, so filenames are not readable from the repository.
Every file uses a fresh salt and nonce with PBKDF2-SHA256 and AES-256-GCM.

## Publish
Create a public GitHub repository, upload the project contents, then:
Settings -> Pages -> Deploy from a branch -> main -> /(root) -> Save.

## Security notes
- GitHub Pages is public. Anyone can download the encrypted JSON blobs, but not read their contents without the passphrase.
- Anyone who knows the passphrase can decrypt all files. Share it only with people you trust.
- A weak password permits offline guessing. Use a long, unique passphrase and do not reuse an account password.
- Browser-side protection cannot stop an authorised visitor from saving or copying a file after decryption.
- Do not commit plaintext files, secrets, or the password.
- This is a simple shared-passphrase vault, not a substitute for audited secure storage.
