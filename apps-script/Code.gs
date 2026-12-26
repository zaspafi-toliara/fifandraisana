/* ==========================================================================
   ZA SPaFi Toliara – Google Apps Script back end
   --------------------------------------------------------------------------
   The Google Sheet is the database. This script:
     1. creates the tabs (menu "ZA SPaFi" > "Hamorona ny takelaka")
     2. fills missing member IDs and PINs
     3. serves the website (web app): public data, donation declarations,
        members' login and members' dashboard, marking tasks as done.
     4. serves the phone entry app (fampidirana.html): QR scans, fees,
        transactions, loans, attendance, donation confirmation (offline queue).
     5. sends SMS task reminders through "SMS Gateway for Android" (daily trigger).
   Deploy: Deploy > New deployment > Web app
           Execute as: Me   |   Who has access: Anyone
   Paste the web-app URL in assets/js/config.js (API_URL).
   ========================================================================== */

/* ---------- Sheet structure ---------- */
const S = {
  members: {
    name: "Mpikambana",
    headers: ["ID", "Anarana feno", "Daty nahaterahana", "Finday", "Vaomiera", "Birao",
              "Andraikitra Birao", "Daty niditra", "Sata", "Zo", "PIN", "Sary", "Sokajy",
              "Lahy/Vavy", "Feo", "Fonenana", "Fileovana niaviana", "SMS fidirana"],
    widths:  [80, 220, 130, 130, 150, 70, 170, 110, 110, 130, 70, 160, 110, 90, 110, 180, 180, 130]
  },
  fees: {
    name: "Latsakemboka",
    headers: ["Daty naloa", "ID mpikambana", "Volana", "Vola", "Nampiditra", "Fanamarihana", "Sata", "ID"],
    widths:  [110, 120, 90, 100, 130, 220, 110, 130]
  },
  transactions: {
    name: "Vola",
    headers: ["Daty", "Karazany", "Vola", "Antony", "Sokajy", "Nampiditra", "Sata", "ID", "Kitapo"],
    widths:  [110, 100, 110, 300, 150, 130, 110, 160, 160]
  },
  donations: {
    name: "Fanomezana",
    headers: ["Voaray tamin'ny", "Daty nandefasana", "Anarana", "Finday", "Vola", "Tambajotra",
              "Référence", "Aseho anarana", "Hafatra", "Sata", "Daty voamarina", "Kitapo"],
    widths:  [150, 120, 200, 130, 100, 120, 150, 110, 250, 110, 120, 200]
  },
  materials: {
    name: "Fitaovana",
    headers: ["ID", "Karazany", "Famaritana", "Habe", "Toetra"],
    widths:  [90, 130, 260, 70, 120]
  },
  loans: {
    name: "Fampindramana",
    headers: ["Daty nindramana", "ID fitaovana", "ID mpikambana", "Daty naverina", "Fanamarihana"],
    widths:  [130, 110, 120, 120, 250]
  },
  goals: {
    name: "Tanjona",
    headers: ["ID", "Lohateny", "Famaritana", "Fe-potoana", "Aseho"],
    widths:  [70, 280, 380, 110, 80]
  },
  tasks: {
    name: "Asa",
    headers: ["ID", "ID tanjona", "Asa", "Tompon'andraikitra", "Fe-potoana", "Sata", "Daty vita", "Fanamarihana", "Aseho", "Vaomiera"],
    widths:  [70, 90, 300, 170, 110, 170, 110, 220, 80, 150]
  },
  attendance: {
    name: "Fanatrehana",
    headers: ["Daty", "ID mpikambana", "Ora tonga"],
    widths:  [110, 120, 200]
  },
  invitations: {
    name: "Fanasana",
    headers: ["Voaray tamin'ny", "Anarana", "Fikambanana / vondrona", "Finday", "Mailaka", "Lohahevitra", "Taratasy", "Sata", "Fanamarihana", "Daty hanatanterahana"],
    widths:  [150, 200, 220, 130, 200, 320, 260, 120, 260, 140]
  },
  wallets: {
    name: "Kitapo",
    headers: ["ID", "Anarana", "Tanjona", "Aseho", "Ambiny", "Sata", "Daty namoronana", "Vola ankehitriny", "Isan-jato", "Fanamarihana"],
    widths:  [70, 220, 120, 80, 80, 110, 130, 140, 90, 300]
  },
  songs: {
    name: "Hira solfa",
    headers: ["ID", "Lohateny", "Mpamorona", "Dô dia", "Gadona", "Mesure", "Nohavaozina", "Nampiditra", "Solfa 1", "Solfa 2", "Solfa 3", "Solfa 4"],
    widths:  [120, 300, 180, 70, 70, 70, 150, 120, 200, 120, 120, 120]
  },
  messages: {
    name: "Hafatra",
    headers: ["ID", "ID mpikambana", "Daty", "Karazany", "Hafatra", "Voavaky", "Voafafa"],
    widths:  [150, 120, 150, 110, 480, 80, 80]
  },
  devices: {
    name: "Finday app",
    headers: ["ID mpikambana", "Token", "Daty", "Fitaovana"],
    widths:  [120, 420, 150, 200]
  },
  calendar: {
    name: "Kalandrie",
    headers: ["Daty", "Antony (tsy aseho)"],
    widths:  [120, 360]
  },
  log: {
    name: "Tantara",
    headers: ["Daty", "Nampiditra", "Asa", "Antsipiriany", "op_id"],
    widths:  [150, 180, 140, 420, 260]
  },
  settings: {
    name: "Fikirana",
    headers: ["Fikirana", "Sanda", "Fanazavana"],
    widths:  [260, 120, 420]
  },
  tickets: {
    name: "Tapakila",
    headers: ["Laharana", "ID mpikambana", "Mpivarotra", "Daty nomena", "Mpividy", "Finday mpividy",
              "Vokatra 1", "Vokatra 2", "Vokatra 3", "Vokatra 4",
              "Vola tokony haloa", "Vola voaloa", "Ambiny", "Sata", "Daty namidy", "Fanamarihana", "Nohavaozina", "Daty fanaterana", "Aloa tara", "Nampiditra", "Vokatra 5", "Vokatra 6"],
    widths:  [80, 110, 180, 100, 180, 120, 100, 80, 80, 90, 120, 110, 100, 170, 100, 220, 140, 120, 110, 180, 90, 90]
  }
};

/* Allowed values (drop-down lists) */
const V = {
  yesNo: ["Eny", "Tsia"],
  memberStatus: ["Mavitrika", "Tsy mavitrika"],
  feeCategory: ["Mpianatra", "Miasa"],
  rights: ["Mpikambana", "Sekretera", "Mpitahiry vola", "Mpandrindra", "Mpandray fahatongavana"],
  txStatus: ["Voamarina", "Miandry", "Nolavina"],
  invitationStatus: ["Vaovao", "Eken'ny Birao", "Nolavina", "Vita"],
  commissions: ["Soratra Masina", "Fifandraisana", "Fitaovana", "Fampandrosoana", "Hira sy mozika"],
  officeRoles: ["Filoha", "Filoha lefitra", "Sekretera voalohany", "Sekretera faharoa", "Mpitahiry vola", "Mpanolon-tsaina"],
  txType: ["Miditra", "Mivoaka"],
  donationStatus: ["Miandry", "Voamarina", "Nolavina"],
  taskStatus: ["Hatao", "Eo am-panatanterahana", "Vita"],
  operators: ["MVola", "Orange Money", "Airtel Money", "Hafa"],
  genders: ["Lahy", "Vavy"],
  voices: ["Voalohany", "Faharoa", "Fahatelo", "Beso"]
};
const TASK_CODE = { "Hatao": "todo", "Eo am-panatanterahana": "in_progress", "Vita": "done" };

const DEFAULT_SETTINGS = [
  ["Latsakemboka isam-bolana", 2000, "Raha tsy voafaritra ny Sokajy an'ilay mpikambana (Ariary)"],
  ["Latsakemboka mpianatra", 1000, "Latsakemboka isam-bolana ho an'ny Sokajy = Mpianatra (Ariary)"],
  ["Latsakemboka miasa", 2000, "Latsakemboka isam-bolana ho an'ny Sokajy = Miasa (Ariary)"],
  ["Daty farany handoavana", 10, "Andro amin'ny volana manaraka: aloa alohan'ny/amin'ny io andro io = ara-potoana"],
  ["Vola tany am-boalohany", 0, "Vola teo am-pelatanana talohan'ny nanombohana ny rakitra (Ariary)"],
  ["Fampahatsiahivana (andro mialoha)", 3, "Andro alohan'ny fe-potoana handefasana fampahatsiahivana (dingana 3)"],
  ["Ora fiandohan'ny fivoriana", "14:00", "Ora anombohan'ny fivoriana (oh: 14:00). Tonga aorian'io + fahatarana azo leferina = tara"],
  ["Fahatarana azo leferina (minitra)", 10, "Minitra azo leferina aorian'ny ora fiandohana"],
  ["Fifandraisana mandray fanasana (ID)", "", "ID an'ilay mpikambana amin'ny Vaomiera Fifandraisana handray SMS isaky ny fanasana vaovao (oh: ZA-005)"],
  ["Mailaka fikambanana", "zaspafi.toliara601@gmail.com", "Adiresy handefasana mailaka isaky ny fanasana vaovao"],
  ["Rohy tranonkala", "", "Adiresin'ny tranonkala (oh: https://edu-aroo.github.io/fifandraisana/) – ampiasaina amin'ny SMS fandraisana mpikambana vaovao"],
  ["Hafatra tsingerintaona", "Arahaba tratry ny taona, {anarana}! Ny ZA SPaFi Toliara rehetra dia mirary anao ho tahin'Andriamanitra, ho salama tsara ary ho feno fifaliana amin'ity taona vaovao iainanao ity.",
   "Hafatra alefa (SMS + app) amin'ny andro nahaterahan'ny mpikambana. {anarana} = anarany feno. Avelao ho foana raha tsy handefa."]
];
/* Ticket operation ("Tapakila"): title, text and prices, editable in Fikirana */
const TICKET_SETTINGS = [
  ["Tapakila: lohateny", "Opération fety faran'ny taona", "Lohatenin'ny tapakila (fivarotana)"],
  ["Tapakila: hafatra", "Ho fankalazana izao fetin'ny faran'ny taona izao, ny ZA SPaFi Toliara dia manolotra anao ireto tolotra 3 ireto: Opération Gateau, Cake ary Hena kisoa, izay azonao andraisana anjara tsirairay na miaraka ihany koa. Izany no atao mba ho fanampiana ny hoenti-manana amin'ny fanatanterahanay ny asa fitoriana ny filazantsara.",
   "Lahatsoratra eo amin'ny tapakila"],
  ["Tapakila: vokatra 1", "Hena kisoa | kg | 17000 | 20000",
   "Vokatra: Anarana | Ohatra (kg, isa…) | Vidiny | Vidiny raha aloa tara (azo avela ho foana). Avelao ho foana ny vokatra tsy ilaina"],
  ["Tapakila: vokatra 2", "Cake kely | isa | 5000", "Vokatra faharoa (jereo ny vokatra 1)"],
  ["Tapakila: vokatra 3", "Cake lehibe | isa | 10000", "Vokatra fahatelo"],
  ["Tapakila: vokatra 4", "Gateau crème | isa | 25000", "Vokatra fahefatra"],
  ["Tapakila: vokatra 5", "Kôtleta | kg | 20000", "Vokatra fahadimy (avelao ho foana raha tsy ilaina)"],
  ["Tapakila: vokatra 6", "Jambon | kg | 20000", "Vokatra fahenina (avelao ho foana raha tsy ilaina)"],
  ["Tapakila: fotoana aloa tara", "Janoary 2027", "Fotoana handoavana tara (ho an'ny vokatra manana vidiny aloa tara)"],
  ["Tapakila: daty fanaterana", "2026-12-24, 2026-12-31", "Daty azo isafidianana hanaterana (taona-volana-andro, sarahana amin'ny faingo). Avelao ho foana raha tsy misy"],
  ["Tapakila: kitapo", "", "Kitapo hidiran'ny vola tapakila natolotry ny mpivarotra (anaran'ny kitapo). Avelao ho foana: zaraina amin'ny kitapo rehetra"],
  ["Tapakila: laharana e-ticket", 9001, "Laharana voalohany ho an'ny e-ticket (varotra an-telefaonina, tsy misy taratasy). Aza atonta ireo laharana ireo"]
];
const TICKET_STATUS = { held: "Eny amin'ny mpikambana", unpaid: "Lafo – tsy voaloa", part: "Lafo – voaloa ampahany", paid: "Lafo – voaloa", back: "Naverina" };
const TICKET_REPORT_SHEET = "Tatitra tapakila";
const TICKET_SLOTS = [1, 2, 3, 4, 5, 6];   // "Tapakila: vokatra 1…6" in Fikirana = columns "Vokatra 1…6"

/* SMS / notification texts that can be changed in the Fikirana tab (column Sanda).
   Words in {braces} are replaced by the real values. An empty cell = the default text below.
   [name in Fikirana, default text, explanation] */
const SMS_TEMPLATES = [
  ["SMS: tongasoa (mpikambana vaovao avy amin'ny app)",
   "Tongasoa atao amin'ny fikambanana ZA SPaFi Toliara {anarana},\nIty ny rohy idiranao amin'ny tranokalantsika (siteweb): {rohy}\nIty no ID sy PIN hidiranao amin'ny pejy natokana ho an'ny mpikambana (aza zaraina)\nID: {id}\nPIN: {pin}",
   "Alefa rehefa misy mpikambana vaovao ampidirina avy amin'ny app. {anarana} {rohy} {id} {pin}"],
  ["SMS: voarakitra (mpikambana ao amin'ny Sheet)",
   "Voarakitra soa aman-tsara ato amin'ny application ZA SPaFi Toliara ny anaranao, {anarana}. Ity ny rohy raha hiditra amin'ny kaontinao ZA SPaFi ianao: {rohy}\nKaonty ID: {id}, kaody PIN (aza zaraina): {pin}",
   "Alefa amin'ny menu ZA SPaFi > SMS: alefaso ny ID sy PIN. {anarana} {rohy} {id} {pin}"],
  ["SMS: asa – andro vitsy mialoha",
   "ZA SPaFi: Fampahatsiahivana. Asa: {asa}. Fe-potoana: {daty} ({andro} andro sisa). Rehefa vita, mariho ao amin'ny tranonkala. Misaotra!",
   "Fampahatsiahivana isan'andro, andro vitsy alohan'ny fe-potoana. {asa} {daty} {andro}"],
  ["SMS: asa – androany ny fe-potoana",
   "ZA SPaFi: Androany no fe-potoan'ny asa: {asa}. Rehefa vita, mariho ao amin'ny tranonkala. Misaotra!",
   "Fampahatsiahivana isan'andro, amin'ny andro fe-potoana. {asa} {daty}"],
  ["SMS: asa – tara",
   "ZA SPaFi: Tara ny asa: {asa} (fe-potoana {daty}). Mariho ao amin'ny tranonkala raha efa vita. Misaotra!",
   "Fampahatsiahivana isan'andro, ny ampitson'ny fe-potoana raha tsy vita. {asa} {daty}"],
  ["SMS: asa – alefa avy hatrany",
   "ZA SPaFi: Fampahatsiahivana. Asa: {asa}. Fe-potoana: {daty}. Rehefa vita, mariho ao amin'ny tranonkala. Misaotra!",
   "Alefan'ny Birao avy amin'ny pejy (bokotra fampahatsiahivana amin'ny asa iray). {asa} {daty}"],
  ["SMS: tapakila – fampahatsiahivana",
   "ZA SPaFi: Salama {anarana}! {lohateny}: mbola misy tapakila {isa} eny aminao tsy mbola lafo (N° {laharana}). Mivarotra azafady, ary ampidiro ao amin'ny app (Hafa > Tapakila) rehefa lafo. Misaotra!",
   "Fampaherezana ny mpivarotra tapakila (Birao / Fifandraisana, pejy Tapakila). {anarana} {isa} {laharana} {tsy_voaloa} {lohateny}"],
  ["SMS: e-ticket ho an'ny mpividy",
   "ZA SPaFi Toliara - {lohateny}\nTapakila No {laharana}\nMpividy: {mpividy}\nKaomandy: {kaomandy}\n{fanaterana}Vola: {vola}, voaloa: {voaloa}, ambiny: {ambiny}\nMpivarotra: {mpivarotra}\nMisaotra betsaka!",
   "SMS alefan'ny mpivarotra amin'ny mpividy (bokotra SMS amin'ny tapakila). {lohateny} {laharana} {mpividy} {kaomandy} {fanaterana} {vola} {voaloa} {ambiny} {mpivarotra}"],
  ["SMS: fitaovana tsy naverina",
   "ZA SPaFi: Fampahatsiahivana. Mbola eo aminao: {fitaovana}. Mba averina amin'ny Vaomiera Fitaovana azafady. Misaotra!",
   "Ho an'ireo mbola mitazona fitaovan'ny fikambanana. {anarana} {fitaovana}"]
];
/* Text of a template, with its {words} replaced */
function tpl_(name, vars) {
  const map = settingsMap_();
  const def = SMS_TEMPLATES.find(d => d[0] === name);
  let text = String(map[name] == null ? "" : map[name]).trim();
  if (!text) text = def ? def[1] : "";
  Object.keys(vars || {}).forEach(k => { text = text.split("{" + k + "}").join(String(vars[k] == null ? "" : vars[k])); });
  return text;
}
let SETTINGS_MAP_ = null;
function settingsMap_() {
  if (SETTINGS_MAP_) return SETTINGS_MAP_;
  const map = {};
  try { rows_("settings").forEach(r => { map[String(r["Fikirana"]).trim()] = r["Sanda"]; }); } catch (e) { }
  return (SETTINGS_MAP_ = map);
}

/* Fee year of the association: October → August (no fee in September) */
const FEE_MONTHS = [10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8];

/* Wallets created by setup when the "Kitapo" tab is empty.
   Ambiny = Eny marks the wallet that receives the rest of every division (it has no goal). */
const DEFAULT_WALLETS = [
  ["KT1", "Ezaka sono", 2000000, "Eny", "Tsia", "Mavitrika"],
  ["KT2", "Isantaona", 8000000, "Eny", "Tsia", "Mavitrika"],
  ["KT3", "Fitsinjo", "", "Eny", "Eny", "Mavitrika"],
  ["KT4", "Fanamiana", 2000000, "Eny", "Tsia", "Mavitrika"],
  ["KT5", "Fampiofanana tanora", 500000, "Eny", "Tsia", "Mavitrika"]
];
const REPORT_SHEET = "Tatitra ara-bola";
const WALLET_SHEET_PREFIX = "Kitapo - ";

const TZ = "Indian/Antananarivo";
const SESSION_SECONDS = 6 * 60 * 60;   // 6 hours (members' area)
const DEVICE_DAYS = 365;                // stay logged in on this phone (until "Hivoaka"), renewed when used
const STAFF_RIGHTS = ["Sekretera", "Mpitahiry vola", "Mpandrindra"];

/* ==========================================================================
   Menu and setup
   ========================================================================== */
function onOpen() {
  SpreadsheetApp.getUi().createMenu("ZA SPaFi")
    .addItem("Hamorona ny takelaka (setup)", "setup")
    .addItem("Hameno ID sy PIN tsy ampy", "fillIdsAndPins")
    .addItem("Havaozina ny tatitra ara-bola sy ny kitapo", "rebuildReports")
    .addItem("Hamarino ny fidirana (ID / PIN)", "checkLogin")
    .addItem("Havaozina ny tatitra tapakila", "rebuildTicketReport")
    .addItem("Tapakila: atombohy fivarotana vaovao", "ticketsNewSale")
    .addSeparator()
    .addItem("SMS: ampidiro ny kaonty SMS Gateway", "smsSetCredentials")
    .addItem("SMS: andramo (alefa SMS iray)", "smsTest")
    .addItem("SMS: alefaso isan'andro ny fampahatsiahivana", "installReminderTrigger")
    .addItem("SMS: ajanony ny fampahatsiahivana", "removeReminderTrigger")
    .addItem("SMS: alefaso ny ID sy PIN (mpikambana voarakitra ao amin'ny Sheet)", "smsSendAccounts")
    .addItem("SMS: jereo ohatra ny hafatra (Fikirana)", "smsPreviewTemplates")
    .addSeparator()
    .addItem("App: ampidiro ny lakile Firebase", "pushSetCredentials")
    .addItem("App: andramo (notification iray)", "pushTest")
    .addToUi();
}

function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(S).forEach(k => {
    const def = S[k];
    let sh = ss.getSheetByName(def.name);
    if (!sh) sh = ss.insertSheet(def.name);
    sh.getRange(1, 1, 1, def.headers.length).setValues([def.headers])
      .setFontWeight("bold").setBackground("#1b3a8a").setFontColor("#ffffff");
    sh.setFrozenRows(1);
    def.widths.forEach((w, i) => sh.setColumnWidth(i + 1, w));
  });

  const rows = 2000;
  const dd = (sheetKey, header, list) => {
    const sh = ss.getSheetByName(S[sheetKey].name);
    const col = S[sheetKey].headers.indexOf(header) + 1;
    const rule = SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(false).build();
    sh.getRange(2, col, rows, 1).setDataValidation(rule);
  };
  const dateCol = (sheetKey, header) => {
    const sh = ss.getSheetByName(S[sheetKey].name);
    const col = S[sheetKey].headers.indexOf(header) + 1;
    sh.getRange(2, col, rows, 1).setNumberFormat("yyyy-mm-dd");
  };
  const textCol = (sheetKey, header) => {
    const sh = ss.getSheetByName(S[sheetKey].name);
    const col = S[sheetKey].headers.indexOf(header) + 1;
    sh.getRange(2, col, rows, 1).setNumberFormat("@");
  };

  dd("members", "Vaomiera", V.commissions);
  dd("members", "Birao", V.yesNo);
  dd("members", "Andraikitra Birao", V.officeRoles);
  dd("members", "Sata", V.memberStatus);
  dd("members", "Zo", V.rights);
  dd("members", "Sokajy", V.feeCategory);
  dd("members", "Lahy/Vavy", V.genders);
  dd("members", "Feo", V.voices);
  dateCol("members", "Daty nahaterahana"); dateCol("members", "Daty niditra"); dateCol("members", "SMS fidirana");
  textCol("members", "Finday"); textCol("members", "PIN");

  dateCol("fees", "Daty naloa"); textCol("fees", "Volana"); dd("fees", "Sata", V.txStatus);
  dd("transactions", "Karazany", V.txType); dd("transactions", "Sata", V.txStatus); dateCol("transactions", "Daty");
  dd("donations", "Sata", V.donationStatus); dd("donations", "Aseho anarana", V.yesNo);
  dd("donations", "Tambajotra", V.operators);
  dateCol("donations", "Daty nandefasana"); dateCol("donations", "Daty voamarina"); textCol("donations", "Finday");
  dateCol("loans", "Daty nindramana"); dateCol("loans", "Daty naverina");
  dd("goals", "Aseho", V.yesNo); dateCol("goals", "Fe-potoana");
  dd("tasks", "Sata", V.taskStatus); dd("tasks", "Aseho", V.yesNo); dd("tasks", "Vaomiera", V.commissions); dateCol("tasks", "Fe-potoana"); dateCol("tasks", "Daty vita");
  dateCol("attendance", "Daty");
  // arrival time column: free text "HH:mm" (the old meeting-type list is removed)
  const attSh = ss.getSheetByName(S.attendance.name);
  attSh.getRange(2, 3, rows, 1).clearDataValidations().setNumberFormat("@");
  dateCol("log", "Daty");
  dd("invitations", "Sata", V.invitationStatus); textCol("invitations", "Finday"); dateCol("invitations", "Daty hanatanterahana");
  dd("wallets", "Aseho", V.yesNo); dd("wallets", "Ambiny", V.yesNo); dd("wallets", "Sata", V.memberStatus);
  ss.getSheetByName(S.wallets.name).getRange(2, 3, rows, 1).setNumberFormat("#,##0");
  ss.getSheetByName(S.wallets.name).getRange(2, 8, rows, 1).setNumberFormat("#,##0");
  dateCol("wallets", "Daty namoronana");
  dateCol("calendar", "Daty");
  textCol("tickets", "Laharana"); textCol("tickets", "Finday mpividy");
  dateCol("tickets", "Daty nomena"); dateCol("tickets", "Daty namidy"); dateCol("tickets", "Daty fanaterana"); dd("tickets", "Aloa tara", V.yesNo);
  ["Vola tokony haloa", "Vola voaloa", "Ambiny"].forEach(h => ss.getSheetByName(S.tickets.name).getRange(2, S.tickets.headers.indexOf(h) + 1, rows, 1).setNumberFormat("#,##0"));
  const wSh = ss.getSheetByName(S.wallets.name);
  if (wSh.getLastRow() < 2) wSh.getRange(2, 1, DEFAULT_WALLETS.length, 6).setValues(DEFAULT_WALLETS);

  // "Tompon'andraikitra" accepts a member ID (ZA-001) or a commission name: no strict list.
  const setSh = ss.getSheetByName(S.settings.name);
  // add the settings that are missing (keeps the values already typed)
  const have = setSh.getLastRow() > 1 ? setSh.getRange(2, 1, setSh.getLastRow() - 1, 1).getValues().map(r => String(r[0])) : [];
  DEFAULT_SETTINGS.concat(SMS_TEMPLATES, TICKET_SETTINGS).filter(d => have.indexOf(d[0]) < 0).forEach(d => {
    setSh.appendRow(d[0] === "Ora fiandohan'ny fivoriana" ? [d[0], "'" + d[1], d[2]] : d);
  });

  // remove the empty default sheet if present
  const def = ss.getSheetByName("Sheet1") || ss.getSheetByName("Feuille 1") || ss.getSheetByName("Feuille1");
  if (def && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);

  try { rebuildReports_(); } catch (e) { console.error("reports", e); }
  try { installTicketTriggers_(); } catch (e) { console.error("ticket triggers", e); }
  SpreadsheetApp.getActive().toast("Vita ny fanomanana ny takelaka.", "ZA SPaFi", 5);
}

/* Gives an ID (ZA-001…) and a 4-digit PIN to members who have none */
function fillIdsAndPins() {
  const sh = sheet_("members");
  const data = sh.getDataRange().getValues();
  const h = data[0];
  const cId = h.indexOf("ID"), cName = h.indexOf("Anarana feno"), cPin = h.indexOf("PIN");
  let max = 0;
  data.slice(1).forEach(r => {
    const m = String(r[cId]).match(/ZA-(\d+)/);
    if (m) max = Math.max(max, Number(m[1]));
  });
  let n = 0;
  for (let i = 1; i < data.length; i++) {
    if (!String(data[i][cName]).trim()) continue;
    if (!String(data[i][cId]).trim()) {
      max++; sh.getRange(i + 1, cId + 1).setValue("ZA-" + ("00" + max).slice(-3)); n++;
    }
    if (!String(data[i][cPin]).trim()) {
      sh.getRange(i + 1, cPin + 1).setValue(String(Math.floor(1000 + Math.random() * 9000))); n++;
    }
  }
  SpreadsheetApp.getActive().toast(n + " sela nofenoina.", "ZA SPaFi", 5);
}

/* ==========================================================================
   Web app entry points
   ========================================================================== */
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || "public";
  try {
    if (action === "public") return json_(publicData_());
    return json_({ ok: false, error: "unknown_action" });
  } catch (err) {
    console.error("request failed", err && err.stack || err);       // visible in Apps Script → Executions
    return json_({ ok: false, error: "server", detail: String(err).slice(0, 300) });
  }
}

function doPost(e) {
  let body = {};
  try { body = JSON.parse(e.postData.contents || "{}"); }
  catch (err) { return json_({ ok: false, error: "bad_json" }); }
  try {
    switch (body.action) {
      case "donation":    return json_(addDonation_(body));
      case "login":       return json_(login_(body));
      case "me":          return json_(withMember_(body, me_));
      case "finance_all": return json_(withMember_(body, financeAll_));
      case "task_done":   return json_(withMember_(body, taskDone_));
      case "add_task":    return json_(withMember_(body, addTask_));
      case "add_goal":    return json_(withMember_(body, addGoal_));
      case "broadcast":   return json_(withMember_(body, broadcast_));
      case "notify_task": return json_(withMember_(body, notifyTask_));
      case "notify_materials": return json_(withMember_(body, notifyMaterials_));
      case "invite":      return json_(addInvitation_(body));
      case "add_member":  return json_(withMember_(body, addMember_));
      case "letter_info": return json_(withMember_(body, letterInfo_));
      case "wallet_save": return json_(withMember_(body, walletSave_));
      case "staff_lists": return json_(withMember_(body, staffLists_));
      case "sync":        return json_(withMember_(body, sync_));
      case "my_info":     return json_(withMember_(body, (m, b) => {
                            const res = memberInfo_(m, String(m["ID"]).trim(), { name: b.name, phone: b.phone, birth: b.birth,
                              gender: b.gender, voice: b.voice, home: b.home, origin: b.origin }, "my_info", "self");
                            return res.ok ? Object.assign(res, { member: { name: res.name, phone: res.phone, birth: res.birth,
                              gender: res.gender, voice: res.voice, home: res.home, origin: res.origin } }) : res;
                          }));
      case "my_photo":    return json_(withMember_(body, (m, b) => {
                            const id = savePhoto_(m["ID"], b.image);
                            return id ? { ok: true, photo: id } : { ok: false, error: "bad_image" };
                          }));
      case "songs":           return json_(withMember_(body, songsList_));
      case "song_get":        return json_(withMember_(body, songGet_));
      case "song_save":       return json_(withMember_(body, songSave_));
      case "song_delete":     return json_(withMember_(body, songDelete_));
      case "msg_read":        return json_(withMember_(body, msgRead_));
      case "msg_delete":      return json_(withMember_(body, msgDelete_));
      case "push_register":   return json_(withMember_(body, pushRegister_));
      case "push_unregister": return json_(withMember_(body, pushUnregister_));
      case "tickets_mine":    return json_(withMember_(body, ticketsMine_));
      case "ticket_get":      return json_(withMember_(body, ticketGet_));
      case "ticket_sell":     return json_(withMember_(body, ticketSell_));
      case "ticket_new":      return json_(withMember_(body, ticketNew_));
      case "ticket_delete":   return json_(withMember_(body, ticketDelete_));
      case "ticket_sms":      return json_(withMember_(body, ticketSms_));
      case "tickets_remind":  return json_(withMember_(body, ticketsRemind_));
      case "tickets_report":  return json_(withMember_(body, ticketsReport_));
      case "logout":      logout_(body.token); return json_({ ok: true });
      default:            return json_({ ok: false, error: "unknown_action" });
    }
  } catch (err) {
    console.error("request failed", err && err.stack || err);       // visible in Apps Script → Executions
    return json_({ ok: false, error: "server", detail: String(err).slice(0, 300) });
  }
}

/* ==========================================================================
   Public data
   ========================================================================== */
function publicData_() {
  const goals = rows_("goals").filter(g => g["ID"] && g["Aseho"] !== "Tsia");
  const tasks = rows_("tasks");
  const outGoals = goals.map(g => {
    const steps = tasks.filter(t => String(t["ID tanjona"]) === String(g["ID"]) && t["Asa"] && t["Aseho"] !== "Tsia")
      .sort((a, b) => iso_(a["Fe-potoana"]) < iso_(b["Fe-potoana"]) ? -1 : 1)
      .map(t => {
        const status = TASK_CODE[t["Sata"]] || "todo";
        return { title: t["Asa"], status, date: status === "done" ? (iso_(t["Daty vita"]) || iso_(t["Fe-potoana"])) : iso_(t["Fe-potoana"]) };
      });
    return { id: g["ID"], title: g["Lohateny"], description: g["Famaritana"], target_date: iso_(g["Fe-potoana"]), steps };
  });

  const donations = rows_("donations").filter(d => d["Sata"] === "Voamarina")
    .map(d => ({ date: iso_(d["Daty nandefasana"]) || iso_(d["Voaray tamin'ny"]),
                 name: d["Aseho anarana"] === "Eny" ? d["Anarana"] : null,
                 amount: num_(d["Vola"]) }));

  const order = V.officeRoles;
  const office = rows_("members")
    .filter(m => m["Birao"] === "Eny" && m["Sata"] !== "Tsy mavitrika" && m["Anarana feno"])
    .map(m => ({ role: m["Andraikitra Birao"] || "", name: m["Anarana feno"] }))
    .sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));

  const wallets = walletState_().wallets.filter(w => w.public && w.active)
    .map(w => ({ id: w.id, name: w.name, goal: w.goal, balance: Math.max(0, w.balance) }));
  return { ok: true, sample: false, updated: iso_(new Date()), goals: outGoals, donations, office, wallets, busy: calendarBusy_() };
}

function addDonation_(b) {
  const amount = num_(b.amount);
  if (!b.name || !b.reference || !b.phone || !(amount > 0)) return { ok: false, error: "missing_fields" };
  // prevent text starting with = + - @ from being read as a formula
  const clip = (s, n) => { const t = String(s || "").slice(0, n); return /^[=+\-@]/.test(t) ? "'" + t : t; };
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    // chosen wallets: only public, active ones; none or "all" = every wallet (public and private)
    const pub = wallets_().filter(w => w.public && w.active).map(w => w.id);
    const chosen = Array.isArray(b.wallets) ? b.wallets.map(String).filter(id => pub.indexOf(id) >= 0) : [];
    sheet_("donations").appendRow([
      new Date(), b.date ? new Date(b.date + "T00:00:00") : "", clip(b.name, 120), "'" + clip(b.phone, 30),
      amount, clip(b.operator, 30), clip(b.reference, 60), b.show_name ? "Eny" : "Tsia",
      clip(b.message, 500), "Miandry", "", chosen.length ? chosen.join(", ") : "Rehetra"
    ]);
  } finally { lock.releaseLock(); }
  return { ok: true };
}

/* ==========================================================================
   Members: login and session
   ========================================================================== */
function login_(b) {
  const ident = String(b.identifier || "").trim();
  const pin = pinText_(b.pin);
  if (!ident || !pin) return { ok: false, error: "missing_fields" };

  const cache = CacheService.getScriptCache();
  const failKey = "fail_" + idKey_(ident);
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= 5) return { ok: false, error: "locked" };

  // several members may share a phone number (family): the PIN decides which one
  const found = findMembers_(ident);
  const m = found.find(x => pinText_(x["PIN"]) === pin);
  if (!m) {
    cache.put(failKey, String(fails + 1), 15 * 60);
    return { ok: false, error: found.length ? "bad_credentials" : "unknown_id" };
  }
  if (m["Sata"] === "Tsy mavitrika") return { ok: false, error: "inactive" };
  cache.remove(failKey);
  const token = Utilities.getUuid();
  if (b.remember && !canAny_(m)) return { ok: false, error: "not_staff" };     // entry app: staff only
  if (b.remember || b.keep) {
    // long session: the phone stays logged in until "Hivoaka" (members' page and entry app)
    PropertiesService.getScriptProperties().setProperty("dev_" + token,
      JSON.stringify({ id: String(m["ID"]).trim(), exp: Date.now() + DEVICE_DAYS * 86400000 }));
    if (Math.random() < 0.05) cleanSessions_();
  } else {
    cache.put("tok_" + token, String(m["ID"]).trim(), SESSION_SECONDS);
  }
  return { ok: true, token, staff: canAny_(m) };
}

/* "za 001", "ZA001", "ZA–001", " ZA-001 " -> "ZA-001" */
function idKey_(v) {
  const t = String(v || "").toUpperCase().replace(/[\s\u2010-\u2015_.]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  const m = t.match(/^([A-Z]+)-?0*(\d+)$/);
  return m ? m[1] + "-" + m[2] : t;
}
/* PIN typed or stored as a number: "'0482", 482, "0482 " -> "0482" (4 digits) */
function pinText_(v) {
  const d = String(v == null ? "" : v).replace(/^'/, "").replace(/\.0+$/, "").replace(/\D/g, "");
  if (!d) return "";
  return d.length < 4 ? ("0000" + d).slice(-4) : d;
}

function findMembers_(ident) {
  const key = idKey_(ident);
  const digits = String(ident).replace(/\D/g, "").slice(-9);
  const looksLikePhone = String(ident).replace(/\D/g, "").length >= 9;
  return rows_("members").filter(m => {
    if (!m["ID"]) return false;
    if (idKey_(m["ID"]) === key) return true;
    const p = String(m["Finday"]).replace(/\D/g, "").slice(-9);
    return looksLikePhone && p.length === 9 && p === digits;
  });
}
function findMember_(ident) { return findMembers_(ident)[0]; }

function withMember_(b, fn) {
  const cache = CacheService.getScriptCache();
  let id = b.token ? cache.get("tok_" + b.token) : null;
  if (!id && b.token) {
    const props = PropertiesService.getScriptProperties();
    const raw = props.getProperty("dev_" + b.token);
    if (raw) {
      const d = JSON.parse(raw);
      if (d.exp > Date.now()) {
        id = d.id;
        // renew a long session that is used, so an active phone never has to log in again
        if (d.exp - Date.now() < (DEVICE_DAYS / 2) * 86400000) {
          d.exp = Date.now() + DEVICE_DAYS * 86400000;
          props.setProperty("dev_" + b.token, JSON.stringify(d));
        }
        cache.put("tok_" + b.token, String(id), SESSION_SECONDS);     // faster next time
      } else props.deleteProperty("dev_" + b.token);
    }
  }
  if (!id) return { ok: false, error: "session_expired" };
  const m = rows_("members").find(r => String(r["ID"]).trim() === String(id).trim());
  if (!m || m["Sata"] === "Tsy mavitrika") return { ok: false, error: "session_expired" };
  return fn(m, b);
}

/* Removes expired long sessions (called now and then at login) */
function cleanSessions_() {
  const props = PropertiesService.getScriptProperties();
  const all = props.getProperties();
  Object.keys(all).forEach(k => {
    if (k.indexOf("dev_") !== 0) return;
    try { if (JSON.parse(all[k]).exp < Date.now()) props.deleteProperty(k); } catch (e) { props.deleteProperty(k); }
  });
}

function logout_(token) {
  if (!token) return;
  CacheService.getScriptCache().remove("tok_" + token);
  PropertiesService.getScriptProperties().deleteProperty("dev_" + token);
}

function isOffice_(m) { return m["Birao"] === "Eny" || m["Zo"] === "Mpandrindra"; }

/* What a person may enter in the phone app */
function isTreasurer_(m) { return m["Zo"] === "Mpitahiry vola" || m["Andraikitra Birao"] === "Mpitahiry vola"; }
function isSecretary_(m) { return m["Zo"] === "Sekretera" || /^Sekretera/.test(String(m["Andraikitra Birao"] || "")); }

/* Who may do what (phone entry app, cards, tasks)
   - income/expenses: Mpitahiry vola, Sekretera (Sekretera's entries wait for the Mpitahiry vola)
   - fees: Mpitahiry vola, Sekretera
   - donation and income/expense confirmation: Mpitahiry vola only
   - loans/returns: Vaomiera Fitaovana, Birao, Mpandrindra
   - arrivals at meetings: Birao, Mpandrindra, Zo = "Mpandray fahatongavana"
   - cards and photos: Birao, Mpandrindra */
function rights_(m) {
  const office = isOffice_(m), treasurer = isTreasurer_(m), secretary = isSecretary_(m);
  return {
    tx: treasurer || secretary,
    tx_direct: treasurer,
    fees: treasurer || secretary,
    confirm: treasurer,
    materials: office || m["Vaomiera"] === "Fitaovana",
    attendance: office || m["Zo"] === "Mpandray fahatongavana",
    cards: office,
    tasks_admin: office,
    members_add: office,                                              // register new members (phone app)
    members_edit: office,                                             // change a member's name, phone, birth date, Vaomiera (phone app)
    members_admin: m["Zo"] === "Mpandrindra",                         // change everything: Birao, Andraikitra, Zo, Sata, Sokajy…
    broadcast: m["Vaomiera"] === "Fifandraisana" || m["Zo"] === "Mpandrindra",  // SMS announcement to everyone
    letters: office || m["Vaomiera"] === "Fifandraisana",                      // official letters (taratasy.html)
    wallets: office || treasurer,                                               // add / edit the wallets (Kitapo)
    solfa: office || m["Vaomiera"] === "Hira sy mozika",                        // write and share songs (Fianarana Solfa)
    tickets: office || treasurer                                                // give tickets to members, reports, printing
  };
}
function canAny_(m) { const r = rights_(m); return r.tx || r.fees || r.confirm || r.materials || r.attendance || r.cards || r.members_add || r.tickets; }

/* ==========================================================================
   Members: dashboard data
   ========================================================================== */
function me_(m) {
  const set = settings_();
  const fy = feeYear_();
  const members = rows_("members");
  const feeRows = confirmedFees_();
  const nameOf = id => { const x = members.find(r => String(r["ID"]) === String(id)); return x ? x["Anarana feno"] : id; };

  /* --- my fees for the current fee year (October → August) --- */
  const months = feeMonths_(m, feeRows, fy, set);

  /* --- my loans --- */
  const mats = rows_("materials");
  const loans = rows_("loans").filter(l => String(l["ID mpikambana"]) === String(m["ID"]))
    .map(l => {
      const mat = mats.find(x => String(x["ID"]) === String(l["ID fitaovana"])) || {};
      return { material_id: l["ID fitaovana"], type: mat["Karazany"] || "", desc: mat["Famaritana"] || "",
               date: iso_(l["Daty nindramana"]), returned: !!l["Daty naverina"], return_date: iso_(l["Daty naverina"]) };
    })
    .sort((a, b) => (a.returned === b.returned ? (a.date < b.date ? 1 : -1) : a.returned ? 1 : -1));

  /* --- tasks --- */
  const goals = rows_("goals");
  const tasks = rows_("tasks").filter(t => t["Asa"]).map(t => {
    const who = String(t["Tompon'andraikitra"] || "");
    const g = goals.find(x => String(x["ID"]) === String(t["ID tanjona"]));
    return {
      id: t["ID"], goal: g ? g["Lohateny"] : "", title: t["Asa"],
      assignee: who, assignee_label: /^ZA-\d+$/i.test(who) ? nameOf(who) : who,
      due: iso_(t["Fe-potoana"]), status: TASK_CODE[t["Sata"]] || "todo", done_date: iso_(t["Daty vita"]),
      mine: canEditTask_(m, who, false), can_edit: canEditTask_(m, who, true),
      goal_id: String(t["ID tanjona"] || ""), visible: t["Aseho"] !== "Tsia", auto: /^TAP-/.test(String(t["ID"] || "")),
      commission: taskCommission_(t, members)
    };
  }).sort((a, b) => (a.due || "9999") < (b.due || "9999") ? -1 : 1);

  /* --- all goals with their steps (also those not shown publicly) --- */
  const goalsOut = goals.filter(g => g["ID"] && g["Lohateny"]).map(g => ({
    id: String(g["ID"]), title: g["Lohateny"], description: g["Famaritana"] || "",
    target_date: iso_(g["Fe-potoana"]), visible: g["Aseho"] !== "Tsia",
    steps: tasks.filter(x => x.goal_id === String(g["ID"]))
  }));

  /* --- rankings (current year) --- */
  const active = members.filter(r => r["ID"] && r["Sata"] !== "Tsy mavitrika");
  const feeTop = active.map(r => ({ name: r["Anarana feno"],
      count: feeMonths_(r, feeRows, fy, set).filter(x => x.on_time).length }))
    .filter(x => x.count > 0).sort((a, b) => b.count - a.count).slice(0, 3);
  const att = attendanceData_(fy, set);
  const attTop = active.map(r => ({ name: r["Anarana feno"],
      count: att.list.filter(a => a.id === String(r["ID"])).length }))
    .filter(x => x.count > 0).sort((a, b) => b.count - a.count).slice(0, 3);

  const out = {
    ok: true,
    member: { id: m["ID"], name: m["Anarana feno"], commission: m["Vaomiera"], office_role: m["Andraikitra Birao"] || "",
              phone: String(m["Finday"] || "").replace(/^'/, ""), birth: iso_(m["Daty nahaterahana"]),
              is_office: isOffice_(m), can: rights_(m), photo: String(m["Sary"] || ""),
              gender: m["Lahy/Vavy"] || "", voice: m["Feo"] || "", home: m["Fonenana"] || "", origin: m["Fileovana niaviana"] || "",
              joined: joinedText_(m["Daty niditra"]) },
    choices: { genders: V.genders, voices: V.voices },
    fees: { year: fy.label, monthly_amount: feeFor_(m, set), category: m["Sokajy"] || "", months },
    attendance: attendanceStats_(m["ID"], att),
    meeting: { start: set.meetingStart, tolerance: set.tolerance || 0 },
    loans, tasks, goals: goalsOut,
    commissions: V.commissions,
    can_add_tasks: isOffice_(m) ? V.commissions : (m["Vaomiera"] ? [m["Vaomiera"]] : []),
    people: members.filter(r => r["ID"] && r["Sata"] !== "Tsy mavitrika")
                   .map(r => ({ id: String(r["ID"]), name: r["Anarana feno"], commission: r["Vaomiera"] || "" })),
    top: { fees: feeTop, attendance: attTop },
    finance: financeSummary_(5)
  };
  Object.assign(out, inboxFor_(m["ID"]));
  /* --- tickets of the sale operation (only when the tab exists) --- */
  if (SpreadsheetApp.getActive().getSheetByName(S.tickets.name)) {
    try {
      const mine = ticketRows_().filter(t => t.member_id === String(m["ID"]).trim() && t.code !== "back");
      out.tickets = { count: mine.length, held: mine.filter(t => t.code === "held").length,
                      unpaid: mine.filter(t => t.code === "unpaid" || t.code === "part").length,
                      paid: mine.filter(t => t.code === "paid").length };
    } catch (e) { console.error("tickets", e); }
  }

  /* --- office only: everyone's fees --- */
  if (isOffice_(m)) {
    out.fees_all = active.map(r => ({ id: r["ID"], name: r["Anarana feno"],
      months: feeMonths_(r, feeRows, fy, set).map(x => x.paid ? (x.on_time ? "on_time" : "late")
                                                      : x.not_member ? "na" : x.future ? "future" : "unpaid") }));
    out.attendance_all = active.map(r => Object.assign({ id: r["ID"], name: r["Anarana feno"] }, attendanceStats_(r["ID"], att)))
      .sort((a, b) => b.present - a.present || a.late - b.late);
  }
  return out;
}

function feeMonths_(m, feeRows, fy, set) {
  const now = new Date();
  const joined = joinedDate_(m["Daty niditra"]);
  const mine = feeRows.filter(f => String(f["ID mpikambana"]) === String(m["ID"]));
  return fy.keys.map(key => {
    const y = Number(key.slice(0, 4)), mo = Number(key.slice(5, 7));
    const f = mine.find(x => monthKey_(x["Volana"]) === key);
    const beforeJoin = joined && (joined.getFullYear() > y || (joined.getFullYear() === y && joined.getMonth() + 1 > mo));
    const deadline = new Date(y, mo, set.deadlineDay, 23, 59, 59);   // day X of the following month
    const future = now <= deadline;                                    // not yet due
    let onTime = false;
    if (f && f["Daty naloa"] instanceof Date) onTime = f["Daty naloa"] <= deadline;
    else if (f) onTime = true;
    return { month: key, paid: !!f, on_time: !!f && onTime, date: f ? iso_(f["Daty naloa"]) : "",
             amount: f ? num_(f["Vola"]) : 0, future, not_member: !!beforeJoin };
  });
}

/* Arrivals at meetings during the fee year: one row per member and day (earliest time kept) */
function attendanceData_(fy, set) {
  const byKey = {};
  rows_("attendance").forEach(a => {
    if (!(a["Daty"] instanceof Date) || a["Daty"] < fy.from || a["Daty"] > fy.to || !a["ID mpikambana"]) return;
    const day = iso_(a["Daty"]), id = String(a["ID mpikambana"]), time = timeText_(a["Ora tonga"]);
    const k = id + "|" + day;
    if (!byKey[k] || (time && (!byKey[k].time || time < byKey[k].time))) byKey[k] = { id, day, time };
  });
  const list = Object.keys(byKey).map(k => byKey[k]);
  const limit = minutes_(set.meetingStart) + (set.tolerance || 0);
  list.forEach(x => { x.late = x.time ? minutes_(x.time) > limit : null; });
  const days = Array.from(new Set(list.map(x => x.day))).sort();
  return { list, meetings: days.length };
}

function attendanceStats_(id, att) {
  const mine = att.list.filter(x => x.id === String(id)).sort((a, b) => (a.day < b.day ? 1 : -1));
  const timed = mine.filter(x => x.time);
  const avg = timed.length ? Math.round(timed.reduce((s, x) => s + minutes_(x.time), 0) / timed.length) : null;
  return {
    meetings: att.meetings, present: mine.length,
    on_time: timed.filter(x => !x.late).length, late: timed.filter(x => x.late).length,
    avg_time: avg === null ? "" : ("0" + Math.floor(avg / 60)).slice(-2) + ":" + ("0" + (avg % 60)).slice(-2),
    last: mine.slice(0, 6).map(x => ({ date: x.day, time: x.time, late: x.late }))
  };
}

function financeSummary_(limit) {
  const set = settings_();
  // entries of the Sekretera count only after the Mpitahiry vola confirmed them
  const tx = rows_("transactions").filter(t => t["Vola"] !== "" && t["Karazany"] && t["Sata"] !== "Miandry" && t["Sata"] !== "Nolavina");
  const don = rows_("donations").filter(d => d["Sata"] === "Voamarina");
  const fees = confirmedFees_().filter(f => f["Vola"] !== "");
  const income = tx.filter(t => t["Karazany"] === "Miditra").reduce((s, t) => s + num_(t["Vola"]), 0);
  const expense = tx.filter(t => t["Karazany"] === "Mivoaka").reduce((s, t) => s + num_(t["Vola"]), 0);
  const donations = don.reduce((s, d) => s + num_(d["Vola"]), 0);
  const feeTotal = fees.reduce((s, f) => s + num_(f["Vola"]), 0);

  const list = tx.map(t => ({ date: iso_(t["Daty"]), type: t["Karazany"] === "Miditra" ? "in" : "out",
                              amount: num_(t["Vola"]), reason: t["Antony"], category: t["Sokajy"] || "", wref: t["Kitapo"] }))
    .concat(don.map(d => ({ date: iso_(d["Daty nandefasana"]) || iso_(d["Voaray tamin'ny"]), type: "in",
                            amount: num_(d["Vola"]), reason: "Fanomezana", category: "donation", wref: d["Kitapo"] })))
    .concat(fees.map(f => ({ date: iso_(f["Daty naloa"]), type: "in", amount: num_(f["Vola"]),
                             reason: "Latsakemboka " + monthKey_(f["Volana"]), category: "fee" })))
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const ws = walletState_();
  const label = ref => {
    if (!ref || ref === "Rehetra") return "";
    return String(ref).split(",").map(x => resolveWallet_(ws.wallets, x)).filter(Boolean).map(w => w.name).join(", ");
  };
  list.forEach(x => { x.wallet = label(x.wref); delete x.wref; });
  return {
    wallets: ws.wallets.filter(w => w.active).map(w => ({ id: w.id, name: w.name, goal: w.goal, balance: w.balance,
      public: w.public, rest: w.rest, active: w.active })),
    wallets_all: ws.wallets.map(w => ({ id: w.id, name: w.name, goal: w.goal, balance: w.balance, public: w.public, rest: w.rest, active: w.active })),
    opening: set.opening, income: income + donations + feeTotal, expense, donations, fees: feeTotal,
    balance: set.opening + income + donations + feeTotal - expense,
    total_count: list.length,
    recent: limit ? list.slice(0, limit) : list
  };
}

function financeAll_(m) { return { ok: true, finance: financeSummary_(0) }; }

function canEditTask_(m, who, allowOffice) {
  who = String(who || "").trim().toLowerCase();
  if (!who) return allowOffice && isOffice_(m);
  if (who === String(m["ID"]).toLowerCase()) return true;
  if (m["Vaomiera"] && who === String(m["Vaomiera"]).toLowerCase()) return true;
  return allowOffice && isOffice_(m);
}

/* Commission of a task: the "Vaomiera" column, else the commission in charge, else the member's commission */
function taskCommission_(t, members) {
  if (t["Vaomiera"]) return String(t["Vaomiera"]);
  const who = String(t["Tompon'andraikitra"] || "").trim();
  const c = V.commissions.find(x => x.toLowerCase() === who.toLowerCase());
  if (c) return c;
  const mem = members.find(x => String(x["ID"]).toUpperCase() === who.toUpperCase());
  return mem ? String(mem["Vaomiera"] || "") : "";
}

/* Next free ID like A12 / T4 in a sheet */
function nextId_(key, prefix) {
  let max = 0;
  rows_(key).forEach(r => { const mm = String(r["ID"]).match(new RegExp("^" + prefix + "(\\d+)$")); if (mm) max = Math.max(max, Number(mm[1])); });
  return prefix + (max + 1);
}

/* A commission adds a task (step) to a goal; Birao/Mpandrindra may add for any commission */
function addTask_(m, b) {
  const commission = V.commissions.find(c => c === b.commission);
  if (!commission) return { ok: false, error: "missing_fields" };
  if (!isOffice_(m) && m["Vaomiera"] !== commission) return { ok: false, error: "forbidden" };
  const title = String(b.title || "").trim();
  if (!title) return { ok: false, error: "missing_fields" };
  if (!rows_("goals").some(g => String(g["ID"]) === String(b.goal_id))) return { ok: false, error: "not_found" };
  let assignee = commission;
  if (b.assignee && b.assignee !== commission) {
    const mem = rows_("members").find(x => String(x["ID"]) === String(b.assignee));
    if (!mem) return { ok: false, error: "unknown_member" };
    assignee = String(mem["ID"]);
  }
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const id = nextId_("tasks", "A");
    sheet_("tasks").appendRow([id, String(b.goal_id), safe_(title, 200), assignee, b.due ? dateFrom_(b.due) : "",
      "Hatao", "", "Nampiditra: " + m["Anarana feno"], b.visible === false ? "Tsia" : "Eny", commission]);
    return { ok: true, id };
  } finally { lock.releaseLock(); }
}

/* Birao/Mpandrindra add a goal */
function addGoal_(m, b) {
  if (!isOffice_(m)) return { ok: false, error: "forbidden" };
  const title = String(b.title || "").trim();
  if (!title) return { ok: false, error: "missing_fields" };
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const id = nextId_("goals", "T");
    sheet_("goals").appendRow([id, safe_(title, 200), safe_(b.description, 500), b.due ? dateFrom_(b.due) : "", b.visible === false ? "Tsia" : "Eny"]);
    return { ok: true, id };
  } finally { lock.releaseLock(); }
}

function taskDone_(m, b) {
  const sh = sheet_("tasks");
  const data = sh.getDataRange().getValues();
  const h = data[0];
  const cId = h.indexOf("ID"), cWho = h.indexOf("Tompon'andraikitra"), cSt = h.indexOf("Sata"), cDone = h.indexOf("Daty vita");
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][cId]) === String(b.task_id)) {
      if (/^TAP-/.test(String(b.task_id))) return { ok: false, error: "auto_task" };   // closes itself when the tickets are sold and paid
      if (!canEditTask_(m, data[i][cWho], true)) return { ok: false, error: "forbidden" };
      if (cDone === cSt + 1) sh.getRange(i + 1, cSt + 1, 1, 2).setValues([["Vita", new Date()]]);   // one write
      else { sh.getRange(i + 1, cSt + 1).setValue("Vita"); sh.getRange(i + 1, cDone + 1).setValue(new Date()); }
      return { ok: true };
    }
  }
  return { ok: false, error: "not_found" };
}

/* ==========================================================================
   Helpers
   ========================================================================== */
function sheet_(key) {
  const sh = SpreadsheetApp.getActive().getSheetByName(S[key].name);
  if (!sh) throw new Error("Missing sheet: " + S[key].name + " (run setup)");
  return sh;
}

/* Rows as objects keyed by header; empty rows skipped */
function rows_(key) {
  const values = sheet_(key).getDataRange().getValues();
  const h = values.shift() || [];
  return values.filter(r => r.some(c => c !== "" && c !== null))
    .map(r => { const o = {}; h.forEach((k, i) => { o[k] = r[i]; }); return o; });
}

function settings_() {
  const map = {};
  rows_("settings").forEach(r => { map[r["Fikirana"]] = r["Sanda"]; });
  const monthly = num_(map["Latsakemboka isam-bolana"]) || 0;
  return {
    monthly: monthly,
    feeStudent: num_(map["Latsakemboka mpianatra"]) || monthly,
    feeWorker: num_(map["Latsakemboka miasa"]) || monthly,
    deadlineDay: num_(map["Daty farany handoavana"]) || 10,
    opening: num_(map["Vola tany am-boalohany"]) || 0,
    reminderDays: num_(map["Fampahatsiahivana (andro mialoha)"]) || 3,
    meetingStart: timeText_(map["Ora fiandohan'ny fivoriana"]) || "14:00",
    inviteContact: String(map["Fifandraisana mandray fanasana (ID)"] || "").trim(),
    assocEmail: String(map["Mailaka fikambanana"] || "").trim(),
    siteUrl: String(map["Rohy tranonkala"] || "").trim(),
    birthdayText: map["Hafatra tsingerintaona"] === undefined ? DEFAULT_SETTINGS.find(d => d[0] === "Hafatra tsingerintaona")[1]
                                                              : String(map["Hafatra tsingerintaona"] || "").trim(),
    tolerance: num_(map["Fahatarana azo leferina (minitra)"])
  };
}

/* Fees counted as paid: not waiting for confirmation, not rejected (old rows without Sata count) */
function confirmedFees_() { return rows_("fees").filter(f => f["Sata"] !== "Miandry" && f["Sata"] !== "Nolavina"); }

/* Monthly fee of a member according to the "Sokajy" column */
function feeFor_(m, set) {
  if (m["Sokajy"] === "Mpianatra") return set.feeStudent;
  if (m["Sokajy"] === "Miasa") return set.feeWorker;
  return set.monthly;
}

/* Current fee year: October → August. September already belongs to the next year. */
function feeYear_(now) {
  now = now || new Date();
  const start = now.getMonth() + 1 >= 9 ? now.getFullYear() : now.getFullYear() - 1;
  const keys = FEE_MONTHS.map(mo => (mo >= 10 ? start : start + 1) + "-" + ("0" + mo).slice(-2));
  return { label: start + "–" + (start + 1), keys: keys,
           from: new Date(start, 9, 1), to: new Date(start + 1, 7, 31, 23, 59, 59) };
}

/* "14:05", a Date (time cell) or 14.08… → "14:05" */
function timeText_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, "HH:mm");
  const m = String(v || "").match(/(\d{1,2})[:h](\d{2})/);
  return m ? ("0" + m[1]).slice(-2) + ":" + m[2] : "";
}
function minutes_(hhmm) { const p = String(hhmm).split(":"); return Number(p[0]) * 60 + Number(p[1]); }

function iso_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, "yyyy-MM-dd");
  return v ? String(v).slice(0, 10) : "";
}
/* "Daty niditra" may be a full date, a month ("2015-03") or a year only ("2015").
   joinedText_ → "2015" | "2015-03" | "2015-03-14"; joinedDate_ → first day of that period (for the fees). */
function joinedText_(v) {
  if (v instanceof Date) {
    const serial = Math.round((v - new Date(1899, 11, 30)) / 86400000);
    if (v.getFullYear() < 1910 && serial >= 1930 && serial <= 2100) return String(serial);  // "2015" typed in a date cell
    return Utilities.formatDate(v, TZ, "yyyy-MM-dd");
  }
  if (typeof v === "number") return v >= 1930 && v <= 2100 ? String(Math.round(v)) : "";
  const s = String(v || "").trim().replace(/^'/, "");
  let m;
  if ((m = s.match(/^(\d{4})$/))) return m[1];
  if ((m = s.match(/^(\d{4})-(\d{1,2})$/))) return m[1] + "-" + ("0" + m[2]).slice(-2);
  if ((m = s.match(/^(\d{1,2})\/(\d{4})$/))) return m[2] + "-" + ("0" + m[1]).slice(-2);
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return m[0];
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2);
  return "";
}
function joinedDate_(v) {
  const t = joinedText_(v);
  if (!t) return null;
  const p = t.split("-").map(Number);
  return new Date(p[0], (p[1] || 1) - 1, p[2] || 1);
}
/* Value written in the sheet: a real date when complete, text otherwise (so Sheets does not turn it into a date) */
function joinedCell_(t) { return /^\d{4}-\d{2}-\d{2}$/.test(t) ? dateFrom_(t) : "'" + t; }

function monthKey_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, "yyyy-MM");
  return String(v || "").trim().replace(/^'/, "").slice(0, 7);
}
function num_(v) { return Number(String(v).replace(/[^\d.-]/g, "")) || 0; }
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ==========================================================================
   Phone entry app (fampidirana.html) – staff only
   ========================================================================== */
function staffLists_(m) {
  if (!canAny_(m)) return { ok: false, error: "forbidden" };
  const r = rights_(m);
  const now = new Date();
  const set = settings_();
  const members = rows_("members").filter(x => x["ID"] && x["Sata"] !== "Tsy mavitrika");
  const nameOf = id => { const x = members.find(y => String(y["ID"]) === String(id)); return x ? x["Anarana feno"] : ""; };

  const paid = {};
  rows_("fees").filter(f => f["Sata"] !== "Nolavina").forEach(f => {   // pending fees count here to avoid entering them twice
    const id = String(f["ID mpikambana"]); const k = monthKey_(f["Volana"]);
    if (!id || !k) return;
    (paid[id] = paid[id] || []).push(k);
  });

  const loans = rows_("loans");
  const materials = rows_("materials").filter(x => x["ID"]).map(x => {
    const open = loans.filter(l => String(l["ID fitaovana"]) === String(x["ID"]) && !l["Daty naverina"]).pop();
    return { id: String(x["ID"]), type: x["Karazany"] || "", desc: x["Famaritana"] || "", size: x["Habe"] || "",
             holder_id: open ? String(open["ID mpikambana"]) : "", holder_name: open ? nameOf(open["ID mpikambana"]) : "",
             since: open ? iso_(open["Daty nindramana"]) : "" };
  });

  const out = {
    ok: true,
    me: { id: m["ID"], name: m["Anarana feno"], can: r },
    year: feeYear_(now).label,
    fee_months: feeYear_(now).keys,
    members: members.map(x => Object.assign(r.members_edit ? { phone: String(x["Finday"] || "").replace(/^'/, ""), birth: iso_(x["Daty nahaterahana"]),
                                                  gender: x["Lahy/Vavy"] || "", voice: x["Feo"] || "", home: x["Fonenana"] || "",
                                                  origin: x["Fileovana niaviana"] || "" } : {},
                               r.members_admin ? { birao: x["Birao"] || "Tsia", status: x["Sata"] || "Mavitrika", right: x["Zo"] || "Mpikambana",
                                                   joined: joinedText_(x["Daty niditra"]) } : {},
                               { id: String(x["ID"]), name: x["Anarana feno"], commission: x["Vaomiera"] || "",
                                 role: x["Andraikitra Birao"] || "", photo: String(x["Sary"] || ""),
                                 category: x["Sokajy"] || "", fee: feeFor_(x, set),
                                 paid: paid[String(x["ID"])] || [] })),
    materials,
    choices: { commissions: V.commissions, office_roles: V.officeRoles, rights: V.rights, statuses: V.memberStatus, categories: V.feeCategory,
               genders: V.genders, voices: V.voices },
    wallets: walletState_().wallets.filter(w => w.active).map(w => ({ id: w.id, name: w.name, balance: w.balance }))
  };
  if (r.tickets) {
    out.tickets = ticketRows_().map(t => ({ n: t.n, member_id: t.member_id, status: t.code, paid: t.paid }));
    out.ticket_handovers = ticketHandovers_().map(h => ({ id: h.id, member_id: h.member_id, amount: h.amount, date: h.date, by: h.by }));
  }
  if (r.confirm) {
    out.pending_tx = rows_("transactions").filter(t => t["Sata"] === "Miandry" && t["ID"]).map(t => ({
      id: String(t["ID"]), date: iso_(t["Daty"]), kind: t["Karazany"] === "Miditra" ? "in" : "out",
      amount: num_(t["Vola"]), reason: t["Antony"] || "", category: t["Sokajy"] || "", by: t["Nampiditra"] || "" }));
    const people = rows_("members");
    const groups = {};
    rows_("fees").filter(f => f["Sata"] === "Miandry" && f["ID"]).forEach(f => {
      const id = String(f["ID"]);
      const g = groups[id] = groups[id] || { id, date: iso_(f["Daty naloa"]), member_id: String(f["ID mpikambana"]), months: [], amount: 0, by: f["Nampiditra"] || "" };
      g.months.push(monthKey_(f["Volana"])); g.amount += num_(f["Vola"]);
    });
    out.pending_fees = Object.keys(groups).map(k => {
      const g = groups[k]; const p = people.find(x => String(x["ID"]) === g.member_id);
      return Object.assign(g, { member_name: p ? p["Anarana feno"] : g.member_id });
    });
    out.pending_donations = rows_("donations").filter(d => d["Sata"] === "Miandry").map(d => ({
      key: donationKey_(d), date: iso_(d["Daty nandefasana"]), name: d["Anarana"], phone: String(d["Finday"] || ""),
      amount: num_(d["Vola"]), operator: d["Tambajotra"] || "", reference: String(d["Référence"] || ""),
      show_name: d["Aseho anarana"] === "Eny", message: d["Hafatra"] || "" }));
  }
  return out;
}

function donationKey_(d) {
  const t = d["Voaray tamin'ny"] instanceof Date ? Utilities.formatDate(d["Voaray tamin'ny"], TZ, "yyyy-MM-dd'T'HH:mm:ss") : String(d["Voaray tamin'ny"]);
  return String(d["Référence"] || "") + "|" + t;
}

const MONEY_OPS = ["tx", "tx_status", "fee", "fee_status", "donation_status"];

/* Receives the queue of operations saved on the phone (possibly offline) */
function sync_(m, b) {
  if (!canAny_(m)) return { ok: false, error: "forbidden" };
  const ops = Array.isArray(b.ops) ? b.ops.slice(0, 200) : [];
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const logSh = sheet_("log");
    let moneyChanged = false;
    const done = {};
    rows_("log").forEach(l => { if (l["op_id"]) done[String(l["op_id"])] = true; });
    const results = ops.map(op => {
      if (!op || !op.op_id) return { op_id: "", ok: false, error: "bad_op" };
      if (done[op.op_id]) return { op_id: op.op_id, ok: true, dup: true };
      let res;
      try { res = applyOp_(m, op.type, op.data || {}); }
      catch (err) { res = { ok: false, error: String(err) }; }
      if (res.ok) {
        const logged = Object.assign({}, op.data || {}); if (logged.image) logged.image = "(sary)";
        logSh.appendRow([new Date(), m["Anarana feno"], op.type, JSON.stringify(logged).slice(0, 500), op.op_id]);
        done[op.op_id] = true;
      }
      if (res.ok && !res.dup && MONEY_OPS.indexOf(op.type) >= 0) moneyChanged = true;
      return Object.assign({ op_id: op.op_id }, res);
    });
    if (moneyChanged) { try { rebuildReports_(); } catch (e) { console.error("reports", e); } }
    return { ok: true, results };
  } finally { lock.releaseLock(); }
}

function applyOp_(m, type, d) {
  const r = rights_(m);
  const who = m["Anarana feno"];
  const date = dateFrom_(d.date);
  const memberExists = id => rows_("members").some(x => String(x["ID"]) === String(id));

  switch (type) {
    case "tx": {
      if (!r.tx) return { ok: false, error: "forbidden" };
      const amount = num_(d.amount);
      if (!(amount > 0) || !d.reason || (d.kind !== "in" && d.kind !== "out")) return { ok: false, error: "missing_fields" };
      const status = r.tx_direct ? "Voamarina" : "Miandry";
      const w = d.wallet ? resolveWallet_(wallets_(), d.wallet) : null;     // empty = shared between the wallets
      sheet_("transactions").appendRow([date, d.kind === "in" ? "Miditra" : "Mivoaka", amount, safe_(d.reason, 200),
        safe_(d.category, 60), who, status, "TX-" + Utilities.getUuid().slice(0, 8), w ? w.id : ""]);
      return { ok: true, pending: status === "Miandry" };
    }
    case "fee_status": {
      if (!r.confirm) return { ok: false, error: "forbidden" };
      if (d.status !== "Voamarina" && d.status !== "Nolavina") return { ok: false, error: "missing_fields" };
      const sh = sheet_("fees");
      const data = sh.getDataRange().getValues();
      const h = data[0];
      const cId = h.indexOf("ID"), cSt = h.indexOf("Sata");
      let n = 0;
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][cId]) === String(d.id)) { sh.getRange(i + 1, cSt + 1).setValue(d.status); n++; }
      }
      return n ? { ok: true } : { ok: false, error: "not_found" };
    }
    case "tx_status": {
      if (!r.confirm) return { ok: false, error: "forbidden" };
      if (d.status !== "Voamarina" && d.status !== "Nolavina") return { ok: false, error: "missing_fields" };
      const sh = sheet_("transactions");
      const data = sh.getDataRange().getValues();
      const h = data[0];
      const cId = h.indexOf("ID"), cSt = h.indexOf("Sata");
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][cId]) === String(d.id)) {
          sh.getRange(i + 1, cSt + 1).setValue(d.status);
          return { ok: true };
        }
      }
      return { ok: false, error: "not_found" };
    }
    case "fee": {
      if (!r.fees) return { ok: false, error: "forbidden" };
      const member = rows_("members").find(x => String(x["ID"]) === String(d.member_id));
      if (!member) return { ok: false, error: "unknown_member" };
      const amount = feeFor_(member, settings_());                 // fixed by the member's Sokajy
      const months = (d.months || []).filter(k => /^\d{4}-(0[1-8]|1[0-2])$/.test(k));   // never September
      if (!(amount > 0) || !months.length) return { ok: false, error: "missing_fields" };
      const existing = rows_("fees").filter(f => String(f["ID mpikambana"]) === String(d.member_id) && f["Sata"] !== "Nolavina").map(f => monthKey_(f["Volana"]));
      const status = r.tx_direct ? "Voamarina" : "Miandry";       // the Sekretera's entries wait for the Mpitahiry vola
      const batch = "FE-" + Utilities.getUuid().slice(0, 8);
      const sh = sheet_("fees");
      const added = [], skipped = [];
      months.forEach(k => {
        if (existing.indexOf(k) >= 0) { skipped.push(k); return; }
        sh.appendRow([date, String(d.member_id), "'" + k, amount, who, "", status, batch]);
        added.push(k);
      });
      return { ok: true, added, skipped, amount, pending: status === "Miandry" };
    }
    case "loan": {
      if (!r.materials) return { ok: false, error: "forbidden" };
      if (!rows_("materials").some(x => String(x["ID"]) === String(d.material_id))) return { ok: false, error: "unknown_material" };
      if (!memberExists(d.member_id)) return { ok: false, error: "unknown_member" };
      const open = rows_("loans").some(l => String(l["ID fitaovana"]) === String(d.material_id) && !l["Daty naverina"]);
      if (open) return { ok: false, error: "already_out" };
      sheet_("loans").appendRow([date, String(d.material_id), String(d.member_id), "", safe_(d.note, 200)]);
      return { ok: true };
    }
    case "return": {
      if (!r.materials) return { ok: false, error: "forbidden" };
      const sh = sheet_("loans");
      const data = sh.getDataRange().getValues();
      const h = data[0];
      const cMat = h.indexOf("ID fitaovana"), cRet = h.indexOf("Daty naverina");
      for (let i = data.length - 1; i >= 1; i--) {
        if (String(data[i][cMat]) === String(d.material_id) && !data[i][cRet]) {
          sh.getRange(i + 1, cRet + 1).setValue(date);
          return { ok: true };
        }
      }
      return { ok: false, error: "not_out" };
    }
    case "attendance": {
      if (!r.attendance) return { ok: false, error: "forbidden" };
      if (!memberExists(d.member_id)) return { ok: false, error: "unknown_member" };
      const day = iso_(date);
      const time = timeText_(d.time) || Utilities.formatDate(new Date(), TZ, "HH:mm");
      const dup = rows_("attendance").some(a => iso_(a["Daty"]) === day && String(a["ID mpikambana"]) === String(d.member_id));
      if (dup) return { ok: true, dup: true };                      // first arrival of the day is kept
      sheet_("attendance").appendRow([date, String(d.member_id), "'" + time]);
      return { ok: true };
    }
    case "donation_status": {
      if (!r.confirm) return { ok: false, error: "forbidden" };
      if (d.status !== "Voamarina" && d.status !== "Nolavina") return { ok: false, error: "missing_fields" };
      const sh = sheet_("donations");
      const data = sh.getDataRange().getValues();
      const h = data[0];
      const cSt = h.indexOf("Sata"), cDate = h.indexOf("Daty voamarina");
      for (let i = 1; i < data.length; i++) {
        const row = {}; h.forEach((k, j) => { row[k] = data[i][j]; });
        if (donationKey_(row) === d.key) {
          sh.getRange(i + 1, cSt + 1).setValue(d.status);
          sh.getRange(i + 1, cDate + 1).setValue(new Date());
          return { ok: true };
        }
      }
      return { ok: false, error: "not_found" };
    }
    case "tickets_assign": return ticketsAssign_(m, d);
    case "tickets_return": return ticketsReturn_(m, d);
    case "tickets_handover": return ticketsHandover_(m, d);
    case "tickets_handover_cancel": return ticketsHandoverCancel_(m, d);
    case "member_info": {
      if (!r.members_edit) return { ok: false, error: "forbidden" };
      return memberInfo_(m, d.member_id, d, "member_info", r.members_admin ? "admin" : "office");
    }
    case "photo": {
      if (!r.cards) return { ok: false, error: "forbidden" };
      if (!memberExists(d.member_id)) return { ok: false, error: "unknown_member" };
      const id = savePhoto_(d.member_id, d.image);
      return id ? { ok: true, photo: id } : { ok: false, error: "bad_image" };
    }
    default:
      return { ok: false, error: "unknown_op" };
  }
}

function dateFrom_(s) {
  const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date();
}
/* Text from the phone: limit length and stop it being read as a formula */
function safe_(s, n) { const t = String(s || "").slice(0, n); return /^[=+\-@]/.test(t) ? "'" + t : t; }

/* ==========================================================================
   SMS reminders – "SMS Gateway for Android" (https://sms-gate.app), cloud mode
   1. Install the app on the spare Android phone, switch on "Cloud server",
      note the username and password it shows.
   2. Menu ZA SPaFi > SMS: ampidiro ny kaonty SMS Gateway
   3. Menu ZA SPaFi > SMS: andramo   (test)
   4. Menu ZA SPaFi > SMS: alefaso isan'andro ny fampahatsiahivana (daily, ~8:00)
   ========================================================================== */
const SMS_URL = "https://api.sms-gate.app/3rdparty/v1/messages";
const SMS_MAX_PER_RUN = 60;

function smsSetCredentials() {
  const ui = SpreadsheetApp.getUi();
  const u = ui.prompt("SMS Gateway", "Username (hita ao amin'ny application, Cloud server):", ui.ButtonSet.OK_CANCEL);
  if (u.getSelectedButton() !== ui.Button.OK) return;
  const p = ui.prompt("SMS Gateway", "Password:", ui.ButtonSet.OK_CANCEL);
  if (p.getSelectedButton() !== ui.Button.OK) return;
  PropertiesService.getScriptProperties().setProperties({ SMS_USER: u.getResponseText().trim(), SMS_PASS: p.getResponseText().trim() });
  ui.alert("Voatahiry ny kaonty SMS.");
}

function smsTest() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt("SMS fanandramana", "Laharana handefasana (oh: 034 12 345 67):", ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const res = smsSend_([r.getResponseText()], "ZA SPaFi Toliara: SMS fanandramana. Mandeha tsara ny fampahatsiahivana.");
  ui.alert(res.ok ? "Lasa ny SMS." : "Tsy lasa: " + res.error);
}

function smsSend_(phones, text) {
  const props = PropertiesService.getScriptProperties();
  const user = props.getProperty("SMS_USER"), pass = props.getProperty("SMS_PASS");
  if (!user || !pass) return { ok: false, error: "Tsy mbola misy kaonty SMS (menu ZA SPaFi > SMS)" };
  const numbers = phones.map(phoneIntl_).filter(Boolean);
  if (!numbers.length) return { ok: false, error: "Tsy misy laharana mety" };
  const unique = Array.from(new Set(numbers));
  // send in groups of 20 numbers per request
  for (let i = 0; i < unique.length; i += 20) {
    const res = UrlFetchApp.fetch(SMS_URL, {
      method: "post", contentType: "application/json", muteHttpExceptions: true,
      headers: { Authorization: "Basic " + Utilities.base64Encode(user + ":" + pass) },
      payload: JSON.stringify({ textMessage: { text: text }, phoneNumbers: unique.slice(i, i + 20) })
    });
    const code = res.getResponseCode();
    if (code < 200 || code >= 300) return { ok: false, error: "HTTP " + code + " " + res.getContentText().slice(0, 200), sent: i };
  }
  return { ok: true, sent: unique.length };
}

/* "034 12 345 67" / "0341234567" / "+261 34..." -> "+261341234567" */
function phoneIntl_(p) {
  const d = String(p || "").replace(/\D/g, "");
  if (/^261\d{9}$/.test(d)) return "+" + d;
  if (/^0\d{9}$/.test(d)) return "+261" + d.slice(1);
  if (/^\d{9}$/.test(d)) return "+261" + d;
  return "";
}

function installReminderTrigger() {
  removeReminderTrigger(true);
  ScriptApp.newTrigger("sendReminders").timeBased().everyDays(1).atHour(8).create();
  SpreadsheetApp.getUi().alert("Hisy fampahatsiahivana SMS alefa isan'andro amin'ny 8 ora maraina eo ho eo.");
}
function removeReminderTrigger(silent) {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "sendReminders").forEach(t => ScriptApp.deleteTrigger(t));
  if (silent !== true) SpreadsheetApp.getUi().alert("Najanona ny fampahatsiahivana SMS.");
}

/* Runs every day: N days before the deadline, on the day, and the day after (if not done) */
function sendReminders() {
  try { sendBirthdays_(); } catch (e) { console.error("birthdays", e); }
  const set = settings_();
  const members = rows_("members").filter(x => x["ID"] && x["Sata"] !== "Tsy mavitrika");
  const sent = {};
  rows_("log").forEach(l => { if (String(l["op_id"]).indexOf("rem|") === 0) sent[l["op_id"]] = true; });
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const fmt = d => Utilities.formatDate(d, TZ, "dd/MM");
  const logSh = sheet_("log");
  let count = 0;

  rows_("tasks").forEach(t => {
    if (count >= SMS_MAX_PER_RUN) return;
    if (!t["Asa"] || t["Sata"] === "Vita" || !(t["Fe-potoana"] instanceof Date)) return;
    const due = new Date(t["Fe-potoana"]); due.setHours(0, 0, 0, 0);
    const days = Math.round((due - today) / 86400000);
    let kind = "";
    if (days === set.reminderDays) kind = "before";
    else if (days === 0) kind = "today";
    else if (days === -1) kind = "late";
    if (!kind) return;
    const key = "rem|" + t["ID"] + "|" + kind + "|" + iso_(due);
    if (sent[key]) return;

    const who = String(t["Tompon'andraikitra"] || "").trim();
    const targets = /^ZA-\d+$/i.test(who)
      ? members.filter(x => String(x["ID"]).toUpperCase() === who.toUpperCase())
      : members.filter(x => String(x["Vaomiera"]).toLowerCase() === who.toLowerCase());
    const phones = targets.map(x => x["Finday"]).filter(Boolean);
    const appIds = targets.map(x => String(x["ID"]));
    if (!appIds.length) return;

    const title = String(t["Asa"]).slice(0, 60);
    const text = tpl_(kind === "before" ? "SMS: asa – andro vitsy mialoha" : kind === "today" ? "SMS: asa – androany ny fe-potoana" : "SMS: asa – tara",
                      { asa: title, daty: fmt(due), andro: days });
    const res = phones.length ? smsSend_(phones, text) : { ok: false, error: "no_phone" };
    inbox_(appIds, "asa", text);
    const pushed = pushToMembers_(appIds, text);
    // logged even without SMS: the message is in the members' inbox, so it is not sent twice
    logSh.appendRow([new Date(), res.ok ? "SMS" : "Hafatra", "reminder", title + " → " + targets.map(x => x["ID"]).join(", ") + (pushed ? " (+" + pushed + " app)" : ""), key]);
    count += phones.length;
    if (!res.ok && phones.length) console.error("SMS failed for task " + t["ID"] + ": " + res.error);
  });
}

/* ==========================================================================
   Birthdays: run every morning with sendReminders (same daily trigger).
   SMS + app inbox + notification to the member, once per year (journal "bday|ID|year").
   Born on 29 February: wished on 28 February in other years.
   ========================================================================== */
function sendBirthdays_() {
  const text0 = settings_().birthdayText;
  if (!text0) return 0;
  const now = new Date();
  const md = Utilities.formatDate(now, TZ, "MM-dd"), year = Utilities.formatDate(now, TZ, "yyyy");
  const leap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const sent = {};
  rows_("log").forEach(l => { if (String(l["op_id"]).indexOf("bday|") === 0) sent[l["op_id"]] = true; });
  const logSh = sheet_("log");
  let n = 0;
  rows_("members").forEach(x => {
    if (!x["ID"] || x["Sata"] === "Tsy mavitrika" || !(x["Daty nahaterahana"] instanceof Date)) return;
    let bmd = Utilities.formatDate(x["Daty nahaterahana"], TZ, "MM-dd");
    if (bmd === "02-29" && !leap(Number(year))) bmd = "02-28";
    if (bmd !== md) return;
    const key = "bday|" + x["ID"] + "|" + year;
    if (sent[key]) return;
    const text = String(text0).replace(/\{anarana\}/g, String(x["Anarana feno"] || "").trim());
    const phone = String(x["Finday"] || "");
    const res = phone && phoneIntl_(phone) ? smsSend_([phone], "ZA SPaFi Toliara: " + text) : { ok: false, error: "no_phone" };
    inbox_([String(x["ID"])], "tsingerintaona", text);
    const pushed = pushToMembers_([String(x["ID"])], "🎂 " + text);
    logSh.appendRow([new Date(), res.ok ? "SMS" : "Hafatra", "birthday", x["ID"] + " " + x["Anarana feno"] + (res.ok ? "" : " (" + res.error + ")") + (pushed ? " (+app)" : ""), key]);
    n++;
  });
  return n;
}

/* ==========================================================================
   Account SMS for members typed directly in the Sheet (old members)
   Menu ZA SPaFi > SMS: alefaso ny ID sy PIN …
   Sends to every active member who has a phone number and whose "SMS fidirana"
   cell is empty: their ID, PIN and the link. The date is then written in
   "SMS fidirana" (empty the cell to send again). Members added from the app
   get the "Tongasoa …" SMS instead (addMember_).
   ========================================================================== */
const ACCOUNT_SMS_MAX = 80;   // per run (Apps Script time limit); run again for the rest

function accountSmsText_(name, id, pin, url) {
  return tpl_("SMS: voarakitra (mpikambana ao amin'ny Sheet)", { anarana: String(name).trim().slice(0, 60), rohy: url, id: id, pin: pin });
}

/* Menu: shows every editable text filled with example values, and how many SMS each one costs */
function smsParts_(text) {
  const gsm = /^[A-Za-z0-9 \r\n@£$¥èéùìòÇØøÅå_ÆæßÉ!"#%&'()*+,\-.\/:;<=>?¡ÄÖÑÜ§¿äöñüà^{}\\\[~\]|€]*$/.test(text);
  const n = text.length, one = gsm ? 160 : 70, part = gsm ? 153 : 67;
  return { n, gsm, parts: n <= one ? 1 : Math.ceil(n / part) };
}
function smsPreviewTemplates() {
  const ex = { anarana: "Rakoto Jean", rohy: membersUrl_("") || "https://…/mpikambana.html", id: "ZA-012", pin: "4821",
               asa: "Hividy lamba fanamiana", daty: "20/12", andro: 3, fitaovana: "Akanjo fotsy M" };
  const items = SMS_TEMPLATES.map(d => [d[0], tpl_(d[0], ex)]);
  const bday = settings_().birthdayText;
  items.push(["Hafatra tsingerintaona", bday ? "ZA SPaFi Toliara: " + bday.replace(/\{anarana\}/g, ex.anarana) : "(tsy alefa: foana)"]);
  const out = items.map(([k, t]) => {
    const p = smsParts_(t);
    const left = (t.match(/\{[a-z]+\}/g) || []);
    return "■ " + k + "  —  " + p.n + " litera = " + p.parts + " SMS" + (p.gsm ? "" : " (misy litera manokana: 70 isaky ny SMS)") +
           (left.length ? "  ⚠ teny tsy fantatra: " + left.join(" ") : "") + "\n" + t;
  }).join("\n\n");
  SpreadsheetApp.getUi().alert("Ohatra ny hafatra (Fikirana)", out, SpreadsheetApp.getUi().ButtonSet.OK);
}

function markAccountSms_(rowNo) {
  if (!rowNo) return;
  const sh = sheet_("members");
  const c = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String).indexOf("SMS fidirana");
  if (c >= 0) sh.getRange(rowNo, c + 1).setValue(new Date());
}

function smsSendAccounts() {
  const ui = SpreadsheetApp.getUi();
  const url = membersUrl_("");
  if (!url) { ui.alert("Fenoy aloha ny \"Rohy tranonkala\" ao amin'ny takelaka Fikirana (oh: https://zaspafi-toliara.github.io/fifandraisana/)."); return; }
  fillIdsAndPins();
  const sh = sheet_("members");
  const data = sh.getDataRange().getValues(); const h = data[0].map(String);
  const col = k => h.indexOf(k);
  if (col("SMS fidirana") < 0) { ui.alert("Tsy misy ny tsanganana \"SMS fidirana\": alefaso aloha ny ZA SPaFi > Hamorona ny takelaka (setup)."); return; }
  const done = {};
  rows_("log").forEach(l => { if (/^smsw\|/.test(String(l["op_id"])) && / ok$/.test(String(l["Antsipiriany"] || ""))) done[String(l["op_id"]).slice(5)] = true; });
  const todo = [];
  for (let i = 1; i < data.length; i++) {
    const r = data[i];
    const id = String(r[col("ID")]).trim(), name = String(r[col("Anarana feno")]).trim(), pin = String(r[col("PIN")]).replace(/^'/, "").trim();
    const phone = String(r[col("Finday")] || "");
    if (!id || !name || !pin || r[col("Sata")] === "Tsy mavitrika") continue;
    if (String(r[col("SMS fidirana")] || "").trim() || done[id]) continue;
    if (!phoneIntl_(phone)) continue;
    todo.push({ row: i + 1, id, name, pin, phone });
  }
  if (!todo.length) { ui.alert("Tsy misy SMS halefa: efa nandray avokoa ireo manana laharana finday (na tsy misy laharana)."); return; }
  const batch = todo.slice(0, ACCOUNT_SMS_MAX);
  const list = batch.slice(0, 15).map(x => x.id + " " + x.name).join("\n") + (batch.length > 15 ? "\n… sy " + (batch.length - 15) + " hafa" : "");
  const ok = ui.alert("SMS ID sy PIN", batch.length + " mpikambana no handray SMS" + (todo.length > batch.length ? " (" + todo.length + " no tokony handray; avereno indray aorian'ity ho an'ny ambiny)" : "") +
                      ":\n\n" + list + "\n\nOhatra:\n" + accountSmsText_(batch[0].name, batch[0].id, "••••", url) + "\n\nAlefa?", ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;
  const cSms = col("SMS fidirana") + 1, logSh = sheet_("log");
  let sent = 0, failed = [];
  batch.forEach(x => {
    const res = smsSend_([x.phone], accountSmsText_(x.name, x.id, x.pin, url));
    if (res.ok) { sh.getRange(x.row, cSms).setValue(new Date()); sent++; }
    else failed.push(x.id + " (" + res.error + ")");
    logSh.appendRow([new Date(), "Sheet", "sms_account", x.id + (res.ok ? " ok" : " " + res.error), "smsa|" + x.id + "|" + Utilities.getUuid().slice(0, 8)]);
  });
  ui.alert(sent + " SMS lasa." + (failed.length ? "\nTsy lasa: " + failed.slice(0, 10).join(", ") : "") +
           (todo.length > batch.length ? "\nMbola misy " + (todo.length - batch.length) + ": avereno ny menu." : ""));
}

/* ==========================================================================
   Tickets (Tapakila) – sale operation
   Tab "Tapakila": one row per ticket given to a member (number = Laharana, QR "ZAT-0001").
   - Birao / Mpitahiry vola (phone app): give tickets to a member (scan the member,
     then the tickets), or take back unsold tickets.
   - The member (members' page): scans a ticket and enters the buyer, the products,
     the amount paid. Amount due, rest and status are computed here.
   - Tab "Tatitra tapakila" is rebuilt after each change (totals per member and product).
   ========================================================================== */
function ticketCfg_() {
  const map = settingsMap_();
  const g = (name) => { const v = map[name]; if (v !== undefined) return v; const d = TICKET_SETTINGS.find(x => x[0] === name); return d ? d[1] : ""; };
  const products = TICKET_SLOTS.map(i => {
    const parts = String(g("Tapakila: vokatra " + i) || "").split("|").map(x => x.trim());
    if (!parts[0]) return null;
    const unit = parts[1] || "isa";
    return { name: parts[0].slice(0, 40), unit: unit.slice(0, 12), price: num_(parts[2]), late: num_(parts[3] || 0), decimal: /^(kg|kilao|l|litatra|m)$/i.test(unit) };
  });
  const dv = g("Tapakila: daty fanaterana");
  return {
    title: String(g("Tapakila: lohateny")),
    text: String(g("Tapakila: hafatra")),
    products: products,                       // 6 slots, null = not used (keeps the columns Vokatra 1–6 stable)
    late_label: String(g("Tapakila: fotoana aloa tara") || ""),
    deliveries: dv instanceof Date ? [iso_(dv)] : String(dv || "").split(/[,;\n]+/).map(x => x.trim()).map(x => {
      let m = x.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); if (m) return m[1] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[3]).slice(-2);
      m = x.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) return m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2);
      return "";
    }).filter(Boolean).slice(0, 3)
  };
}
/* amount of one ticket: quantities × price (late price when "aloa tara" and the product has one) */
function ticketDue_(q, late, cfg) {
  return Math.round(cfg.products.reduce((s, p, i) => s + (p ? (Number(q[i]) || 0) * (late && p.late ? p.late : p.price) : 0), 0));
}
function ticketNo_(v) {                                   // "ZAT-0007", "7", 7 → "0007"
  const m = String(v == null ? "" : v).trim().replace(/^'/, "").toUpperCase().replace(/^ZAT-?/, "").match(/^0*(\d{1,5})$/);
  if (!m || Number(m[1]) < 1) return "";
  return ("000" + Number(m[1])).slice(-Math.max(4, String(Number(m[1])).length));
}
function ticketCode_(t) {
  const k = Object.keys(TICKET_STATUS).find(x => TICKET_STATUS[x] === t.status);
  return k || "held";
}
function ticketStatusOf_(buyer, due, paid) {
  if (!buyer && !(due > 0)) return TICKET_STATUS.held;
  if (paid >= due && due > 0) return TICKET_STATUS.paid;
  if (paid > 0) return TICKET_STATUS.part;
  return TICKET_STATUS.unpaid;
}
function ticketsSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(S.tickets.name);
  if (!sh) {
    sh = ss.insertSheet(S.tickets.name);
    sh.getRange(1, 1, 1, S.tickets.headers.length).setValues([S.tickets.headers]).setFontWeight("bold").setBackground("#1b3a8a").setFontColor("#ffffff");
    sh.setFrozenRows(1);
    S.tickets.widths.forEach((w, i) => sh.setColumnWidth(i + 1, w));
    ticketHeaderNotes_(sh);
  } else {   // columns added in a later version: put them at the end
    const h = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
    S.tickets.headers.filter(k => h.indexOf(k) < 0).forEach(k => {
      const col = sh.getLastColumn() + 1;
      sh.getRange(1, col).setValue(k).setFontWeight("bold").setBackground("#1b3a8a").setFontColor("#ffffff");
    });
  }
  return sh;
}
/* the header cells "Vokatra 1–4" get a note with the product name of this sale */
function ticketHeaderNotes_(sh) {
  try {
    const cfg = ticketCfg_();
    const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    TICKET_SLOTS.forEach(i => { const c = h.indexOf("Vokatra " + i); const p = cfg.products[i - 1];
      if (c >= 0) sh.getRange(1, c + 1).setNote(p ? p.name + " (" + p.unit + ", " + p.price + " Ar" + (p.late ? ", aloa tara " + p.late + " Ar" : "") + ")" : "tsy ampiasaina"); });
  } catch (e) { /* notes are only a help */ }
}
/* All tickets as objects (+ row number in the sheet) */
function ticketRows_() {
  const sh = ticketsSheet_();
  const data = sh.getDataRange().getValues(); const h = data[0].map(String);
  const c = k => h.indexOf(k);
  const qc = TICKET_SLOTS.map(i => c("Vokatra " + i));
  const out = [];
  for (let i = 1; i < data.length; i++) {
    const r = data[i];
    const n = ticketNo_(r[c("Laharana")]);
    if (!n) continue;
    const t = {
      row: i + 1, n, member_id: String(r[c("ID mpikambana")] || "").trim(), member_name: String(r[c("Mpivarotra")] || ""),
      given: iso_(r[c("Daty nomena")]), buyer: String(r[c("Mpividy")] || ""), phone: String(r[c("Finday mpividy")] || "").replace(/^'/, ""),
      q: qc.map(k => (k >= 0 ? num_(r[k]) : 0)),
      due: num_(r[c("Vola tokony haloa")]), paid: num_(r[c("Vola voaloa")]), rest: num_(r[c("Ambiny")]),
      status: String(r[c("Sata")] || TICKET_STATUS.held), sold: iso_(r[c("Daty namidy")]), note: String(r[c("Fanamarihana")] || ""),
      delivery: c("Daty fanaterana") >= 0 ? iso_(r[c("Daty fanaterana")]) : "",
      late: c("Aloa tara") >= 0 && r[c("Aloa tara")] === "Eny",
      entered_by: c("Nampiditra") >= 0 ? String(r[c("Nampiditra")] || "") : ""
    };
    t.code = ticketCode_(t);
    out.push(t);
  }
  return out;
}
function ticketOut_(t) { const o = Object.assign({}, t); delete o.row; return o; }
function ticketWrite_(t) {
  const sh = ticketsSheet_();
  const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const q = t.q || [];
  const val = {
    "Laharana": "'" + t.n, "ID mpikambana": t.member_id, "Mpivarotra": t.member_name, "Daty nomena": t.given ? dateFrom_(t.given) : "",
    "Mpividy": safe_(t.buyer, 120), "Finday mpividy": t.phone ? "'" + String(t.phone).slice(0, 30) : "",
    "Vola tokony haloa": t.due || 0, "Vola voaloa": t.paid || 0, "Ambiny": Math.max(0, (t.due || 0) - (t.paid || 0)),
    "Sata": t.status, "Daty namidy": t.sold ? dateFrom_(t.sold) : "", "Fanamarihana": safe_(t.note, 300), "Nohavaozina": new Date(),
    "Daty fanaterana": t.delivery ? dateFrom_(t.delivery) : "", "Aloa tara": t.late ? "Eny" : "",
    "Nampiditra": safe_(t.entered_by || "", 120)
  };
  TICKET_SLOTS.forEach(i => { val["Vokatra " + i] = q[i - 1] || ""; });
  const row = h.map(k => (k in val ? val[k] : ""));
  if (t.row) sh.getRange(t.row, 1, 1, row.length).setValues([row]);
  else { sh.appendRow(row); t.row = sh.getLastRow(); }
}
function memberName_(id) {
  const x = rows_("members").find(r => String(r["ID"]).trim() === String(id).trim());
  return x ? String(x["Anarana feno"]) : "";
}

/* Phone app (sync op): give tickets to a member. Sold tickets are never moved. */
function ticketsAssign_(m, d) {
  if (!rights_(m).tickets) return { ok: false, error: "forbidden" };
  const name = memberName_(d.member_id);
  if (!name) return { ok: false, error: "unknown_member" };
  const nums = Array.from(new Set((d.numbers || []).map(ticketNo_).filter(Boolean))).slice(0, 500);
  if (!nums.length) return { ok: false, error: "missing_fields" };
  const all = ticketRows_(), byN = {}; all.forEach(t => { byN[t.n] = t; });
  const skipped = [];
  nums.forEach(n => {
    const t = byN[n];
    if (t && ["unpaid", "part", "paid"].indexOf(t.code) >= 0 && t.member_id !== String(d.member_id)) { skipped.push(n); return; }
    const x = t || { n };
    Object.assign(x, { member_id: String(d.member_id), member_name: name, given: d.date || iso_(new Date()) });
    if (!t || t.code === "back") Object.assign(x, { status: TICKET_STATUS.held, buyer: "", phone: "", q: [0, 0, 0, 0], due: 0, paid: 0, sold: "", note: x.note || "", delivery: "", late: false, entered_by: "" });
    ticketWrite_(x);
  });
  safeTicketReport_();
  safeTicketTasks_([String(d.member_id)].concat(all.filter(t => nums.indexOf(t.n) >= 0).map(t => t.member_id)));
  return { ok: true, assigned: nums.length - skipped.length, skipped };
}
/* Phone app (sync op): unsold tickets brought back */
function ticketsReturn_(m, d) {
  if (!rights_(m).tickets) return { ok: false, error: "forbidden" };
  const nums = (d.numbers || []).map(ticketNo_).filter(Boolean);
  let n = 0;
  const who = [];
  ticketRows_().filter(t => nums.indexOf(t.n) >= 0 && t.code === "held").forEach(t => { t.status = TICKET_STATUS.back; ticketWrite_(t); n++; who.push(t.member_id); });
  safeTicketReport_();
  safeTicketTasks_(who);
  return { ok: true, returned: n };
}

/* Members' page: my tickets (+ the products and prices of the sale) */
function ticketsMine_(m) {
  const id = String(m["ID"]).trim();
  const mine = ticketRows_().filter(t => t.member_id === id && t.code !== "back").map(ticketOut_).sort((a, b) => a.n < b.n ? -1 : 1);
  const handed = ticketHandovers_().filter(h => h.member_id === id).reduce((a, h) => a + h.amount, 0);
  return { ok: true, cfg: ticketCfg_(), tickets: mine, handed, can_manage: !!rights_(m).tickets };
}
function ticketGet_(m, b) {
  const n = ticketNo_(b.n);
  if (!n) return { ok: false, error: "bad_ticket" };
  const t = ticketRows_().find(x => x.n === n);
  if (!t || t.code === "back") return { ok: true, ticket: { n, code: "free" }, cfg: ticketCfg_(), claim: true };
  return { ok: true, ticket: ticketOut_(t), cfg: ticketCfg_(), other: t.member_id !== String(m["ID"]).trim(), locked: ticketLocked_(m, t) };
}
/* Members' page: a sale without a paper ticket (by phone, or on the delivery day): the next free
   number of the e-ticket series (Fikirana "Tapakila: laharana e-ticket", 9001 by default) is given to the member. */
function ticketNew_(m) {
  const start = Math.max(1, Math.floor(num_(settingsMap_()["Tapakila: laharana e-ticket"]) || 9001));
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  let t;
  try {
    const used = {}; ticketRows_().forEach(x => { used[Number(x.n)] = true; });
    let n = start; while (used[n]) n++;
    t = { n: ticketNo_(n), member_id: String(m["ID"]).trim(), member_name: String(m["Anarana feno"]), given: iso_(new Date()),
          status: TICKET_STATUS.held, buyer: "", phone: "", q: [0, 0, 0, 0], due: 0, paid: 0, sold: "", note: "e-ticket", delivery: "", late: false };
    ticketWrite_(t);
  } finally { lock.releaseLock(); }
  const out = ticketOut_(t); out.code = "held";
  safeTicketTasks_([out.member_id]);
  return { ok: true, ticket: out, cfg: ticketCfg_() };
}

/* Members' page: the e-ticket sent to the buyer by SMS through the association's SMS gateway.
   By the seller, the member who entered the sale, or the Birao / Mpitahiry vola. */
function ticketSms_(m, b) {
  const n = ticketNo_(b.n);
  if (!n) return { ok: false, error: "bad_ticket" };
  const t = ticketRows_().find(x => x.n === n);
  if (!t || !t.buyer) return { ok: false, error: "not_found" };
  const id = String(m["ID"]).trim(), me = String(m["Anarana feno"]);
  if (t.member_id !== id && String(t.entered_by || "").indexOf(me) !== 0 && !rights_(m).tickets) return { ok: false, error: "forbidden" };
  if (!phoneIntl_(t.phone)) return { ok: false, error: "no_phone" };
  const cfg = ticketCfg_();
  const ar = v => String(Math.round(v || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " Ar";
  const order = cfg.products.map((p, i) => { const q = t.q[i]; if (!p || !q) return ""; return (p.unit && p.unit !== "isa" ? String(q).replace(".", ",") + " " + p.unit + " " : q + " x ") + p.name; }).filter(Boolean).join(", ");
  const text = tpl_("SMS: e-ticket ho an'ny mpividy", {
    lohateny: cfg.title, laharana: t.n, mpividy: t.buyer, kaomandy: order + (t.late && cfg.late_label ? " (aloa " + cfg.late_label + ")" : ""),
    fanaterana: t.delivery ? "Fanaterana: " + t.delivery.split("-").reverse().join("/") + "\n" : "",
    vola: ar(t.due), voaloa: ar(t.paid), ambiny: ar(Math.max(0, t.due - t.paid)), mpivarotra: t.member_name });
  const res = smsSend_([t.phone], text);
  sheet_("log").appendRow([new Date(), me, "ticket_sms", t.n + " → " + t.phone + (res.ok ? " ok" : " " + res.error), "tks|" + Utilities.getUuid()]);
  return res.ok ? { ok: true, phone: t.phone } : { ok: false, error: "sms_failed", detail: res.error };
}

/* Members' page: remove an empty e-ticket made by mistake (no buyer, nothing sold).
   Only e-tickets (note "e-ticket"), by the member who has it or the Birao / Mpitahiry vola. */
function ticketDelete_(m, b) {
  const n = ticketNo_(b.n);
  if (!n) return { ok: false, error: "bad_ticket" };
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  let who = "";
  try {
    const t = ticketRows_().find(x => x.n === n);
    if (!t) return { ok: false, error: "not_found" };
    if (t.note !== "e-ticket" || t.buyer || t.due > 0 || t.paid > 0 || t.code !== "held") return { ok: false, error: "not_empty" };
    if (t.member_id !== String(m["ID"]).trim() && !rights_(m).tickets) return { ok: false, error: "forbidden" };
    ticketsSheet_().deleteRow(t.row);
    who = t.member_id;
    sheet_("log").appendRow([new Date(), m["Anarana feno"], "ticket_delete", "e-ticket " + n, "tkd|" + Utilities.getUuid()]);
  } finally { lock.releaseLock(); }
  safeTicketReport_(); safeTicketTasks_([who]);
  return { ok: true };
}

/* A sold ticket can be changed only by its seller (e.g. a later payment) and by the Birao / Mpitahiry vola */
function ticketLocked_(m, t) {
  const sold = ["unpaid", "part", "paid"].indexOf(t.code) >= 0;
  return sold && t.member_id !== String(m["ID"]).trim() && !rights_(m).tickets;
}

/* Members' page: the sale of one ticket (buyer, quantities, amount paid) */
function ticketSell_(m, b) {
  const n = ticketNo_(b.n);
  if (!n) return { ok: false, error: "bad_ticket" };
  const id = String(m["ID"]).trim();
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    // A ticket given to another member stays that member's (the seller); the one who types it is kept in "Nampiditra".
    let t = ticketRows_().find(x => x.n === n);
    if (t && ticketLocked_(m, t)) return { ok: false, error: "sold_locked", holder: t.member_name, by: t.entered_by };
    if (!t || t.code === "back") {   // ticket not given to anyone: it becomes the seller's
      t = Object.assign(t || { n }, { member_id: id, member_name: String(m["Anarana feno"]), given: iso_(new Date()), note: "" });
    }
    const cfg = ticketCfg_();
    const qin = Array.isArray(b.q) ? b.q : [];
    t.q = cfg.products.map((p, i) => {
      if (!p) return 0;
      const x = Math.round(Number(String(qin[i] || 0).replace(",", ".")) * 100) / 100;
      if (!(x > 0) || x >= 1000) return 0;
      return p.decimal ? x : Math.floor(x);
    });
    t.buyer = String(b.buyer || "").replace(/\s+/g, " ").trim().slice(0, 120);
    t.phone = String(b.phone || "").trim().slice(0, 30);
    t.late = !!b.late && cfg.products.some((p, i) => p && p.late && t.q[i] > 0);
    t.due = ticketDue_(t.q, t.late, cfg);
    t.paid = Math.max(0, Math.round(num_(b.paid)));
    t.note = String(b.note || "").slice(0, 300);
    t.delivery = cfg.deliveries.indexOf(String(b.delivery || "")) >= 0 ? String(b.delivery) : "";
    if (!t.buyer && t.due > 0) return { ok: false, error: "missing_buyer" };
    t.status = ticketStatusOf_(t.buyer, t.due, t.paid);
    t.sold = t.status === TICKET_STATUS.held ? "" : (t.sold || iso_(new Date()));
    t.entered_by = String(m["Anarana feno"]) + (t.member_id !== id ? " (" + id + ")" : "");
    ticketWrite_(t);
    sheet_("log").appendRow([new Date(), m["Anarana feno"], "ticket_sell", n + " · " + t.buyer + " · " + t.due + " Ar / " + t.paid + " Ar", "tk|" + Utilities.getUuid()]);
  } finally { lock.releaseLock(); }
  safeTicketReport_();
  const t2 = ticketRows_().find(x => x.n === n);
  safeTicketTasks_([t2.member_id]);
  return { ok: true, ticket: ticketOut_(t2) };
}

/* Totals used by the Sheet report and the PDF */
function ticketSummary_(all) {
  const cfg = ticketCfg_();
  const live = all.filter(t => t.code !== "back");
  const isSold = t => ["unpaid", "part", "paid"].indexOf(t.code) >= 0;
  const sold = live.filter(isSold);
  const sum = (arr, f) => arr.reduce((s, t) => s + (Number(f(t)) || 0), 0);
  const r2 = x => Math.round(x * 100) / 100;
  const products = cfg.products.map((p, i) => p && {
    i, name: p.name, unit: p.unit, price: p.price, late: p.late,
    qty: r2(sum(sold, t => t.q[i])), qty_late: p.late ? r2(sum(sold.filter(t => t.late), t => t.q[i])) : 0,
    amount: Math.round(sum(sold, t => t.q[i] * (t.late && p.late ? p.late : p.price)))
  }).filter(Boolean);
  const byMember = {};
  const newG = (id, name) => ({ id, name, taken: 0, sold: 0, unpaid: 0, due: 0, paid: 0, handed: 0, held_money: 0 });
  live.forEach(t => {
    const g = byMember[t.member_id] = byMember[t.member_id] || newG(t.member_id, t.member_name);
    g.taken++;
    if (isSold(t)) { g.sold++; g.due += t.due; g.paid += t.paid; if (t.code !== "paid") g.unpaid++; }
  });
  const hand = ticketHandovers_();
  hand.forEach(h => { const g = byMember[h.member_id] = byMember[h.member_id] || newG(h.member_id, h.member_name); g.handed += h.amount; });
  Object.keys(byMember).forEach(k => { const g = byMember[k]; g.held_money = Math.max(0, g.paid - g.handed); });
  const keys = Array.from(new Set(cfg.deliveries.concat(sold.map(t => t.delivery || "")))).sort((a, b) => (a || "9") < (b || "9") ? -1 : 1);
  return {
    tickets: live.length, sold: sold.length, held: live.filter(t => t.code === "held").length, back: all.length - live.length,
    due: sum(sold, t => t.due), paid: sum(sold, t => t.paid), handed: hand.reduce((a, h) => a + h.amount, 0), products,
    handovers: hand.map(h => ({ id: h.id, member_id: h.member_id, name: h.member_name, amount: h.amount, date: h.date, by: h.by })),
    deliveries: keys.map(k => { const a = sold.filter(t => (t.delivery || "") === k);
      return { date: k, tickets: a.length, q: cfg.products.map((p, i) => (p ? r2(sum(a, t => t.q[i])) : 0)), due: sum(a, t => t.due) }; })
      .filter(x => x.date || x.tickets),
    members: Object.keys(byMember).map(k => byMember[k]).sort((a, b) => b.due - a.due || a.name.localeCompare(b.name))
  };
}
function ticketsReport_(m) {
  if (!rights_(m).tickets) return { ok: false, error: "forbidden" };
  try { ticketTasksSyncAll_(); } catch (e) { console.error("ticket tasks", e); }
  const all = ticketRows_().sort((a, b) => a.n < b.n ? -1 : 1);
  return { ok: true, cfg: ticketCfg_(), summary: ticketSummary_(all), tickets: all.map(ticketOut_), date: Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd HH:mm") };
}
function safeTicketReport_() { try { rebuildTicketReport_(); } catch (e) { console.error("ticket report", e); } }
/* ---------- money handed over by the sellers to the treasurer ----------
   Tab "Tapakila natolotra": one row per hand-over. Each one also makes an income line in "Vola"
   (Miditra, Sokajy "Tapakila"), so the cash and the wallets count only the money really received.
   Cancelling a hand-over marks its income line "Nolavina". */
const HANDOVER_SHEET = "Tapakila natolotra";
const HANDOVER_HEADERS = ["Daty", "ID mpikambana", "Mpivarotra", "Vola", "Noraisin'i", "ID vola miditra", "Fanamarihana", "ID", "Sata"];
function handoverSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(HANDOVER_SHEET);
  if (!sh) {
    sh = ss.insertSheet(HANDOVER_SHEET);
    sh.getRange(1, 1, 1, HANDOVER_HEADERS.length).setValues([HANDOVER_HEADERS]).setFontWeight("bold").setBackground("#1b3a8a").setFontColor("#ffffff");
    sh.setFrozenRows(1);
    [110, 110, 180, 110, 160, 140, 220, 140, 100].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  }
  return sh;
}
function ticketHandovers_(withCancelled) {
  const ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(HANDOVER_SHEET);
  if (!sh || sh.getLastRow() < 2) return [];
  const data = sh.getDataRange().getValues(), h = data[0].map(String), c = k => h.indexOf(k);
  const out = [];
  for (let i = 1; i < data.length; i++) {
    const r = data[i], amount = num_(r[c("Vola")]);
    if (!r[c("ID mpikambana")] || !(amount > 0)) continue;
    const st = String(r[c("Sata")] || "");
    if (st === "Nofoanana" && !withCancelled) continue;
    out.push({ row: i + 1, id: String(r[c("ID")] || ""), date: iso_(r[c("Daty")]), member_id: String(r[c("ID mpikambana")]).trim(),
               member_name: String(r[c("Mpivarotra")] || ""), amount, by: String(r[c("Noraisin'i")] || ""),
               tx_id: String(r[c("ID vola miditra")] || ""), note: String(r[c("Fanamarihana")] || ""), status: st });
  }
  return out;
}
function ticketsHandover_(m, d) {
  const r = rights_(m);
  if (!r.tickets) return { ok: false, error: "forbidden" };
  const amount = Math.round(num_(d.amount));
  const name = memberName_(d.member_id);
  if (!name) return { ok: false, error: "unknown_member" };
  if (!(amount > 0)) return { ok: false, error: "missing_fields" };
  const id = String(d.id || "").slice(0, 40) || "TH-" + Utilities.getUuid().slice(0, 8);
  if (ticketHandovers_(true).some(h => h.id === id)) return { ok: true, duplicate: true };   // sent twice
  const date = dateFrom_(d.date), who = String(m["Anarana feno"]);
  const cfg = settingsMap_(), wname = String(cfg["Tapakila: kitapo"] || "").trim();
  const w = wname ? resolveWallet_(wallets_(), wname) : null;
  const status = r.tx_direct ? "Voamarina" : "Miandry";
  const txId = "TX-" + Utilities.getUuid().slice(0, 8);
  sheet_("transactions").appendRow([date, "Miditra", amount, safe_("Tapakila – " + name + " (" + d.member_id + ")", 200),
    "Tapakila", who, status, txId, w ? w.id : ""]);
  handoverSheet_().appendRow([date, String(d.member_id), name, amount, who, txId, safe_(d.note || "", 200), id, ""]);
  sheet_("log").appendRow([new Date(), who, "tickets_handover", name + " · " + amount + " Ar", "th|" + id]);
  try { rebuildTicketReport_(); } catch (e) { console.error(e); }
  return { ok: true, pending: status === "Miandry", id };
}
function ticketsHandoverCancel_(m, d) {
  if (!rights_(m).tickets) return { ok: false, error: "forbidden" };
  const h = ticketHandovers_().find(x => x.id === String(d.id));
  if (!h) return { ok: false, error: "not_found" };
  const sh = handoverSheet_(), hd = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  sh.getRange(h.row, hd.indexOf("Sata") + 1).setValue("Nofoanana");
  if (h.tx_id) {
    const tx = sheet_("transactions"), data = tx.getDataRange().getValues(), th = data[0].map(String);
    const cId = th.indexOf("ID"), cSt = th.indexOf("Sata");
    for (let i = 1; i < data.length; i++) if (String(data[i][cId]) === h.tx_id) { tx.getRange(i + 1, cSt + 1).setValue("Nolavina"); break; }
  }
  sheet_("log").appendRow([new Date(), m["Anarana feno"], "tickets_handover_cancel", h.member_name + " · " + h.amount + " Ar", "thx|" + h.id]);
  try { rebuildTicketReport_(); } catch (e) { console.error(e); }
  return { ok: true };
}

function rebuildTicketReport() {
  rebuildTicketReport_();
  ticketTasksSyncAll_();
  SpreadsheetApp.getActive().toast("Voavao ny tatitra tapakila sy ny asa (Tapakila).", "ZA SPaFi", 5);
}
/* Manual changes in the Sheet: any edit, paste, row insertion or deletion in "Tapakila"
   (or in "Tatitra tapakila") rebuilds the report and resyncs the TAP- tasks.
   Installable triggers (created by setup) because the task sync may send notifications. */
function installTicketTriggers_() {
  const ss = SpreadsheetApp.getActive();
  ScriptApp.getProjectTriggers()
    .filter(t => ["ticketsOnEdit", "ticketsOnChange"].indexOf(t.getHandlerFunction()) >= 0)
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("ticketsOnEdit").forSpreadsheet(ss).onEdit().create();
  ScriptApp.newTrigger("ticketsOnChange").forSpreadsheet(ss).onChange().create();
}
function ticketsOnEdit(e) {
  const sh = e && e.range && e.range.getSheet();
  if (!sh) return;
  const n = sh.getName();
  if (n !== S.tickets.name && n !== TICKET_REPORT_SHEET && n !== HANDOVER_SHEET) return;
  ticketsAutoSync_();
}
function ticketsOnChange(e) {
  // plain cell edits are handled by ticketsOnEdit; this catches row/column insertions and deletions
  if (!e || ["INSERT_ROW", "REMOVE_ROW", "INSERT_COLUMN", "REMOVE_COLUMN", "OTHER"].indexOf(e.changeType) < 0) return;
  const ss = SpreadsheetApp.getActive();
  const act = ss.getActiveSheet ? ss.getActiveSheet() : null;
  const n = act ? act.getName() : "";
  if (n && n !== S.tickets.name && n !== TICKET_REPORT_SHEET && n !== HANDOVER_SHEET) return;
  ticketsAutoSync_();
}
function ticketsAutoSync_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    rebuildTicketReport_();
    ticketTasksSyncAll_();
  } catch (err) {
    console.error("ticketsAutoSync", err);
  } finally { lock.releaseLock(); }
}

/* every "TAP-…" task checked again against the Tapakila tab (after rows were changed or deleted by hand) */
function ticketTasksSyncAll_() {
  const tasks = sheet_("tasks").getDataRange().getValues();
  const cId = tasks[0].map(String).indexOf("ID");
  const ids = tasks.slice(1).map(r => String(r[cId])).filter(x => /^TAP-ZA-\d+$/.test(x)).map(x => x.slice(4));
  ticketRows_().forEach(t => { if (t.member_id) ids.push(t.member_id); });
  ticketTasksSync_(ids);
}
function rebuildTicketReport_() {
  const ss = SpreadsheetApp.getActive();
  const s = ticketSummary_(ticketRows_()), cfg = ticketCfg_();
  let sh = ss.getSheetByName(TICKET_REPORT_SHEET);
  if (!sh) sh = ss.insertSheet(TICKET_REPORT_SHEET);
  sh.clear();
  const W = Math.max(9, s.products.length + 3), pad = a => a.concat(Array(W).fill("")).slice(0, W);
  const rows = [pad([cfg.title + " – tatitra"]), pad(["Novaozina: " + Utilities.formatDate(new Date(), TZ, "dd/MM/yyyy HH:mm")]), pad([]),
                pad(["Vokatra", "Isa", "Vidiny", "Vola", "Anisan'izany aloa tara"])];
  const head = [4];
  s.products.forEach(p => rows.push(pad([p.name + " (" + p.unit + ")", p.qty, p.price + (p.late ? " / " + p.late : ""), p.amount, p.late ? p.qty_late : ""])));
  rows.push(pad(["Fitambarany", "", "", s.products.reduce((a, p) => a + p.amount, 0)]));
  const totalRow = rows.length;
  rows.push(pad([]));
  rows.push(pad(["Tapakila nomena", s.tickets, "Lafo", s.sold, "Mbola eny amin'ny mpikambana", s.held]));
  rows.push(pad(["Vola tokony haloa", s.due, "Vola voaloa", s.paid, "Ambiny", s.due - s.paid]));
  rows.push(pad(["Natolotra ny mpitahiry vola", s.handed, "Mbola eny amin'ny mpivarotra", Math.max(0, s.paid - s.handed)]));
  rows.push(pad([]));
  rows.push(pad(["ID", "Mpivarotra", "Tapakila noraisina", "Lafo", "Tsy mbola voaloa", "Vola tokony haloa", "Vola voaloa", "Natolotra", "Mbola eny aminy"])); head.push(rows.length);
  s.members.forEach(g => rows.push(pad([g.id, g.name, g.taken, g.sold, g.unpaid, g.due, g.paid, g.handed, g.held_money])));
  if (s.deliveries.length) {
    rows.push(pad([]));
    rows.push(pad(["Daty fanaterana", "Tapakila"].concat(s.products.map(p => p.name)).concat(["Vola"]))); head.push(rows.length);
    s.deliveries.forEach(x => rows.push(pad([x.date ? x.date.split("-").reverse().join("/") : "Tsy voafaritra", x.tickets].concat(s.products.map(p => x.q[p.i])).concat([x.due]))));
  }
  sh.getRange(1, 1, rows.length, W).setValues(rows);
  sh.getRange(1, 1).setFontWeight("bold").setFontSize(13);
  head.forEach(r => sh.getRange(r, 1, 1, W).setFontWeight("bold").setBackground("#1b3a8a").setFontColor("#ffffff"));
  sh.getRange(totalRow, 1, 1, 4).setFontWeight("bold");
  sh.getRange(4, 2, rows.length - 3, W - 1).setNumberFormat("#,##0.##");
  sh.setColumnWidth(1, 190); sh.setColumnWidth(2, 200); for (let c = 3; c <= W; c++) sh.setColumnWidth(c, 140);
}

/* ---------- the ticket selling as a task of each member ----------
   One task per member in "Asa" (ID "TAP-ZA-001"), made when the member receives tickets and
   updated after every change: "🎟 Tapakila: 3 mbola tsy lafo (N° 0001, 0004…) · 1 tsy mbola voaloa feno".
   It is removed by itself when the member has no unsold ticket left (all sold or returned). Due date = last delivery date. */
function ticketMemberState_(rows, id) {
  const mine = rows.filter(t => t.member_id === id && t.code !== "back");
  const held = mine.filter(t => t.code === "held").sort((a, b) => a.n < b.n ? -1 : 1);
  return { any: mine.length > 0, held: held.length, nums: held.map(t => t.n), unpaid: mine.filter(t => t.code === "unpaid" || t.code === "part").length };
}
function safeTicketTasks_(ids) { try { ticketTasksSync_(ids); } catch (e) { console.error("ticket tasks", e); } }
function ticketTasksSync_(ids) {
  ids = Array.from(new Set((ids || []).map(String).filter(Boolean)));
  if (!ids.length) return;
  const rows = ticketRows_(), cfg = ticketCfg_();
  const sh = sheet_("tasks");
  const data = sh.getDataRange().getValues(), h = data[0].map(String);
  const col = k => h.indexOf(k);
  const due = cfg.deliveries.length ? dateFrom_(cfg.deliveries[cfg.deliveries.length - 1]) : "";
  const remove = [];
  ids.forEach(id => {
    const st = ticketMemberState_(rows, id), tid = "TAP-" + id;
    let r = -1;
    for (let i = 1; i < data.length; i++) if (String(data[i][col("ID")]) === tid) { r = i; break; }
    if (st.held === 0) { if (r >= 0) remove.push(r + 1); return; }      // nothing left to sell: no task
    const list = st.nums.slice(0, 12).join(", ") + (st.nums.length > 12 ? "..." : "");
    const title = "Tapakila (" + cfg.title + "): " + st.held + " mbola tsy lafo (N° " + list + ")" +
                  (st.unpaid ? " · " + st.unpaid + " tsy mbola voaloa feno" : "");
    const val = {
      "ID": tid, "ID tanjona": "", "Asa": title.slice(0, 250), "Tompon'andraikitra": id, "Fe-potoana": due,
      "Sata": "Hatao", "Daty vita": "", "Fanamarihana": "Ho azy: avy amin'ny tapakila (Hafa > Tapakila)", "Aseho": "Tsia", "Vaomiera": ""
    };
    if (r < 0) {
      const row = h.map(k => (k in val ? val[k] : ""));
      sh.appendRow(row); data.push(row);
    } else {
      const row = h.map((k, j) => (k in val ? val[k] : data[r][j]));
      sh.getRange(r + 1, 1, 1, row.length).setValues([row]); data[r] = row;
    }
  });
  remove.sort((a, b) => b - a).forEach(n => sh.deleteRow(n));   // from the bottom so the row numbers stay right
}
/* new sale: the tasks of the old sale are removed */
function ticketTasksClose_() {
  const sh = sheet_("tasks");
  const data = sh.getDataRange().getValues(), cId = data[0].map(String).indexOf("ID");
  for (let i = data.length - 1; i >= 1; i--) if (/^TAP-/.test(String(data[i][cId]))) sh.deleteRow(i + 1);
}
/* Birao / Fifandraisana: encourage every member who still holds unsold tickets (SMS + app message + notification).
   preview: true → the number of members and an example, nothing sent. */
function ticketsRemind_(m, b) {
  const r = rights_(m);
  if (!(r.tickets || r.broadcast)) return { ok: false, error: "forbidden" };
  const rows = ticketRows_(), cfg = ticketCfg_();
  const members = rows_("members").filter(x => x["ID"] && x["Sata"] !== "Tsy mavitrika");
  const targets = members.map(x => ({ x, st: ticketMemberState_(rows, String(x["ID"]).trim()) })).filter(o => o.st.held > 0);
  const textFor = o => tpl_("SMS: tapakila – fampahatsiahivana", {
    anarana: String(o.x["Anarana feno"] || "").trim(),
    isa: o.st.held, laharana: o.st.nums.slice(0, 10).join(", ") + (o.st.nums.length > 10 ? "..." : ""),
    tsy_voaloa: o.st.unpaid, lohateny: cfg.title });
  if (b.preview) return { ok: true, count: targets.length, phones: targets.filter(o => phoneIntl_(o.x["Finday"])).length,
                          text: targets.length ? textFor(targets[0]) : "", names: targets.map(o => o.x["Anarana feno"] + " (" + o.st.held + ")") };
  let sent = 0, pushed = 0;
  targets.forEach(o => {
    const id = String(o.x["ID"]).trim(), text = textFor(o);
    inbox_([id], "tapakila", text);
    pushed += pushToMembers_([id], text);
    if (phoneIntl_(o.x["Finday"])) { const res = smsSend_([o.x["Finday"]], text); if (res.ok) sent++; }
  });
  logSms_(m, "tickets_remind", cfg.title + " → " + targets.length + " mpikambana", sent);
  return { ok: true, count: targets.length, sent, pushed };
}

/* Menu: start another sale. The current tabs are kept under a new name
   ("Tapakila 2026-12-12", "Tatitra tapakila 2026-12-12") and new empty ones are made.
   Change the Fikirana rows "Tapakila: …" (title, text, products, dates) before printing. */
function ticketsNewSale() {
  const ui = SpreadsheetApp.getUi(), ss = SpreadsheetApp.getActive();
  const old = ss.getSheetByName(S.tickets.name);
  const ok = ui.alert("Fivarotana vaovao", "Ho tehirizina amin'ny anarana vaovao ny takelaka \"Tapakila\" sy \"Tatitra tapakila\" ankehitriny, ary hisy takelaka foana vaovao.\n" +
                      "Aza adino ny manova ny andalana \"Tapakila: …\" ao amin'ny Fikirana (lohateny, hafatra, vokatra, vidiny, daty) alohan'ny hanontana.\n\nTohizana?", ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;
  const stamp = Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd");
  const rename = (sh, base) => { if (!sh) return; let name = base + " " + stamp, k = 2; while (ss.getSheetByName(name)) name = base + " " + stamp + " (" + (k++) + ")"; sh.setName(name); };
  ticketTasksClose_(stamp);
  rename(old, S.tickets.name);
  rename(ss.getSheetByName(TICKET_REPORT_SHEET), TICKET_REPORT_SHEET);
  ticketsSheet_(); safeTicketReport_();
  ui.alert("Vita: afaka manomboka ny fivarotana vaovao. Ny tapakila taloha dia ao amin'ny \"" + S.tickets.name + " " + stamp + "\".");
}

/* ==========================================================================
   Member photos (head shots for the cards)
   Saved as small JPEG files in a Google Drive folder of the choir account,
   readable by anyone who has the link (needed to show them on the website).
   The file ID is written in the "Sary" column of Mpikambana.
   ========================================================================== */
const PHOTO_FOLDER_NAME = "ZA SPaFi Toliara – Sary mpikambana";

function photoFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("PHOTO_FOLDER");
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* deleted: create again */ } }
  const f = DriveApp.createFolder(PHOTO_FOLDER_NAME);
  props.setProperty("PHOTO_FOLDER", f.getId());
  return f;
}

function savePhoto_(memberId, dataUrl) {
  const m = String(dataUrl || "").match(/^data:image\/(jpeg|png|webp);base64,(.+)$/);
  if (!m) return "";
  const bytes = Utilities.base64Decode(m[2]);
  if (bytes.length > 400000) return "";                     // the app sends ~40 KB; refuse huge files
  const blob = Utilities.newBlob(bytes, "image/" + m[1], memberId + ".jpg");
  const file = photoFolder_().createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  const sh = sheet_("members");
  const data = sh.getDataRange().getValues();
  const h = data[0];
  const cId = h.indexOf("ID"), cPhoto = h.indexOf("Sary");
  if (cPhoto < 0) throw new Error("Missing column Sary (run setup)");
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][cId]) === String(memberId)) {
      const old = String(data[i][cPhoto] || "");
      if (old) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) { /* already gone */ } }
      sh.getRange(i + 1, cPhoto + 1).setValue(file.getId());
      return file.getId();
    }
  }
  file.setTrashed(true);
  return "";
}

/* ==========================================================================
   SMS sent by hand from the website
   ========================================================================== */
const DAYS_MG = ["Alahady", "Alatsinainy", "Talata", "Alarobia", "Alakamisy", "Zoma", "Sabotsy"];
function dayText_(iso) {
  const d = dateFrom_(iso);
  return DAYS_MG[d.getDay()] + " " + Utilities.formatDate(d, TZ, "dd/MM/yyyy");
}
function logSms_(m, what, detail, n) {
  sheet_("log").appendRow([new Date(), m ? m["Anarana feno"] : "SMS", what, String(detail).slice(0, 450) + " (" + n + " SMS)", "sms|" + Utilities.getUuid()]);
}
function activePhones_(filter) {
  return rows_("members").filter(x => x["ID"] && x["Sata"] !== "Tsy mavitrika" && x["Finday"] && (!filter || filter(x)));
}

/* 1. Meeting / event announcement to every active member (Birao, Mpandrindra) */
function broadcastText_(b) {
  if (b.kind === "hafa") {                     // free message, typed as it is
    const msg = String(b.message || "").replace(/\s+/g, " ").trim().slice(0, 450);
    return msg ? "ZA SPaFi: " + msg : null;
  }
  const place = String(b.place || "").trim(), time = timeText_(b.time), date = String(b.date || "");
  if (!place || !time || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const title = b.kind === "hamonjy" ? "Hamonjy antsam-panahy" : "Fivoriana";
  let text = "ZA SPaFi: " + title + ". Andro: " + dayText_(date) + ". Ora: " + time + ". Toerana: " + place.slice(0, 80) + ".";
  if (b.kind === "hamonjy") {
    if (String(b.male || "").trim()) text += " Fanamiana lahy: " + String(b.male).trim().slice(0, 80) + ".";
    if (String(b.female || "").trim()) text += " Fanamiana vavy: " + String(b.female).trim().slice(0, 80) + ".";
  }
  return text + " Tongava ara-potoana. Misaotra!";
}
function broadcast_(m, b) {
  if (!rights_(m).broadcast) return { ok: false, error: "forbidden" };
  const text = broadcastText_(b);
  if (!text) return { ok: false, error: "missing_fields" };
  const people = activePhones_();
  if (b.preview) return { ok: true, text, count: people.length, app: pushCount_(activeIds_()) };
  const res = smsSend_(people.map(x => x["Finday"]), text);
  if (res.ok) logSms_(m, "broadcast", text, res.sent);
  const ids = activeIds_();
  inbox_(ids, b.kind === "hamonjy" || b.kind === "hafa" ? b.kind : "fivoriana", text);
  const pushed = pushToMembers_(ids, text);
  if (!res.ok) return { ok: true, sent: 0, pushed, inbox: ids.length, text, sms_error: res.error };
  return res.ok ? { ok: true, sent: res.sent, pushed, text } : { ok: false, error: "sms_failed", detail: res.error };
}

/* 2. Task reminder sent now (Birao, Mpandrindra) */
function notifyTask_(m, b) {
  if (!isOffice_(m)) return { ok: false, error: "forbidden" };
  const t = rows_("tasks").find(x => String(x["ID"]) === String(b.task_id));
  if (!t) return { ok: false, error: "not_found" };
  const who = String(t["Tompon'andraikitra"] || "").trim();
  const targets = /^ZA-\d+$/i.test(who)
    ? activePhones_(x => String(x["ID"]).toUpperCase() === who.toUpperCase())
    : activePhones_(x => String(x["Vaomiera"]).toLowerCase() === (who || String(t["Vaomiera"] || "")).toLowerCase());
  const appIds = taskTargetIds_(who || String(t["Vaomiera"] || ""));
  if (!targets.length && !appIds.length) return { ok: false, error: "no_phone" };
  const due = t["Fe-potoana"] instanceof Date ? Utilities.formatDate(t["Fe-potoana"], TZ, "dd/MM/yyyy") : "–";
  const text = tpl_("SMS: asa – alefa avy hatrany", { asa: String(t["Asa"]).slice(0, 80), daty: due });
  const res = targets.length ? smsSend_(targets.map(x => x["Finday"]), text) : { ok: false, error: "no_phone" };
  if (res.ok) logSms_(m, "task", text, res.sent);
  inbox_(appIds, "asa", text);
  const pushed = pushToMembers_(appIds, text);
  if (!res.ok && (pushed || appIds.length)) return { ok: true, sent: 0, pushed, inbox: appIds.length };
  return res.ok ? { ok: true, sent: res.sent, pushed } : { ok: false, error: "sms_failed", detail: res.error };
}

/* 3. Materials not returned (Birao, Mpandrindra, Vaomiera Fitaovana): one SMS per member, naming the items */
function notifyMaterials_(m, b) {
  if (!rights_(m).materials) return { ok: false, error: "forbidden" };
  const ids = (b.material_ids || []).map(String);
  const mats = rows_("materials");
  const open = rows_("loans").filter(l => !l["Daty naverina"] && (!ids.length || ids.indexOf(String(l["ID fitaovana"])) >= 0));
  const byMember = {};
  open.forEach(l => { (byMember[String(l["ID mpikambana"])] = byMember[String(l["ID mpikambana"])] || []).push(l); });
  const members = activePhones_();
  let sent = 0, missing = 0, pushed = 0;
  Object.keys(byMember).forEach(id => {
    const p = members.find(x => String(x["ID"]) === id);
    const hasApp = pushCount_([id]) > 0;
    const known = activeIds_().indexOf(id) >= 0;
    if (!p && !hasApp && !known) { missing++; return; }
    const names = byMember[id].map(l => {
      const x = mats.find(y => String(y["ID"]) === String(l["ID fitaovana"])) || {};
      const type = String(x["Karazany"] || ""), desc = String(x["Famaritana"] || "");
      const label = desc.toLowerCase().indexOf(type.toLowerCase()) === 0 ? desc : [type, desc].filter(Boolean).join(" ");
      return [label, x["Habe"]].filter(Boolean).join(" ") || String(l["ID fitaovana"]);
    });
    const text = tpl_("SMS: fitaovana tsy naverina", { fitaovana: names.join(", ").slice(0, 200),
                                                       anarana: p ? p["Anarana feno"] : ((rows_("members").find(x => String(x["ID"]) === id) || {})["Anarana feno"] || "") });
    if (known) inbox_([id], "fitaovana", text);
    if (hasApp) pushed += pushToMembers_([id], text);
    if (!p) return;
    const res = smsSend_([p["Finday"]], text);
    if (res.ok) { sent++; logSms_(m, "materials", text, 1); } else if (!hasApp) missing++;
  });
  return { ok: true, sent, missing, pushed };
}

/* ==========================================================================
   Fianarana Solfa: songs shared by the Vaomiera Hira sy mozika (tab "Hira solfa")
   The song (JSON written by «Fanoratana solfa») is split over the "Solfa 1..4"
   columns because a Sheet cell holds at most 50 000 characters.
   Every member can read them; only the "solfa" right can save or remove them.
   ========================================================================== */
const SONG_CHUNK = 45000, SONG_PARTS = 4;

function songRow_(r) {
  return { id: String(r["ID"]), title: String(r["Lohateny"] || ""), author: String(r["Mpamorona"] || ""),
    key: String(r["Dô dia"] || ""), ts: String(r["Gadona"] || ""), measures: Number(r["Mesure"]) || 0,
    updated: r["Nohavaozina"] instanceof Date ? r["Nohavaozina"].getTime() : Number(r["Nohavaozina"]) || 0 };
}
function songsList_(m) {
  let rows = [];
  try { rows = rows_("songs"); } catch (e) { return { ok: true, songs: [] }; }
  const songs = rows.filter(r => r["ID"] && r["Lohateny"]).map(songRow_)
    .sort((a, b) => a.title.localeCompare(b.title));
  return { ok: true, songs };
}
function songGet_(m, b) {
  const r = rows_("songs").find(x => String(x["ID"]) === String(b.id || ""));
  if (!r) return { ok: false, error: "not_found" };
  let txt = "";
  for (let i = 1; i <= SONG_PARTS; i++) txt += String(r["Solfa " + i] || "");
  try { return { ok: true, song: JSON.parse(txt), updated: songRow_(r).updated }; }
  catch (e) { return { ok: false, error: "bad_song" }; }
}
function songSave_(m, b) {
  if (!rights_(m).solfa) return { ok: false, error: "forbidden" };
  const song = b.song;
  if (!song || !Array.isArray(song.measures) || !String(song.title || "").trim()) return { ok: false, error: "missing_fields" };
  const txt = JSON.stringify(song);
  if (txt.length > SONG_CHUNK * SONG_PARTS) return { ok: false, error: "too_big" };
  const parts = [];
  for (let i = 0; i < SONG_PARTS; i++) parts.push(txt.slice(i * SONG_CHUNK, (i + 1) * SONG_CHUNK));
  const now = new Date();
  const sh = sheet_("songs");
  const data = sh.getDataRange().getValues();
  let id = String(b.id || "").trim(), at = -1;
  if (id) at = data.findIndex((r, i) => i > 0 && String(r[0]) === id);
  if (at < 0) { id = "HS-" + Utilities.getUuid().replace(/-/g, "").slice(0, 8).toUpperCase(); }
  const row = [id, String(song.title).trim().slice(0, 200), String(song.author || "").slice(0, 120), String(song.key || ""),
    String(song.ts || ""), song.measures.length, now, String(m["ID"])].concat(parts);
  // text format so Sheets never turns the solfa into numbers or dates
  if (at > 0) sh.getRange(at + 1, 1, 1, row.length).setNumberFormat("@").setValues([row]);
  else sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setNumberFormat("@").setValues([row]);
  sh.getRange(at > 0 ? at + 1 : sh.getLastRow(), 7).setNumberFormat("yyyy-mm-dd hh:mm").setValue(now);
  return { ok: true, id, updated: now.getTime() };
}
function songDelete_(m, b) {
  if (!rights_(m).solfa) return { ok: false, error: "forbidden" };
  const sh = sheet_("songs");
  const data = sh.getDataRange().getValues();
  for (let i = data.length - 1; i >= 1; i--) if (String(data[i][0]) === String(b.id || "")) { sh.deleteRow(i + 1); return { ok: true }; }
  return { ok: false, error: "not_found" };
}

/* ==========================================================================
   Members' messages (tab "Hafatra")
   Every SMS / app notification is also kept here, one row per member, so it
   can be read (and deleted) on the members' page, even without phone or app.
   ========================================================================== */
const INBOX_MAX = 60;           // messages sent to the page (newest first)

function inbox_(ids, kind, text) {
  ids = Array.from(new Set((ids || []).map(String).filter(Boolean)));
  if (!ids.length || !text) return;
  let sh;
  try { sh = sheet_("messages"); } catch (e) { return; }      // tab not created yet (run setup)
  const now = new Date(), msg = String(text).replace(/^ZA SPaFi:\s*/, "").slice(0, 900);
  const rows = ids.map(id => ["H" + Utilities.getUuid().replace(/-/g, "").slice(0, 12).toUpperCase(), id, now, kind || "hafa", msg, "", ""]);
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
}

function inboxFor_(memberId) {
  let rows = [];
  try { rows = rows_("messages"); } catch (e) { return { messages: [], unread: 0 }; }
  const mine = rows.filter(r => String(r["ID mpikambana"]) === String(memberId) && r["Voafafa"] !== "Eny");
  const unread = mine.filter(r => r["Voavaky"] !== "Eny").length;
  const messages = mine.sort((a, b) => (a["Daty"] < b["Daty"] ? 1 : -1)).slice(0, INBOX_MAX).map(r => ({
    id: String(r["ID"]), kind: String(r["Karazany"] || "hafa"), text: String(r["Hafatra"] || ""),
    date: r["Daty"] instanceof Date ? Utilities.formatDate(r["Daty"], TZ, "yyyy-MM-dd'T'HH:mm") : String(r["Daty"] || ""),
    read: r["Voavaky"] === "Eny"
  }));
  return { messages, unread };
}

/* Sets "Eny" in one column (Voavaky / Voafafa) for this member's messages */
function inboxMark_(m, col, pick) {
  const sh = sheet_("messages");
  const data = sh.getDataRange().getValues();
  const h = data[0], cId = h.indexOf("ID"), cWho = h.indexOf("ID mpikambana"), c = h.indexOf(col), cRead = h.indexOf("Voavaky");
  let n = 0;
  const out = data.slice(1).map(r => {
    const mineRow = String(r[cWho]) === String(m["ID"]);
    if (mineRow && r[c] !== "Eny" && pick(String(r[cId]), r[cRead] === "Eny")) { n++; return ["Eny"]; }
    return [r[c]];
  });
  if (n) sh.getRange(2, c + 1, out.length, 1).setValues(out);
  return n;
}
function msgRead_(m, b) {
  const ids = new Set((b.ids || []).map(String));
  const n = inboxMark_(m, "Voavaky", id => b.all === true || ids.has(id));
  return Object.assign({ ok: true, changed: n }, inboxFor_(m["ID"]));
}
function msgDelete_(m, b) {
  const ids = new Set((b.ids || []).map(String));
  const n = inboxMark_(m, "Voafafa", (id, read) => ids.has(id) || (b.read_all === true && read));
  return Object.assign({ ok: true, changed: n }, inboxFor_(m["ID"]));
}

/* ==========================================================================
   Notifications in the Android app (Firebase Cloud Messaging)
   Every SMS sent from the website (meeting, task, materials) and the daily
   task reminders are also sent as an app notification to members who
   installed the app and logged in once (tab "Finday app").
   Set up once: menu ZA SPaFi > App: ampidiro ny lakile Firebase
   (paste the service-account JSON downloaded from Firebase).
   ========================================================================== */
const PUSH_TITLE = "ZA SPaFi Toliara";

function pushSetCredentials() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt("Firebase", "Apetaho eto ny votoatin'ny rakitra JSON (service account) azo tao amin'ny Firebase:", ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  let sa;
  try { sa = JSON.parse(r.getResponseText().trim()); } catch (e) { ui.alert("Tsy JSON mety. Adikao avokoa ny votoatin'ilay rakitra."); return; }
  if (!sa.client_email || !sa.private_key || !sa.project_id) { ui.alert("Tsy hita ao ny client_email / private_key / project_id."); return; }
  PropertiesService.getScriptProperties().setProperty("FCM_SA", JSON.stringify({
    project_id: sa.project_id, client_email: sa.client_email, private_key: sa.private_key }));
  CacheService.getScriptCache().remove("fcm_access");
  ui.alert("Voatahiry ny lakile Firebase (" + sa.project_id + ").");
}

function pushTest() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt("Notification fanandramana", "ID mpikambana (oh: ZA-001):", ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const id = r.getResponseText().trim().toUpperCase();
  if (!pushCount_([id])) { ui.alert("Tsy mbola nisoratra tao amin'ny app (tsy hita ao amin'ny \"" + S.devices.name + "\") i " + id + "."); return; }
  const n = pushToMembers_([id], "Notification fanandramana. Mandeha tsara ny app!");
  ui.alert(n ? "Lasa ny notification (" + n + ")." : "Tsy lasa. Jereo ny lakile Firebase sy ny Executions.");
}

function pushRegister_(m, b) {
  const tok = String(b.fcm || "").trim();
  if (!tok || tok.length > 4096) return { ok: false, error: "bad_value" };
  const sh = sheet_("devices");
  const data = sh.getDataRange().getValues();
  const row = [String(m["ID"]), tok, new Date(), String(b.device || "").slice(0, 80)];
  for (let i = data.length - 1; i >= 1; i--) {
    if (String(data[i][1]) === tok) { sh.getRange(i + 1, 1, 1, 4).setValues([row]); return { ok: true }; }
  }
  sh.appendRow(row);
  return { ok: true };
}
function pushUnregister_(m, b) {
  pushRemoveTokens_([String(b.fcm || "")]);
  return { ok: true };
}
function pushRemoveTokens_(tokens) {
  const set = new Set(tokens.filter(Boolean));
  if (!set.size) return;
  const sh = sheet_("devices");
  const data = sh.getDataRange().getValues();
  for (let i = data.length - 1; i >= 1; i--) if (set.has(String(data[i][1]))) sh.deleteRow(i + 1);
}

function activeIds_() {
  return rows_("members").filter(x => x["ID"] && x["Sata"] !== "Tsy mavitrika").map(x => String(x["ID"]));
}
/* a task's person (ZA-001) or commission (Hira sy mozika) -> member IDs */
function taskTargetIds_(who) {
  who = String(who || "").trim();
  if (!who) return [];
  const all = rows_("members").filter(x => x["ID"] && x["Sata"] !== "Tsy mavitrika");
  return (/^ZA-\d+$/i.test(who)
    ? all.filter(x => String(x["ID"]).toUpperCase() === who.toUpperCase())
    : all.filter(x => String(x["Vaomiera"]).toLowerCase() === who.toLowerCase())).map(x => String(x["ID"]));
}
function pushTokens_(ids) {
  const want = new Set(ids.map(x => String(x).toUpperCase()));
  let rows = [];
  try { rows = rows_("devices"); } catch (e) { return []; }     // tab not created yet
  return rows.filter(r => r["Token"] && want.has(String(r["ID mpikambana"]).toUpperCase())).map(r => String(r["Token"]));
}
function pushCount_(ids) { return pushTokens_(ids).length; }

/* OAuth token for FCM, made from the service account (cached 50 min) */
function fcmAccess_() {
  const raw = PropertiesService.getScriptProperties().getProperty("FCM_SA");
  if (!raw) return null;
  const sa = JSON.parse(raw);
  const cache = CacheService.getScriptCache();
  const cached = cache.get("fcm_access");
  if (cached) return { token: cached, project: sa.project_id };
  const now = Math.floor(Date.now() / 1000);
  const enc = o => Utilities.base64EncodeWebSafe(JSON.stringify(o)).replace(/=+$/, "");
  const head = enc({ alg: "RS256", typ: "JWT" });
  const claim = enc({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 });
  const sig = Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(head + "." + claim, sa.private_key)).replace(/=+$/, "");
  const res = UrlFetchApp.fetch("https://oauth2.googleapis.com/token", {
    method: "post", muteHttpExceptions: true,
    payload: { grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: head + "." + claim + "." + sig }
  });
  if (res.getResponseCode() !== 200) { console.error("FCM auth: " + res.getContentText().slice(0, 300)); return null; }
  const token = JSON.parse(res.getContentText()).access_token;
  cache.put("fcm_access", token, 3000);
  return { token, project: sa.project_id };
}

/* Sends one notification to every phone of these members. Returns how many phones got it. */
function pushToMembers_(ids, text, url) {
  try {
    const tokens = Array.from(new Set(pushTokens_(ids || [])));
    if (!tokens.length) return 0;
    const auth = fcmAccess_();
    if (!auth) return 0;
    const body = String(text || "").replace(/^ZA SPaFi:\s*/, "").slice(0, 900);
    const link = url || (membersUrl_() ? membersUrl_() + "?tab=inbox" : "");
    const reqs = tokens.map(tok => ({
      url: "https://fcm.googleapis.com/v1/projects/" + auth.project + "/messages:send",
      method: "post", contentType: "application/json", muteHttpExceptions: true,
      headers: { Authorization: "Bearer " + auth.token },
      payload: JSON.stringify({ message: {
        token: tok,
        notification: { title: PUSH_TITLE, body: body },
        data: { url: link, title: PUSH_TITLE, body: body },
        android: { priority: "high", notification: { channel_id: "zaspafi", color: "#1b3a8a", sound: "default" } }
      } })
    }));
    let ok = 0; const dead = [];
    UrlFetchApp.fetchAll(reqs).forEach((res, i) => {
      const code = res.getResponseCode();
      if (code === 200) { ok++; return; }
      const txt = res.getContentText();
      if (code === 404 || /UNREGISTERED|registration-token-not-registered|not a valid FCM registration token/i.test(txt)) dead.push(tokens[i]);
      else console.error("FCM " + code + ": " + txt.slice(0, 300));
    });
    if (dead.length) pushRemoveTokens_(dead);
    return ok;
  } catch (e) {
    console.error("push: " + e);
    return 0;
  }
}

/* ==========================================================================
   Invitation form (fanasana.html) – public
   The letter is saved in a PRIVATE Drive folder of the choir account.
   ========================================================================== */
const INVITE_FOLDER_NAME = "ZA SPaFi Toliara – Fanasana";

function inviteFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("INVITE_FOLDER");
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* deleted: create again */ } }
  const f = DriveApp.createFolder(INVITE_FOLDER_NAME);
  props.setProperty("INVITE_FOLDER", f.getId());
  return f;
}

function addInvitation_(b) {
  if (b.website) return { ok: true };                                   // spam trap
  const name = String(b.name || "").trim(), group = String(b.group || "").trim();
  const phone = String(b.phone || "").trim(), email = String(b.email || "").trim(), subject = String(b.subject || "").trim();
  const eventDate = String(b.event_date || "");
  if (!name || !group || !phone || !subject || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return { ok: false, error: "missing_fields" };
  if (!phoneIntl_(phone)) return { ok: false, error: "bad_phone" };
  const sunday = dateFrom_(eventDate).getDay() === 0;
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "bad_email" };
  const fm = String(b.file || "").match(/^data:(application\/pdf|image\/jpeg|image\/png);base64,(.+)$/);
  if (!fm) return { ok: false, error: "missing_file" };

  // at most one invitation per phone number every 2 minutes
  const cache = CacheService.getScriptCache(), ck = "inv_" + phoneIntl_(phone);
  if (cache.get(ck)) return { ok: false, error: "too_fast" };
  cache.put(ck, "1", 120);

  const bytes = Utilities.base64Decode(fm[2]);
  if (bytes.length > 8 * 1024 * 1024) return { ok: false, error: "file_too_big" };
  const ext = fm[1] === "application/pdf" ? "pdf" : fm[1] === "image/png" ? "png" : "jpg";
  const stamp = Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd_HHmm");
  const file = inviteFolder_().createFile(Utilities.newBlob(bytes, fm[1], stamp + "_" + group.replace(/[^\w\- ]+/g, "").slice(0, 40) + "." + ext));

  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    sheet_("invitations").appendRow([new Date(), safe_(name, 120), safe_(group, 160), "'" + phone.slice(0, 30), safe_(email, 120),
      safe_(subject, 500), file.getUrl(), "Vaovao", sunday ? "" : "Tsy Alahady: mila fanapahan-kevitry ny mpikambana", dateFrom_(eventDate)]);
  } finally { lock.releaseLock(); }

  // notify the Birao and the Fifandraisana contact by SMS, and the association by email
  const set = settings_();
  const when = dayText_(eventDate) + (sunday ? "" : " (TSY Alahady)");
  const short = group.slice(0, 40) + " (" + name.slice(0, 30) + ", " + phone + ") ny " + when + ": " + subject.slice(0, 50);
  try {
    const targets = activePhones_(x => x["Birao"] === "Eny" || (set.inviteContact && String(x["ID"]).toUpperCase() === set.inviteContact.toUpperCase()));
    if (targets.length) smsSend_(targets.map(x => x["Finday"]), "ZA SPaFi: Fanasana vaovao avy amin'i " + short + ". Jereo ny takelaka Fanasana.");
  } catch (e) { console.error("invite sms", e); }
  try {
    const to = set.assocEmail || Session.getEffectiveUser().getEmail();
    if (to) MailApp.sendEmail(to, "Fanasana vaovao: " + group,
      "Nisy fanasana vaovao voaray tamin'ny tranonkala.\n\nAnarana: " + name + "\nFikambanana / vondrona: " + group +
      "\nFinday: " + phone + (email ? "\nMailaka: " + email : "") + "\nDaty: " + when +
      (sunday ? "" : "\nTsy Alahady ity daty ity: mila fanapahan-kevitry ny mpikambana alohan'ny hanekena.") + "\n\nLohahevitra:\n" + subject + "\n\nTaratasy: " + file.getUrl(),
      { name: "ZA SPaFi Toliara – tranonkala" });
  } catch (e) { console.error("invite mail", e); }
  return { ok: true };
}

/* ==========================================================================
   Register a new member from the phone app (Birao, Mpandrindra)
   Returns the new ID and PIN so they can be given to the member.
   ========================================================================== */
function addMember_(m, b) {
  if (!rights_(m).members_add) return { ok: false, error: "forbidden" };
  const name = String(b.name || "").trim(), phone = String(b.phone || "").trim();
  const commission = V.commissions.indexOf(b.commission) >= 0 ? b.commission : "";
  const cat = V.feeCategory.indexOf(b.category) >= 0 ? b.category : "";
  if (!name || !commission || !cat) return { ok: false, error: "missing_fields" };   // phone is optional
  const gender = V.genders.indexOf(b.gender) >= 0 ? b.gender : "", voice = V.voices.indexOf(b.voice) >= 0 ? b.voice : "";
  const joinedT = /^\d{4}(-\d{2}(-\d{2})?)?$/.test(String(b.joined || "")) ? String(b.joined) : "";
  if (phone && !phoneIntl_(phone)) return { ok: false, error: "bad_phone" };
  let id, pin, rowNo = 0;
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const members = rows_("members");
    if (phone) {
      const digits = phone.replace(/\D/g, "").slice(-9);
      const same = members.find(x => String(x["Finday"]).replace(/\D/g, "").slice(-9) === digits);
      if (same) return { ok: false, error: "exists", id: String(same["ID"]), name: same["Anarana feno"] };
    }
    let max = 0;
    members.forEach(x => { const mm = String(x["ID"]).match(/ZA-(\d+)/); if (mm) max = Math.max(max, Number(mm[1])); });
    id = "ZA-" + ("00" + (max + 1)).slice(-3);
    pin = String(Math.floor(1000 + Math.random() * 9000));
    const sh = sheet_("members");
    const h = sh.getDataRange().getValues()[0];
    const row = h.map(k => ({
      "ID": id, "Anarana feno": safe_(name, 120), "Daty nahaterahana": b.birth ? dateFrom_(b.birth) : "",
      "Finday": phone ? "'" + phone.slice(0, 30) : "", "Vaomiera": commission, "Birao": "Tsia", "Andraikitra Birao": "",
      "Daty niditra": joinedT ? joinedCell_(joinedT) : new Date(), "Sata": "Mavitrika", "Zo": "Mpikambana",
      "PIN": "'" + pin, "Sary": "", "Sokajy": cat,
      "Lahy/Vavy": gender, "Feo": voice, "Fonenana": safe_(String(b.home || "").trim(), 120),
      "Fileovana niaviana": safe_(String(b.origin || "").trim(), 120)
    })[k] ?? "");
    sh.appendRow(row);
    rowNo = sh.getLastRow();
    sheet_("log").appendRow([new Date(), m["Anarana feno"], "new_member", id + " " + name, "mem|" + id]);
  } finally { lock.releaseLock(); }

  /* Welcome SMS with the link, ID and PIN (only when a phone number was given) */
  let sms = "none";
  const url = membersUrl_(b.site);
  const text = tpl_("SMS: tongasoa (mpikambana vaovao avy amin'ny app)", { anarana: String(name).slice(0, 60), rohy: url || "", id: id, pin: pin });
  if (phone) {
    const res = smsSend_([phone], text);
    sms = res.ok ? "sent" : "failed";
    sheet_("log").appendRow([new Date(), m["Anarana feno"], "sms_welcome", id + (res.ok ? " ok" : " " + res.error), "smsw|" + id]);
    if (res.ok) markAccountSms_(rowNo);
  }
  return { ok: true, id, pin, name, sms, text };
}

/* Official letters (taratasy.html): who may write them and the name of the Filoha for the signature.
   The PDF itself is made in the browser; nothing is stored. */
function letterInfo_(m) {
  if (!rights_(m).letters) return { ok: false, error: "forbidden" };
  const f = rows_("members").find(x => x["Andraikitra Birao"] === "Filoha" && x["Sata"] !== "Tsy mavitrika");
  return { ok: true, filoha: f ? String(f["Anarana feno"]) : "", me: m["Anarana feno"] };
}

/* Link to the members' page: the Fikirana row "Rohy tranonkala" if filled, otherwise the address
   the phone app was opened from (sent by the app). */
function membersUrl_(site) {
  let base = String(settings_().siteUrl || site || "").trim();
  if (!/^https:\/\/[^\s]+$/.test(base)) return "";
  base = base.replace(/[?#].*$/, "").replace(/[^/]*\.html$/, "");
  if (!/\/$/.test(base)) base += "/";
  return base + "mpikambana.html";
}

/* ==========================================================================
   Wallets (Kitapo)
   Every confirmed movement is replayed from the start, in date order:
   - income without wallet (fees, donations "Rehetra", entries "zaraina"):
     divided equally between the active wallets that are not full; a full
     wallet's share goes to the others; whole Ariary only, the rest goes to
     the "Ambiny" wallet (Fitsinjo);
   - income for chosen wallets: divided equally between them, rest to Fitsinjo;
   - expense from a wallet: taken from that wallet;
   - expense without wallet: taken from the wallets in proportion to what each
     holds (none goes below zero), the rounding rest from the largest ones,
     then from Fitsinjo.
   A wallet added later ("Daty namoronana") shares only the income received
   from that date: adding a wallet never moves money already shared.
   ========================================================================== */
/* Rows of an optional tab: [] when the tab does not exist yet (setup not run) */
function rowsIf_(key) { return SpreadsheetApp.getActive().getSheetByName(S[key].name) ? rows_(key) : []; }

function wallets_() {
  return rowsIf_("wallets").filter(w => w["ID"] && w["Anarana"]).map(w => ({
    id: String(w["ID"]).trim(), name: String(w["Anarana"]).trim(),
    goal: w["Tanjona"] === "" || w["Tanjona"] === null ? null : (num_(w["Tanjona"]) > 0 ? num_(w["Tanjona"]) : null),
    public: w["Aseho"] !== "Tsia", rest: w["Ambiny"] === "Eny", active: w["Sata"] !== "Tsy mavitrika",
    since: iso_(w["Daty namoronana"]) || ""          // shares only the income received from this date
  }));
}
function resolveWallet_(ws, ref) {
  const k = String(ref || "").trim().toLowerCase();
  if (!k) return null;
  return ws.find(w => w.id.toLowerCase() === k) || ws.find(w => w.name.toLowerCase() === k) || null;
}
function restWallet_(ws) {
  return ws.find(w => w.rest) || ws.find(w => w.name.toLowerCase() === "fitsinjo") || ws.find(w => w.goal === null) || ws[0];
}

/* All confirmed movements in date order */
function movements_() {
  const set = settings_();
  const members = rows_("members");
  const nameOf = id => { const x = members.find(y => String(y["ID"]) === String(id)); return x ? x["Anarana feno"] : String(id); };
  const out = [];
  if (set.opening) out.push({ date: "", kind: "in", amount: set.opening, reason: "Vola tany am-boalohany", ref: "" });
  rows_("transactions").filter(t => t["Vola"] !== "" && t["Karazany"] && t["Sata"] !== "Miandry" && t["Sata"] !== "Nolavina")
    .forEach(t => out.push({ date: iso_(t["Daty"]), kind: t["Karazany"] === "Miditra" ? "in" : "out", amount: num_(t["Vola"]),
                             reason: String(t["Antony"] || ""), ref: String(t["Kitapo"] || "") }));
  rows_("donations").filter(d => d["Sata"] === "Voamarina")
    .forEach(d => out.push({ date: iso_(d["Daty nandefasana"]) || iso_(d["Voaray tamin'ny"]), kind: "in", amount: num_(d["Vola"]),
                             reason: "Fanomezana – " + (d["Anarana"] || ""), ref: String(d["Kitapo"] || "") }));
  confirmedFees_().filter(f => f["Vola"] !== "")
    .forEach(f => out.push({ date: iso_(f["Daty naloa"]), kind: "in", amount: num_(f["Vola"]),
                             reason: "Latsakemboka – " + nameOf(f["ID mpikambana"]) + " (" + monthKey_(f["Volana"]) + ")", ref: "" }));
  out.forEach((m, i) => { m.i = i; });
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.i - b.i));
}

function walletState_() {
  const ws = wallets_();
  const bal = {}; ws.forEach(w => { bal[w.id] = 0; });
  const ledger = [];
  if (!ws.length) return { wallets: [], ledger };
  const rest = restWallet_(ws);
  const active = ws.filter(w => w.active);
  const room = (w, parts) => w.goal === null ? Infinity : w.goal - bal[w.id] - (parts[w.id] || 0);

  movements_().forEach(mv => {
    const parts = {};
    const add = (id, v) => { parts[id] = (parts[id] || 0) + v; };
    const A = Math.round(mv.amount);
    const refs = mv.ref && mv.ref !== "Rehetra" ? mv.ref.split(",").map(x => resolveWallet_(ws, x)).filter(Boolean) : [];
    if (mv.kind === "in") {
      if (refs.length) {
        const per = Math.floor(A / refs.length);
        refs.forEach(w => add(w.id, per));
        add(rest.id, A - per * refs.length);
      } else {
        let left = A;
        for (let guard = 0; guard < 50 && left > 0; guard++) {
          const open = active.filter(w => room(w, parts) > 0 && (!w.since || w.since <= mv.date || w.rest));
          if (!open.length) break;
          const per = Math.floor(left / open.length);
          if (per <= 0) break;
          open.forEach(w => { const g = Math.min(per, room(w, parts)); add(w.id, g); left -= g; });
        }
        if (left) add(rest.id, left);
      }
    } else {
      if (refs.length) add(refs[0].id, -A);
      else {
        const pos = active.filter(w => bal[w.id] > 0);
        const total = pos.reduce((s, w) => s + bal[w.id], 0);
        let left = A;
        if (total > 0) {
          pos.forEach(w => { const g = Math.min(bal[w.id], Math.floor(A * bal[w.id] / total)); add(w.id, -g); left -= g; });
          pos.slice().sort((a, b) => (bal[b.id] + (parts[b.id] || 0)) - (bal[a.id] + (parts[a.id] || 0))).forEach(w => {
            const can = Math.min(left, bal[w.id] + (parts[w.id] || 0)); if (can > 0) { add(w.id, -can); left -= can; }
          });
        }
        if (left > 0) add(rest.id, -left);
      }
    }
    Object.keys(parts).forEach(id => { bal[id] += parts[id]; });
    ledger.push({ mv, parts, shared: !refs.length });
  });
  return { wallets: ws.map(w => Object.assign({}, w, { balance: bal[w.id] })), ledger };
}

/* Add or edit a wallet from the members' page (Birao, Mpitahiry vola) */
function walletSave_(m, b) {
  if (!rights_(m).wallets) return { ok: false, error: "forbidden" };
  const name = String(b.name || "").trim().slice(0, 60);
  if (!name) return { ok: false, error: "missing_fields" };
  const goal = b.goal === "" || b.goal === null || b.goal === undefined ? "" : Math.round(num_(b.goal));
  if (goal !== "" && !(goal > 0)) return { ok: false, error: "missing_fields" };
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const ws = wallets_();
    if (ws.some(w => w.name.toLowerCase() === name.toLowerCase() && w.id !== String(b.id || ""))) return { ok: false, error: "wallet_exists" };
    const sh = sheet_("wallets");
    const data = sh.getDataRange().getValues(); const h = data[0];
    const col = k => h.indexOf(k);
    if (b.id) {
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][col("ID")]) !== String(b.id)) continue;
        const isRest = data[i][col("Ambiny")] === "Eny";
        sh.getRange(i + 1, col("Anarana") + 1).setValue(safe_(name, 60));
        sh.getRange(i + 1, col("Tanjona") + 1).setValue(isRest ? "" : goal);   // the Fitsinjo wallet never has a goal
        sh.getRange(i + 1, col("Aseho") + 1).setValue(b.public ? "Eny" : "Tsia");
        sh.getRange(i + 1, col("Sata") + 1).setValue(isRest || b.active !== false ? "Mavitrika" : "Tsy mavitrika");
        sheet_("log").appendRow([new Date(), m["Anarana feno"], "wallet_edit", b.id + " " + name, "wal|" + Utilities.getUuid()]);
        return Object.assign({ ok: true, id: String(b.id) }, safeRebuild_());
      }
      return { ok: false, error: "not_found" };
    }
    const id = nextId_("wallets", "KT");
    const row = h.map(k => ({ "ID": id, "Anarana": safe_(name, 60), "Tanjona": goal, "Aseho": b.public ? "Eny" : "Tsia",
                             "Ambiny": "Tsia", "Sata": "Mavitrika", "Daty namoronana": dateFrom_(iso_(new Date())) })[k] ?? "");
    sh.appendRow(row);
    sheet_("log").appendRow([new Date(), m["Anarana feno"], "wallet_add", id + " " + name, "wal|" + Utilities.getUuid()]);
    return Object.assign({ ok: true, id }, safeRebuild_());
  } finally { lock.releaseLock(); }
}
function safeRebuild_() { try { rebuildReports_(); return {}; } catch (e) { console.error("reports", e); return { report_error: String(e) }; } }

/* Sundays (or other dates) that are no longer free: accepted invitations + dates blocked in "Kalandrie" */
function calendarBusy_() {
  const from = new Date().getFullYear() + "-01-01";
  const set = {};
  rows_("invitations").filter(r => (r["Sata"] === "Eken'ny Birao" || r["Sata"] === "Vita") && r["Daty hanatanterahana"])
    .forEach(r => { set[iso_(r["Daty hanatanterahana"])] = true; });
  rowsIf_("calendar").filter(r => r["Daty"]).forEach(r => { set[iso_(r["Daty"])] = true; });
  return Object.keys(set).filter(d => d && d >= from).sort();
}

/* ==========================================================================
   Reports in the Sheet: "Tatitra ara-bola" and one tab per wallet.
   These tabs are rewritten each time: do not type in them.
   ========================================================================== */
function rebuildReports() { rebuildReports_(); SpreadsheetApp.getActive().toast("Voavao ny tatitra ara-bola sy ny kitapo.", "ZA SPaFi", 5); }
function rebuildReports_() {
  const ss = SpreadsheetApp.getActive();
  const st = walletState_();
  const nameOf = {}; st.wallets.forEach(w => { nameOf[w.id] = w.name; });
  const asDate = d => d ? dateFrom_(d) : "";

  const writeTab = (name, headers, rows, color) => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    sh.clear();
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold").setBackground(color).setFontColor("#ffffff");
    sh.setFrozenRows(1);
    if (rows.length) sh.getRange(2, 1, rows.length, headers.length).setValues(rows);
    return sh;
  };
  const fmt = (sh, n, cols, firstDate) => {
    if (!n) return;
    if (firstDate) sh.getRange(2, 1, n, 1).setNumberFormat("yyyy-mm-dd");
    cols.forEach(c => sh.getRange(2, c, n, 1).setNumberFormat("#,##0"));
  };

  // 1. general report
  let run = 0;
  const rows = st.ledger.map(e => {
    const v = Math.round(e.mv.amount); run += e.mv.kind === "in" ? v : -v;
    const where = e.shared ? "Zaraina" : Object.keys(e.parts).filter(id => e.parts[id]).map(id => nameOf[id]).join(", ");
    return [asDate(e.mv.date), e.mv.kind === "in" ? "Miditra" : "Mivoaka", e.mv.reason, where,
            e.mv.kind === "in" ? v : "", e.mv.kind === "out" ? v : "", run];
  });
  const totIn = st.ledger.filter(e => e.mv.kind === "in").reduce((s, e) => s + Math.round(e.mv.amount), 0);
  const totOut = st.ledger.filter(e => e.mv.kind === "out").reduce((s, e) => s + Math.round(e.mv.amount), 0);
  rows.push(["", "", "FITAMBARANY", "", totIn, totOut, totIn - totOut]);
  const rep = writeTab(REPORT_SHEET, ["Daty", "Karazany", "Antony", "Kitapo", "Vola niditra", "Vola nivoaka", "Ambiny"], rows, "#1b3a8a");
  fmt(rep, rows.length, [5, 6, 7], true);
  rep.getRange(rows.length + 1, 1, 1, 7).setFontWeight("bold").setBackground("#f3eee1");
  [110, 90, 320, 200, 120, 120, 130].forEach((w, i) => rep.setColumnWidth(i + 1, w));

  // 2. one tab per wallet
  const keep = {};
  st.wallets.forEach(w => {
    const tab = WALLET_SHEET_PREFIX + w.name.replace(/[\[\]\*\?\/\\:]/g, " ").slice(0, 80);
    keep[tab] = true;
    let r = 0;
    const lines = st.ledger.filter(e => e.parts[w.id]).map(e => {
      const v = e.parts[w.id]; r += v;
      return [asDate(e.mv.date), e.mv.reason + (e.shared ? " (zaraina)" : ""), v > 0 ? v : "", v < 0 ? -v : "", r];
    });
    lines.push(["", "AMBINY" + (w.goal ? " (tanjona: " + w.goal + " Ar, " + Math.floor(Math.max(0, w.balance) * 100 / w.goal) + "%)" : ""), "", "", w.balance]);
    const sh = writeTab(tab, ["Daty", "Antony", "Vola niditra", "Vola nivoaka", "Ambiny"], lines, "#7a4b2a");
    fmt(sh, lines.length, [3, 4, 5], true);
    sh.getRange(lines.length + 1, 1, 1, 5).setFontWeight("bold").setBackground("#f3eee1");
    [110, 360, 120, 120, 130].forEach((wd, i) => sh.setColumnWidth(i + 1, wd));
  });
  ss.getSheets().forEach(sh => { const n = sh.getName(); if (n.indexOf(WALLET_SHEET_PREFIX) === 0 && !keep[n]) ss.deleteSheet(sh); });

  // 3. current amount and % in the "Kitapo" tab
  if (!ss.getSheetByName(S.wallets.name)) return;
  const wsh = sheet_("wallets");
  const data = wsh.getDataRange().getValues(); const h = data[0];
  const cId = h.indexOf("ID"), cBal = h.indexOf("Vola ankehitriny"), cPct = h.indexOf("Isan-jato");
  for (let i = 1; i < data.length; i++) {
    const w = st.wallets.find(x => x.id === String(data[i][cId]).trim());
    if (!w) continue;
    wsh.getRange(i + 1, cBal + 1).setValue(w.balance);
    wsh.getRange(i + 1, cPct + 1).setValue(w.goal ? Math.floor(Math.max(0, w.balance) * 100 / w.goal) + "%" : "–");
  }
}


/* Menu: shows what the login sees for one ID or phone number (to find why "Tsy hita" / "Diso ny PIN") */
function checkLogin() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt("Hamarino ny fidirana", "ID na laharana finday (oh: ZA-001):", ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const ident = r.getResponseText();
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(S.members.name);
  const lines = ["Takelaka: " + ss.getName()];
  if (!sh) { ui.alert(lines.concat(["Tsy hita ny tab \"" + S.members.name + "\""]).join("\n")); return; }
  const values = sh.getDataRange().getValues();
  const head = values[0].map(String);
  const missing = S.members.headers.filter(h => head.indexOf(h) < 0);
  lines.push("Andalana voalohany (lohateny): " + head.slice(0, 13).join(" | "));
  if (missing.length) lines.push("⚠ Lohateny tsy hita: " + missing.join(", ") + "  ← ilaina ny manamboatra ny andalana 1");
  const rows = rows_("members");
  lines.push("Mpikambana voaisa: " + rows.length + " (misy ID: " + rows.filter(x => x["ID"]).length + ")");
  lines.push("ID/laharana nampidirina: \"" + ident + "\" → " + idKey_(ident));
  const found = findMembers_(ident);
  if (!found.length) {
    const near = rows.filter(x => x["ID"]).slice(0, 5).map(x => "\"" + x["ID"] + "\"").join(", ");
    lines.push("✗ Tsy hita. ID 5 voalohany ao amin'ny takelaka: " + (near || "(tsy misy)"));
  } else {
    found.forEach(x => lines.push("✓ Hita: " + x["ID"] + " – " + x["Anarana feno"] + " · Finday: " + x["Finday"] +
      " · PIN ao amin'ny takelaka: \"" + x["PIN"] + "\" (raisina ho " + pinText_(x["PIN"]) + ") · Sata: " + (x["Sata"] || "–")));
  }
  ui.alert("Fidirana", lines.join("\n"), ui.ButtonSet.OK);
}


/* ==========================================================================
   Name, phone number and birth date: the member on the profile, or the Birao /
   Mpandrindra from the phone app. Empty field = unchanged. A phone number may
   be shared (family): the login then tells people apart by their PIN.
   ========================================================================== */
/* level: "self" (name, phone, birth), "office" (+ Vaomiera), "admin" = Mpandrindra (everything) */
const MEMBER_FIELDS = {
  name:        { col: "Anarana feno",       level: "self" },
  phone:       { col: "Finday",             level: "self" },
  birth:       { col: "Daty nahaterahana",  level: "self" },
  gender:      { col: "Lahy/Vavy",          level: "self",   list: () => V.genders },
  voice:       { col: "Feo",                level: "self",   list: () => V.voices },
  home:        { col: "Fonenana",           level: "self" },
  origin:      { col: "Fileovana niaviana", level: "self" },
  commission:  { col: "Vaomiera",           level: "office", list: () => V.commissions },
  category:    { col: "Sokajy",             level: "admin",  list: () => V.feeCategory },
  joined:      { col: "Daty niditra",       level: "admin" },
  birao:       { col: "Birao",              level: "admin",  list: () => V.yesNo },
  office_role: { col: "Andraikitra Birao",  level: "admin",  list: () => [""].concat(V.officeRoles) },
  right:       { col: "Zo",                 level: "admin",  list: () => V.rights },
  status:      { col: "Sata",               level: "admin",  list: () => V.memberStatus }
};
const FIELD_LEVELS = { self: ["self"], office: ["self", "office"], admin: ["self", "office", "admin"] };

function memberInfo_(by, memberId, b, what, level) {
  level = level || "self";
  const allowed = FIELD_LEVELS[level];
  const ch = {};
  Object.keys(MEMBER_FIELDS).forEach(k => {
    if (b[k] === undefined || b[k] === null) return;
    const v = String(b[k]).replace(/\s+/g, " ").trim();
    if (v === "" && k !== "office_role") return;               // empty = unchanged (a role can be cleared)
    if (k === "office_role" && v === "" && b[k] !== "") return;
    ch[k] = v;
  });
  if (!Object.keys(ch).length) return { ok: false, error: "missing_fields" };
  for (const k of Object.keys(ch)) {
    if (allowed.indexOf(MEMBER_FIELDS[k].level) < 0) return { ok: false, error: "forbidden" };
    const f = MEMBER_FIELDS[k];
    if (f.list && f.list().indexOf(ch[k]) < 0) return { ok: false, error: "bad_value", field: k };
  }
  if (ch.name !== undefined && (ch.name.length < 3 || ch.name.length > 120)) return { ok: false, error: "bad_name" };
  if (ch.phone !== undefined && !phoneIntl_(ch.phone)) return { ok: false, error: "bad_phone" };
  for (const k of ["birth", "joined"]) {
    if (ch[k] === undefined) continue;
    const okFmt = k === "joined" ? /^\d{4}(-\d{2}(-\d{2})?)?$/ : /^\d{4}-\d{2}-\d{2}$/;
    if (!okFmt.test(ch[k])) return { ok: false, error: "bad_date" };
    const d = k === "joined" ? joinedDate_(ch[k]) : dateFrom_(ch[k]);
    if (!d || d.getFullYear() < 1920 || d > new Date()) return { ok: false, error: "bad_date" };
  }
  for (const k of ["home", "origin"]) if (ch[k] !== undefined && ch[k].length > 120) return { ok: false, error: "bad_value", field: k };
  // a Mpandrindra cannot remove their own right or deactivate themself (no lock-out)
  if (String(memberId).trim() === String(by["ID"]).trim() && ((ch.right && ch.right !== by["Zo"]) || ch.status === "Tsy mavitrika"))
    return { ok: false, error: "not_self" };
  // Andraikitra Birao and Birao go together
  if (ch.office_role) ch.birao = "Eny";
  if (ch.birao === "Tsia") ch.office_role = "";

  const sh = sheet_("members");
  const data = sh.getDataRange().getValues(); const h = data[0].map(String);
  const cId = h.indexOf("ID");
  const missing = Object.keys(ch).map(k => MEMBER_FIELDS[k].col).filter(c => h.indexOf(c) < 0);
  if (cId < 0 || missing.length) return { ok: false, error: "server", detail: "Mpikambana: lohateny tsy hita: " + (cId < 0 ? "ID " : "") + missing.join(", ") };
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][cId]).trim() !== String(memberId).trim()) continue;
    const changes = [], out = {};
    Object.keys(ch).forEach(k => {
      const c = h.indexOf(MEMBER_FIELDS[k].col);
      const old = k === "birth" ? iso_(data[i][c]) : k === "joined" ? joinedText_(data[i][c]) : String(data[i][c] == null ? "" : data[i][c]).replace(/^'/, "");
      const val = ch[k];
      out[k] = val;
      if (old === val) return;
      let cell = val;
      if (k === "phone") cell = "'" + val.slice(0, 30);
      else if (k === "birth") cell = dateFrom_(val);
      else if (k === "joined") cell = joinedCell_(val);
      else if (k === "name" || k === "home" || k === "origin") cell = safe_(val, 120);
      sh.getRange(i + 1, c + 1).setValue(cell);
      changes.push(MEMBER_FIELDS[k].col + ": " + (old || "–") + " → " + (val || "–"));
    });
    if (changes.length) sheet_("log").appendRow([new Date(), by["Anarana feno"], what, memberId + " · " + changes.join(" · ").slice(0, 400), "inf|" + Utilities.getUuid()]);
    const now = {}; ["name", "phone", "birth", "gender", "voice", "home", "origin"].forEach(k => {
      const c = h.indexOf(MEMBER_FIELDS[k].col);
      if (c < 0) { now[k] = ""; return; }
      now[k] = out[k] !== undefined ? out[k] : (k === "birth" ? iso_(data[i][c]) : String(data[i][c] || "").replace(/^'/, ""));
    });
    return Object.assign({ ok: true, changed: changes.length }, now, out);
  }
  return { ok: false, error: "unknown_member" };
}
