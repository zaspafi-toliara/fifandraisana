# ZA SPaFi Toliara – Android app (members)

A small Android app that opens the members' page
`https://zaspafi-toliara.github.io/fifandraisana/mpikambana.html` full screen.
It uses the live website, so **changes to the website appear in the app without a new APK**.
A new APK is only needed when something in this `android/` folder changes.

- Android 5.0 and newer, no Chrome needed.
- Works offline after it has been opened once with internet (same as the website).
- Links to other sites (Facebook, WhatsApp…) open outside the app.
- The phone's back button goes back inside the page before closing the app.

## 1. Once: add the two secrets on GitHub

The APK is signed with the key in `release.jks`. That file and `SIGNING-SECRETS.txt`
stay on this computer (they are in `.gitignore`, never pushed). **Keep a copy in a safe place**:
without the key, a new APK cannot update the app already installed.

On github.com → repository **fifandraisana** → **Settings** → **Secrets and variables** → **Actions**
→ **New repository secret**, add (values are in `SIGNING-SECRETS.txt`):

| Name | Value |
|---|---|
| `ANDROID_KEYSTORE_PASSWORD` | the password |
| `ANDROID_KEYSTORE_BASE64` | the long line |

## 2. Build

Push to GitHub as usual. The workflow `.github/workflows/android.yml` runs by itself
when `android/` changes (or by hand: **Actions** → **Android app** → **Run workflow**).
It takes about 5 minutes. The APK is then at:

https://github.com/zaspafi-toliara/fifandraisana/releases/download/android-app/ZA-SPaFi-Toliara.apk

The members' login page shows a "Alaivo ny app Android" button with this link
(`ANDROID_APK` in `assets/js/config.js`).

## 3. Install on a phone

1. Open the link, download `ZA-SPaFi-Toliara.apk`, open it.
2. Android asks to allow installing from this source (Chrome / Files) → allow, then **Install**.
3. If Play Protect warns about an unknown developer: **More details → Install anyway**.

## If the website address changes

Edit `HOME`, `HOST` and `PATH` at the top of
`app/src/main/java/mg/zaspafi/toliara/MainActivity.java` and the link in
`app/src/main/assets/offline.html`, then push (a new APK is built).
