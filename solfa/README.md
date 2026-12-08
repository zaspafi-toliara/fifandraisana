# Fianarana Solfa (inside the ZA SPaFi site)

Copy of the project `Documents/ZASpsafi/fianarana solfa`, adapted to the members' app:
open it from the members' page (Hafa → 🎵 Fianarana Solfa, or the button on Fandraisana), or `…/solfa/`.

- **No separate login**: it uses the login of the members' page (same phone). Not logged in → button to log in there, then it comes back here.
- **Everyone**: 📚 Lesona, 📖 Hira (read, play each voice, speed…), 🎯 pitch meter. Works offline after the first visit (`solfa/sw.js`).
- **Vaomiera Hira sy mozika, Birao, Mpandrindra** (right `solfa` in `Code.gs`): ✍️ Fanoratana, 🎙 Hirao, and
  **📢 Zarao ao amin'ny Hira** = the song goes to the Google Sheet (tab *Hira solfa*) and appears in 📖 Hira for all members
  (🎼 in the list). Pressing it again updates the same song; 🗑 in the song removes it from the list.
- Songs from the Sheet are saved on each phone (localStorage) so they open without internet.
- The old way still works: `.json` files in `solfa/hira/` listed in `solfa/hira/index.json`.
- After changing files here, change `VERSION` in `solfa/sw.js` so phones take the new version.
