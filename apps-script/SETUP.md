# Phase 2 – Connect the website to the Google Sheet

Do all steps while logged in to the **choir's Google account** (zaspafi.toliara601@gmail.com).

## 1. Create the Google Sheet

1. Go to Google Drive → **New → Google Sheets**. Name it `ZA SPaFi Toliara – Rakitra`.
2. In the sheet: **Extensions → Apps Script**.
3. Delete the content of `Code.gs` and paste the content of `apps-script/Code.gs`. Click **Save** (💾).
4. In the function list at the top, choose **`setup`** and click **Run**.
   Google asks for permission the first time: *Review permissions → choose the choir account → Advanced → Go to (project) → Allow*.
5. Go back to the sheet and reload it. The tabs are created, and a menu **ZA SPaFi** appears.

## 2. The tabs

| Tab | What to enter | Who |
|---|---|---|
| **Mpikambana** | One row per member: name, birth date, phone, commission, Birao (Eny/Tsia), board role, date joined, status, rights | Sekretera |
| **Latsakemboka** | One row per month paid: date paid, member ID, month (`2026-11`), amount | Mpitahiry vola |
| **Vola** | All other money in/out: date, Miditra/Mivoaka, amount, reason | Mpitahiry vola |
| **Fanomezana** | Filled automatically by the donation form. Change **Sata** to *Voamarina* after checking the MVola SMS (or *Nolavina* if not received) | Mpitahiry vola |
| **Fitaovana** | Inventory: material ID (e.g. `ZE-01`), type, description, size, condition | Vaomiera Fitaovana |
| **Fampindramana** | Loans: date, material ID, member ID; fill **Daty naverina** when returned | Vaomiera Fitaovana |
| **Tanjona** | Goals: ID (`T1`), title, description, deadline, Aseho (show on public site: Eny/Tsia) | Birao |
| **Asa** | Tasks = steps of goals: ID (`A1`), goal ID, task, person in charge (**member ID** like `ZA-004` **or** a commission name), deadline, status | Birao |
| **Fanatrehana** | Attendance: date, member ID, type of meeting | Sekretera |
| **Fikirana** | Settings: monthly fee, payment deadline day, opening balance | Mpitahiry vola |

**Important rules**

- **Do not** enter fees or donations in the **Vola** tab: they are added to the financial report automatically from **Latsakemboka** and **Fanomezana** (otherwise they are counted twice).
- A fee is "on time" when paid before day *X* of the following month (*X* = "Daty farany handoavana" in **Fikirana**, default 10).
- After adding new members, use the menu **ZA SPaFi → Hameno ID sy PIN tsy ampy**: it gives each new member an ID (`ZA-001`, `ZA-002`…) and a 4-digit PIN. Give each member their PIN privately.
- **Fikirana → Vola tany am-boalohany**: put the cash the association already has today, so the balance is correct.

## 3. Publish the web app

1. In Apps Script: **Deploy → New deployment**. Type: **Web app**.
   - Description: `v1`
   - Execute as: **Me**
   - Who has access: **Anyone**
2. Click **Deploy**, then copy the **Web app URL** (ends with `/exec`).
3. In the website folder, open `assets/js/config.js` and paste it:
   `API_URL: "https://script.google.com/macros/s/…/exec",`
4. Push the change to GitHub. The yellow "sample data" banner disappears and the site shows the Sheet's data.

**When `Code.gs` changes later**: Deploy → **Manage deployments** → ✏️ edit → Version: **New version** → Deploy. This keeps the same URL.

## 4. Security notes

- Only the Birao should have edit access to the Sheet. Members never need it: they use the website.
- PINs are stored in the **Mpikambana** tab, so anyone who can open the Sheet can see them. Keep the Sheet private.
- After 5 wrong PINs, login for that phone/ID is blocked for 15 minutes.
- A login lasts 6 hours, or until the member clicks **Hivoaka** or closes the browser.
- The public site only shows: goals and their steps (no names), confirmed donations (name hidden if the donor asked), and the Birao names. Birth dates and phone numbers are never sent to the website.

## 5. Phase 3 – phone entry app, cards, SMS reminders

### 5.1 Update the script (once)

1. Open the Sheet → **Extensions → Apps Script**. Replace the whole content of `Code.gs` with the new `apps-script/Code.gs`. Save.
2. **Project Settings** (⚙️) → Time zone: **(GMT+03:00) Antananarivo**.
3. Run **`setup`** again. It adds the **Tantara** tab (history of every entry made from the phone) and the meeting list in **Fanatrehana**. Nothing already entered is changed. Accept the new permissions (sending SMS through the internet, daily trigger).
4. **Deploy → Manage deployments → ✏️ → Version: New version → Deploy.** The URL stays the same.

### 5.2 Who can use the phone app (`fampidirana.html`)

Set the **Zo** column in **Mpikambana**:

| Zo | Fees, income/expenses, confirm donations | Loans & returns | Attendance |
|---|---|---|---|
| Mpitahiry vola, Sekretera, Mpandrindra | ✓ | ✓ | ✓ |
| Members of Vaomiera **Fitaovana** | | ✓ | |
| Others | – | – | – |

On the phone: open `https://…/fampidirana.html`, log in once (phone/ID + PIN). The phone stays logged in for 30 days.
In Chrome, menu ⋮ → **Add to Home screen**: it then opens like an app, even without internet.

**Without internet**: entries are kept on the phone ("Fampidirana X miandry halefa") and sent automatically when the connection comes back. Do not log out while entries are waiting.

### 5.3 Cards and labels (`karatra.html`)

1. Log in on `fampidirana.html` first (same browser).
2. Open **Hanonta karatra** → choose members (or a commission) → **Hanonta**. A4, 10 cards per page (85.6 × 54 mm, bank-card size).
3. Tab **Etikety fitaovana** prints QR labels for uniforms and materials (stick them inside the uniform or on a sewn tag).
4. Tip: print on thick paper (200–250 g) and laminate.

Each member also sees their own card with its QR code in the members' area (**Ny momba ahy**).

### 5.4 SMS reminders (spare Android phone)

1. On the spare phone (with the dedicated SIM and an SMS bundle): install **SMS Gateway for Android** (https://sms-gate.app).
2. In the app: switch on **Cloud server**, then **Online**. Note the **Username** and **Password** it shows.
3. Android settings → Apps → SMS Gateway → Battery: **Unrestricted** (otherwise Android stops it at night). Keep the phone charged and connected to the internet (mobile data or Wi-Fi).
4. In the Sheet: menu **ZA SPaFi → SMS: ampidiro ny kaonty SMS Gateway** → enter the username and password.
5. **ZA SPaFi → SMS: andramo** → enter your number → you should receive a test SMS.
6. **ZA SPaFi → SMS: alefaso isan'andro ny fampahatsiahivana** → every day around 8:00 the script checks the **Asa** tab.

Who receives what (tasks not marked **Vita**):

| When | Message |
|---|---|
| *N* days before the deadline (*N* = "Fampahatsiahivana (andro mialoha)" in **Fikirana**, default 3) | Reminder with the deadline |
| On the deadline day | "Androany no fe-potoana…" |
| The day after | "Tara ny asa…" |

If the person in charge is a member ID (`ZA-004`), only that member receives it. If it is a commission (`Fitaovana`), every active member of that commission receives it. Each reminder is sent only once (recorded in **Tantara**). Maximum 60 SMS per day.

The SMS cost is the normal cost of the SIM card in the gateway phone.

### 5.5 Member photos on the cards

1. Replace `Code.gs` again with the new version, run **`setup`** once (it adds the **Sary** column at the end of **Mpikambana**), accept the new permission (Google Drive), then **Manage deployments → New version**.
2. Photos can be added two ways:
   - **Phone entry app** (Sekretera / Mpitahiry vola): open a member → **Sary → Haka na hisafidy sary** → take the photo or choose one from the gallery → **Tehirizina ny sary**. Works offline too; it is sent with the other entries.
   - **Members' area**: each member can use **Hanova ny sariko** under their card (needs internet).
3. The photo is cropped automatically to a portrait (3:4) and reduced to a small file (~40 KB). It is saved in the Drive folder **"ZA SPaFi Toliara – Sary mpikambana"** of the choir account and its file ID is written in **Sary**. The old photo goes to the Drive bin.
4. Photos are visible to anyone who has the link (needed for the website and the cards). Do not move the folder or change the files' sharing.

Good photo: face in the centre, plain light background, daylight, no strong shadow. Members without a photo show their initials on the card.

### 5.6 Hidden goals and tasks

- **Tanjona → Aseho = Tsia**: the goal is not shown on the public site, only in the members' area (marked "Tsy aseho amin'ny besinimaro").
- **Asa → Aseho = Tsia** (new column at the end, added by running `setup` again): that step is hidden from the public site but visible to members.
- After replacing `Code.gs`: run `setup` once, then **Manage deployments → New version**.

### 5.7 Fee year, fixed fees, arrival times (update of November 2026)

After replacing `Code.gs`: run **`setup`** once, then **Manage deployments → New version**. `setup` adds:

- **Mpikambana → Sokajy** (last column): choose **Mpianatra** (student) or **Miasa** (employed) for every member.
- **Fikirana**: new rows (existing values are kept)
  - `Latsakemboka mpianatra` = 1000, `Latsakemboka miasa` = 2000 → the fee is taken from here according to **Sokajy**. In the phone app the amount is shown but cannot be changed.
  - `Ora fiandohan'ny fivoriana` = 14:00 → **put the real start time of your meetings**.
  - `Fahatarana azo leferina (minitra)` = 10 → arrivals after start time + this number of minutes count as late.
- **Fanatrehana**: the third column becomes **Ora tonga** (arrival time, filled automatically by the scan). Old rows keep their old text; they count as "present" without a time.

**Fee year**: October → August (11 months, no September). September already shows the next year. The fee calendar, the rankings and the attendance report all follow this year.

**Arrivals ("Fahatongavana mivory")**: in the phone app, each scan records the date and the time of the phone. Only the first arrival of the day counts. Members see their own summary; the Birao sees the full report (presence, on time, late, average arrival time) at the bottom of the members' page.

### 5.8 Installing both apps on the same phone

- `fampidirana.html` and `mpikambana.html` are now two separate apps.
- If you installed **Fampidirana** before this update: remove it from the home screen first (long press → Uninstall), open `fampidirana.html` again in Chrome → ⋮ → **Install app / Add to Home screen**.
- Then open `mpikambana.html` → ⋮ → **Install app**. Both icons appear: "Fampidirana" and "ZA SPaFi".

### 5.9 Photos

The photo box now has two buttons: **📷 Haka sary** opens the camera directly, **🖼 Hisafidy sary** opens the gallery.

### 5.10 Rights (update of November 2026, part 2)

After replacing `Code.gs`: run **`setup`** once (it adds **Sata** and **ID** to **Vola**, **Vaomiera** to **Asa**, and the new right in the **Zo** list), then **Manage deployments → New version**.

| Who | Phone app (fampidirana) | Members' page |
|---|---|---|
| **Mpitahiry vola** (Zo or Andraikitra Birao) | Income/expenses and fees (counted immediately), **confirm** donations and the Sekretera's income/expenses and fees | everything |
| **Sekretera** (Zo, or Andraikitra "Sekretera …") | Income/expenses and fees (**both wait for the Mpitahiry vola's confirmation** before entering the report / the fee calendar) | everything |
| **Birao (Birao = Eny) and Zo = Mpandrindra** | Arrivals at meetings, loans/returns, member photos, card printing | + add goals, add tasks for any commission, Birao reports |
| **Vaomiera Fitaovana** | Loans and returns of materials only | add tasks for Fitaovana |
| **Zo = Mpandray fahatongavana** (new) | Scan arrivals at meetings only | – |
| Every member | – | see everything; add tasks for **their own** commission; mark their tasks done |

- The **Mpandrindra** cannot enter income/expenses or fees, and cannot confirm donations.
- In the **Vola** and **Latsakemboka** tabs, rows with **Sata = Miandry** are not counted in the financial report; **Nolavina** = rejected. Old rows (empty Sata) count as confirmed.
- Tasks added from the website get an ID (A1, A2…), the commission in **Vaomiera**, and "Nampiditra: name" in **Fanamarihana**. Goals added by the Birao get T1, T2…

### 5.11 Phone "back" button

In both apps, the phone's back button now returns to the previous screen (or closes the camera / the profile panel) instead of closing the app.

### 5.12 SMS sent by hand and invitation form

After replacing `Code.gs`: run **`setup`** once (it creates the **Fanasana** tab), then **Manage deployments → New version**. Google asks again for permissions (sending email for the invitation confirmations): accept.

**Members' page – Birao and Mpandrindra**
- **Hampandrenesana amin'ny SMS**: choose *Fivoriana*, *Hamonjy antsam-panahy* (then fill *Fanamiana lahy* / *Fanamiana vavy*) or *Hafa* (then write the reason), fill *Toerana*, *Andro*, *Ora* → **Alefa** → check the message and the number of members → **Alefa amin'ny mpikambana …**. Every active member with a phone number receives it.
- Long messages (over 160 characters) are sent as 2 SMS per person: keep the place and uniform texts short.
- Under each task not yet done: **Mandefa fampahatsiahivana** sends the reminder now to the person or to every member of the commission in charge.

**Phone app – Birao, Mpandrindra, Vaomiera Fitaovana**
- New tile **Fitaovana mbola tsy naverina**: the list of materials still held, by member. 📩 next to an item, **Hampahatsiahy azy** for one member (one SMS naming all their items), or **Hampahatsiahy ny rehetra**. Also available on a material's screen. Needs internet.

Every SMS sent is recorded in **Tantara**.

**Invitation page** – `https://<account>.github.io/<repository>/fanasana.html`
- Share this link on Facebook/WhatsApp. It is also on the home page ("Handefa fanasana aminay") and in the menu.
- Visitors fill: name, association/group, phone, email (optional), subject, and upload the letter (PDF or photo, 8 MB max).
- The letter is saved in the **private** Drive folder "ZA SPaFi Toliara – Fanasana" of the choir account; a row is added to **Fanasana** with the link (Sata = *Vaovao*). Change Sata to *Eken'ny Birao*, *Nolavina* or *Vita* when handled.
- *(Replaced by 5.13: the visitor now only sees "Misaotra betsaka!".)*

### 5.13 Invitation alerts, new members, broadcast rights, completed goals (update of November 2026, part 3)

After replacing `Code.gs`: run **`setup`** once (it adds two rows to **Fikirana**), then **Manage deployments → New version**.

**Fikirana – two new rows**
- **Fifandraisana mandray fanasana (ID)**: the member ID (e.g. `ZA-007`) of the Vaomiera Fifandraisana person who must be told about new invitations. Leave empty to notify the Birao only.
- **Mailaka fikambanana**: the email that receives invitations (default `zaspafi.toliara601@gmail.com`).

**Invitations**
- The visitor no longer receives an SMS or email: the "Misaotra betsaka!" screen is the confirmation.
- Each new invitation sends one SMS to every Birao member (Birao = *Eny*) and to the Fifandraisana contact above, and an email with the letter link to the association email.

**New members (phone app – Birao and Mpandrindra)**
- Tile **Mpikambana vaovao** in *Firaketana an-tsoratra*: fill name, phone, commission, category (and birth date / joining date if known) → save.
- The new **ID** and **PIN** are shown once: press **Adikao ny hafatra** to copy a ready message and send it to the person. The PIN is also in the **Mpikambana** tab.
- A phone number already in the list is refused (the existing member is named). Needs internet.

**SMS announcements (Hampandrenesana amin'ny SMS)**
- Now only Vaomiera **Fifandraisana** members and members with Zo = **Mpandrindra** see this block. The Birao no longer does unless they are in one of these.
- Task reminder buttons stay with the Birao and Mpandrindra.

**Completed goals**
- A goal whose steps are all done no longer appears among the goal cards. It is listed by name only (number of steps and completion date) under **Ireo asa vita** on the home page and members' page.

### 5.14 Welcome SMS and official letters (update of November 2026, part 4)

After replacing `Code.gs`: run **`setup`** once (it adds the Fikirana row below), then **Manage deployments → New version**.

**New members**
- The phone number is now optional.
- When a number is given, the new member receives an SMS: *"Tongasoa, {name}! ZA SPaFi Toliara: {link} ID: ZA-0xx PIN: xxxx (aza zaraina)"*. The screen says whether it was sent; if not (or no phone), give the ID and PIN in person.
- **Fikirana → Rohy tranonkala**: the address of the website, e.g. `https://edu-aroo.github.io/fifandraisana/`. If empty, the link is taken from the address the phone app was opened from.

**Official letters – `taratasy.html`**
- Who: Birao, Mpandrindra and Vaomiera Fifandraisana. A button **✉ Taratasy ofisialy** appears on their members' page (log in there first, in the same browser tab).
- Fixed: the header with both logos, the blessing *"Hampitomboina aminareo mandrakariva anie…"*, and the signature *"Ny filohan'ny ZA SPaFi Toliara"* with space for the hand signature/stamp.
- Entered: Lohateny, Antony, the message; pre-filled and editable: *Tompoko,*, *Mankasitraka indrindra.*, the place and date (today), the Filoha's name (taken from the member whose **Andraikitra Birao = Filoha**).
- In the message: one line = one paragraph; `- ` at the start = list item; **⇥** = indented paragraph; `**word**` = bold.
- The PDF is A4, always one page: spacing shrinks first, then the text (11 pt down to 8 pt). If it still does not fit, the page asks to shorten the message.
- Nothing is stored on the server; the current draft stays on the device until **Taratasy vaovao**.

### 5.15 Wallets (Kitapo), availability calendar, free SMS text, financial reports (update of November 2026, part 5)

After replacing `Code.gs`: run **`setup`** once, then **Manage deployments → New version**.
`setup` adds the tabs **Kitapo** and **Kalandrie**, new columns (*Kitapo* in **Vola** and **Fanomezana**, *Daty hanatanterahana* in **Fanasana**), creates the 5 wallets, and builds the reports.

**Wallets – tab "Kitapo"** (or the members' page, *Ny volan'ny fikambanana* → *Kitapo vaovao* / *Hanova*, for the Birao and the Mpitahiry vola)
- Columns: *Anarana*, *Tanjona* (empty = no goal), *Aseho* (Eny = shown on the public donation page), *Ambiny* (Eny only for **Fitsinjo**: it receives every rest), *Sata* (Tsy mavitrika = receives nothing more), *Daty namoronana*. *Vola ankehitriny* and *Isan-jato* are filled automatically.
- Rules (whole Ariary, never decimals):
  - Income without a wallet (fees, donations "Fampandrosoana amin'ny lafiny rehetra", entries *Zaraina*): divided equally between the active wallets **that are not full yet**; the rest of the division goes to Fitsinjo.
  - Income for chosen wallets: divided equally between them; the rest to Fitsinjo.
  - Expense for a wallet: taken from that wallet (the phone app warns if it holds less).
  - Expense without a wallet (*Zaraina / hafa*): taken from every wallet in proportion to what it holds; none goes below zero.
- The whole history is replayed with these rules, so the money already received is spread over the wallets. A wallet added later only shares income from its *Daty namoronana*.
- Phone app → *Vola miditra / mivoaka*: new field **Kitapo**.
- Donation page: visitors tick one or several public wallets, or *Fampandrosoana amin'ny lafiny rehetra* (= all wallets, public and private).

**Reports in the Sheet** – rebuilt automatically after every money entry/confirmation, or with the menu **ZA SPaFi → Havaozina ny tatitra ara-bola sy ny kitapo** (use it after editing the Sheet by hand):
- **Tatitra ara-bola**: Daty · Karazany · Antony · Kitapo · Vola niditra · Vola nivoaka · Ambiny (running total), with the totals on the last line.
- **Kitapo - <name>**: one tab per wallet with the same columns. These tabs are rewritten each time: do not type in them.

**Availability calendar – fanasana.html**
- Shows the Sundays from this month to the end of next year. A Sunday is *Efa misy fandaharana* when an invitation for that date has Sata **Eken'ny Birao** or **Vita**, or when its date is written in the tab **Kalandrie** (the *Antony* column is never shown).
- The form now asks for **Daty hanatanterahana**. A date that is not a Sunday is accepted, marked in *Fanamarihana* and in the SMS: the members must decide first.

**SMS – Hafa**: now a free message (up to 450 characters; 160 = 1 SMS per person). *Fivoriana* and *Hamonjy antsam-panahy* are unchanged.

### 5.16 Name, phone number and birth date (update of November 2026, part 6)

After replacing `Code.gs`: **Manage deployments → New version** (no setup needed).
- **Every member**: members' page → *Ny momba ahy* → card **Ny mombamomba ahy** → **Hanova**: full name, phone number, birth date.
- **Birao and Mpandrindra**: phone app → scan (or search) a member → card **Anarana, finday ary daty nahaterahana** → **Tehirizina**. Works offline; sent with the other entries.
- Changes are written to the **Mpikambana** tab and recorded in **Tantara** (old → new value).
- The ID and PIN do not change. A phone number may be shared by several members (family): they log in with their own PIN.

### 5.17 Member details by role (update of November 2026, part 7)

After replacing `Code.gs`: **Manage deployments → New version**.
Phone app → scan or search a member → card **Mombamomba ny mpikambana**:
- **Birao and Mpandrindra**: name, phone number, birth date, **Vaomiera**.
- **Mpandrindra only** (Zo = Mpandrindra), extra box *Ho an'ny Mpandrindra ihany*: Sokajy, Daty niditra, Birao, Andraikitra Birao, Zo, Sata.
  - Choosing an Andraikitra Birao sets Birao = Eny; Birao = Tsia removes the Andraikitra.
  - A Mpandrindra cannot change their own Zo or Sata (to avoid locking themself out). Another Mpandrindra, or the Sheet, can.
  - Members set to *Tsy mavitrika* disappear from the app lists; to make one active again, change Sata in the **Mpikambana** tab.
- Members themselves (profile) can still change only their name, phone number and birth date.
- Every change is written in **Tantara** (old → new).

Welcome SMS for new members now reads: "Tongasoa atao amin'ny fikambanana ZA SPaFi Toliara {anarana}, / Ity ny rohy idiranao amin'ny tranokalantsika (siteweb): {rohy} / Ity no ID sy PIN hidiranao amin'ny pejy natokana ho an'ny mpikambana (aza zaraina) / ID: … / PIN: …".


### 5.18 Notifications in the Android app (Firebase)

- Paste the new `Code.gs`, then **Deploy → Manage deployments → Edit → New version**.
- Run **ZA SPaFi → Hamorona ny takelaka (setup)** once: it creates the tab **Finday app**
  (one row per phone: member ID, Firebase token, date, phone model).
- Add the Firebase key: **ZA SPaFi → App: ampidiro ny lakile Firebase** (see `android/README.md`, step 3).
- From then on, every SMS sent from the website (meeting/event, task reminder, materials to return)
  and the daily task reminders are also sent as an app notification. The SMS are unchanged.
- Test: **ZA SPaFi → App: andramo (notification iray)**.
- Errors are written in Apps Script → **Executions** (lines starting with "FCM" or "push").

### 5.19 Members' messages (Hafatra) and themes

- Paste the new `Code.gs` → **New version**, then run **setup** once: it creates the tab **Hafatra**
  (ID, member, date, kind, text, Voavaky = read, Voafafa = deleted).
- Every message sent from the website (meeting/event, task reminder, materials to return) and the
  daily task reminders are written there, one row per member, even for members without phone or app.
- Members read them in the members' page (bell 🔔 at the top, menu **Hafatra**, and the unread ones on
  **Fandraisana**). Deleting only marks **Voafafa = Eny**: the row stays in the Sheet as history.
- The tab can be cleaned from time to time (delete old rows), it does not break anything.
- Themes (Hafa → Endrika sy loko) are saved on each phone only; nothing in the Sheet.

### 5.20 Fianarana Solfa (songs shared by the Vaomiera Hira sy mozika)

- Paste the new `Code.gs` → **New version**, run **setup** once: it creates the tab **Hira solfa**
  (one row per song: title, author, key, time, measures, date, who, and the song itself in *Solfa 1–4*).
- Songs are added from the app (✍️ Fanoratana → 📢 Zarao ao amin'ny Hira). Do not edit the *Solfa* columns by hand.
- Deleting a row removes the song for everyone (phones drop it at their next connection).
- Who can write and share: right `solfa` = Vaomiera **Hira sy mozika**, Birao, Mpandrindra.

### 5.21 Member details, ID/PIN SMS for members typed in the Sheet, birthdays

- Paste the new `Code.gs` → **New version**, run **setup** once. The tab **Mpikambana** gets 5 new columns
  at the end: **Lahy/Vavy** (Lahy, Vavy), **Feo** (Voalohany, Faharoa, Fahatelo, Beso), **Fonenana**,
  **Fileovana niaviana**, **SMS fidirana**. The tab **Fikirana** gets **Hafatra tsingerintaona**.
- **Daty niditra** may be a full date, a month or a year only. In the app, choose "Taona ihany",
  "Volana sy taona" or "Daty feno". In the Sheet, type a year as `2015` or a month as `'2015-03`
  (with the apostrophe, otherwise Sheets turns it into a date).
- **ID and PIN SMS for members typed in the Sheet** (old members): fill the rows (name, phone, …),
  then menu **ZA SPaFi → SMS: alefaso ny ID sy PIN …**. It gives an ID/PIN to rows without them, shows
  who will receive the SMS and asks before sending. It sends "Voarakitra soa aman-tsara …" with the link,
  ID and PIN to every active member with a phone number and an **empty SMS fidirana** cell, then writes
  the date there. Up to 80 per run: run it again for the rest.
  - Members who already have their codes and should not receive it: type any date or "x" in **SMS fidirana**.
  - To send again to someone: empty their **SMS fidirana** cell.
  - Members added from the app receive "Tongasoa …" instead (the date is written in SMS fidirana too).
  - The link comes from **Fikirana → Rohy tranonkala**: it must be filled.
- **Birthdays**: every morning (same daily trigger as the task reminders, menu *SMS: alefaso isan'andro …*),
  members whose **Daty nahaterahana** is today receive the **Hafatra tsingerintaona** text by SMS, in their
  Hafatra and as an app notification (once a year). `{anarana}` is replaced by their full name. Empty the
  text in Fikirana to stop it. Their home screen also shows a birthday card that day.

### 5.22 Changing the SMS / notification texts (Fikirana)

- Paste the new `Code.gs` → **New version**, run **setup** once: the tab **Fikirana** gets one row per text
  (names starting with **SMS:**). Change the text in the **Sanda** column; it is used from the next message on,
  no new deployment needed.
  - SMS: tongasoa (mpikambana vaovao avy amin'ny app) — {anarana} {rohy} {id} {pin}
  - SMS: voarakitra (mpikambana ao amin'ny Sheet) — {anarana} {rohy} {id} {pin}
  - SMS: asa – andro vitsy mialoha / androany ny fe-potoana / tara — {asa} {daty} {andro}
  - SMS: asa – alefa avy hatrany — {asa} {daty}
  - SMS: fitaovana tsy naverina — {anarana} {fitaovana}
  - Hafatra tsingerintaona — {anarana} (empty = no birthday message)
- Words in {braces} are replaced by the real values; keep them spelled exactly. A new line inside a cell: Ctrl+Enter.
- Empty cell = the original text comes back (except the birthday one, where empty = not sent).
- The task and materials texts are also the text shown in the members' Hafatra and the app notification.
- Menu **ZA SPaFi → SMS: jereo ohatra ny hafatra** shows every text with example values, its length and how many
  SMS it costs (160 letters = 1 SMS; letters such as ô, ê or emoji make it 70 per SMS), and warns about unknown {words}.

### 5.23 Sale tickets (Tapakila) – "Opération fety faran'ny taona"

- Paste the new `Code.gs` → **New version**, run **setup** once: it creates the tab **Tapakila** and adds the
  **Tapakila: …** rows to **Fikirana**. Everything printed on the ticket and used by the app comes from these rows:
  - **Tapakila: lohateny** – title; **Tapakila: hafatra** – the text.
  - **Tapakila: vokatra 1 … 6** – one product per row: `Anarana | ohatra | vidiny | vidiny aloa tara`,
    e.g. `Hena kisoa | kg | 17000 | 20000`, `Cake kely | isa | 5000`. With `kg` (or l, m) half quantities are allowed.
    The 4th part (late price) is optional. Leave a row empty to use fewer products (1 to 6).
    Two products starting with the same word (Cake kely / Cake lehibe) share one box on the ticket.
  - **Tapakila: fotoana aloa tara** – when the late price applies (e.g. Janoary 2027).
  - **Tapakila: daty fanaterana** – delivery dates, e.g. `2026-12-24, 2026-12-31` (up to 3; empty = none).
- **Print the tickets**: page **tapakila.html** (link in the phone app "Hanome tapakila" and in the members' page
  Hafa → Tapakila). Choose the numbers: A4 PDF, 5 tickets per page. Each ticket has a stub for the seller (with its own
  QR code, so the sale can be entered later from the stub), the official header, the text, the products and prices,
  the delivery dates and a QR code (`ZAT-0001`). Print at 100 % (actual size), then cut.
- **Give tickets to a member** (Birao, Mpitahiry vola – phone app → 🎟 Hanome tapakila): scan the member's card, then
  every ticket he/she takes (or type "1-20, 25"), then **Tehirizina**. ↩ takes back an unsold ticket.
  A sold ticket is never moved to another member.
- **Sell** (every member – members' page → Hafa → Tapakila, or the 🎟 block on Fandraisana): scan the ticket or its stub,
  or type its number; write the buyer, phone, quantities, delivery date, "aloa tara" if needed, and the amount paid.
  The amount due, the rest and the status are computed. A ticket not given to anyone becomes the seller's when saved.
- **Report**: tab **Tatitra tapakila** (rebuilt after every change; menu *Havaozina ny tatitra tapakila*) and the PDF
  from tapakila.html (products to prepare, per delivery date, per member, every ticket). In the tab **Tapakila** the
  columns **Vokatra 1–6** are the quantities of the products 1–6 (Vokatra 5 and 6 are at the end of the tab) (the header cells have a note with the names).
- The money received is **not** added to the finances automatically: the Mpitahiry vola enters it as income.
- **Another sale later**: menu **ZA SPaFi → Tapakila: atombohy fivarotana vaovao**. The current tabs are kept as
  "Tapakila 2026-12-…" and "Tatitra tapakila 2026-12-…", new empty tabs are made. Then change the **Tapakila: …** rows
  in Fikirana (title, text, products, prices, dates) and print the new tickets. Numbers can start again at 1; use a
  different paper colour so old and new tickets are not mixed up.
- **Sale by phone (e-ticket)**: in the members' page → Tapakila → **📞 Varotra tsy misy tapakila (e-ticket)**. The app gives the
  next free number from **Tapakila: laharana e-ticket** (9001 by default – never print tickets with these numbers). The member
  fills in the sale, then sends it to the buyer: **WhatsApp (e-ticket)** sends a picture of the ticket (header, title,
  number, QR, order, amounts, delivery date) – straight to WhatsApp in the Android app (APK built after 12/2026), through the
  phone's share menu in the browser; **SMS** sends the same information as text; **Sary** shares or saves the picture.
  The same buttons appear on every sold ticket, so a paper sale can also be confirmed to the buyer.
- **Delivery checklist**: tapakila.html → **Lisitra fanaterana**: choose the date, the number of empty lines (10–20) and the
  order (by seller or number) → A4 landscape PDF: what to prepare, every order with a box to tick, the amounts still to
  collect, then empty lines for the people who order on the day without a ticket. After the day, enter those orders with
  the e-ticket button (and update the payments of the others).
- **Entering a sale for another member**: any member can scan or open a ticket given to someone else and enter the sale
  (useful when the seller is not online). The ticket stays the seller's (column **Mpivarotra**, totals per member); the one
  who typed it is written in the column **Nampiditra**. In the PDFs the seller column shows "Seller ← entered by" when they
  differ. A ticket given to nobody becomes the sale of the member who enters it first. Every change is also in **Tantara**.
- **Sold tickets are locked**: once a ticket is sold, only its seller (to record a later payment) and the Birao /
  Mpitahiry vola can change it. Other members can still open it (read only) and send it to the buyer.
- **Ticket selling = a task**: when a member receives tickets, a task "Tapakila (…): 3 mbola tsy lafo (N° …)" is made for him/her
  in **Asa** (ID `TAP-ZA-001`, not shown on the public site, due date = last delivery date). It is updated after every
  change and is **removed** by itself when the member has no unsold ticket left (all sold or returned); the member cannot
  tick it by hand (the button opens the tickets instead). The daily reminders (3 days before the due date, on the day, the
  day after) also apply to it. A new sale (menu) removes the old tasks.
- **Pull to refresh** (Android app): pull the members' page or the entry app down from the very top to get fresh data
  without closing the app (browsers already do this by themselves).
- **Encourage the sellers** (Birao, Mpitahiry vola, Fifandraisana, Mpandrindra): members' page → Tapakila →
  **Hampahatsiahy ny mpivarotra** → shows who still has unsold tickets and an example, then sends each one his/her own
  message (SMS + Hafatra + notification). Text: Fikirana → **SMS: tapakila – fampahatsiahivana**
  ({anarana} {isa} {laharana} {tsy_voaloa} {lohateny}).
- **E-ticket link**: when the phone cannot share the picture (app older than the e-ticket update, or a computer), the
  WhatsApp message contains a link `…/eticket.html#…` that shows the e-ticket picture to the buyer (the data is inside the
  link; nothing is stored on a server). With the new APK the picture itself is sent.
- **Delete an empty e-ticket** made by mistake: open it (Hafa > Tapakila) → **🗑 Fafao ity e-ticket foana ity**. Only e-tickets
  with no buyer and nothing paid; by the member who has it or the Birao / Mpitahiry vola. The row is removed from Tapakila.
- **E-ticket to the buyer**: **WhatsApp (e-ticket PDF)** sends a one-page PDF of the e-ticket picture (new Android app:
  straight to WhatsApp; phone browser: share menu; old app / computer: a link). **SMS** is now sent by the association's
  SMS gateway (not from the member's phone), to the buyer's number on the ticket; text in Fikirana
  **SMS: e-ticket ho an'ny mpividy**. Allowed for the seller, the member who entered the sale, the Birao / Mpitahiry vola.
- **App update notice**: inside an Android app older than this version, the members' home page shows
  "Misy dikan'ny app vaovao" with the download link (needed for the camera on the profile photo and the e-ticket PDF).
- **After editing the Tapakila tab by hand** (deleting test rows…): menu **ZA SPaFi → Havaozina ny tatitra tapakila**
  rebuilds the report **and** the members' ticket tasks (removes "Tapakila…" tasks of members with no unsold ticket).
  Opening tapakila.html does the same.
- **Ticket money handed over to the treasurer (Natolotra):** in Fampidirana → Hanome tapakila, choose the seller:
  the block "Vola tapakila" shows *Voaloa* (collected from buyers), *Natolotra* (already handed over) and *Mbola eny aminy*.
  Type the amount received and press **Raiketo: natolotra**. This adds a row in the new tab **Tapakila natolotra** and an
  income line in **Vola** (Miditra, Sokajy "Tapakila", Antony "Tapakila – name (ID)"). Recorded by the treasurer it is
  confirmed at once; recorded by another Birao member it waits for the treasurer's confirmation like any income.
  ✕ cancels a hand-over (its income line becomes "Nolavina"). Optional Fikirana row **Tapakila: kitapo**: the wallet
  that receives this money (empty = shared between the wallets). The reports (Sheet and PDF) show Natolotra and
  "Mbola eny aminy" per seller; the seller sees the same in the members' app.
- **Automatic update on manual changes:** after **Deploy → New version**, run **ZA SPaFi → Hamorona ny takelaka (setup)**
  once. It installs two triggers (ticketsOnEdit, ticketsOnChange). From then on, any edit, paste, row insertion or
  deletion in **Tapakila** (or in **Tatitra tapakila**) rebuilds the report and resyncs the TAP- tasks within a few seconds.
  "Tatitra tapakila" is generated from "Tapakila": change the data in **Tapakila**; a typed change in the report is replaced.
