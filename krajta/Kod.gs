/**
 * Deník krajty – webová aplikace Apps Scriptu.
 * Data: Google tabulka. Fotky: složka na Disku Google.
 * Aplikace běží pod účtem toho, kdo ji otevřel. Přístup proto řídí sdílení složky.
 */

// === VÝCHOZÍ ÚDAJE (použijí se jen při prvním spuštění funkce nastavit) ===
var SPOLUUZIVATELE = [];      // e-maily dalších lidí, např. ['nekdo@gmail.com']
var VYCHOZI_NASTAVENI = {};   // např. { narozeni: '2026-01-31' }
var VYCHOZI_ZAZNAMY = [];     // např. [{ datum: '2026-01-31', typ: 'Měření', vaha: 85 }]
// === KONEC VÝCHOZÍCH ÚDAJŮ ===

var ZONA = 'Europe/Prague';
var LIST_ZAZNAMY = 'Záznamy';
var LIST_NASTAVENI = 'Nastavení';
var LIST_KOS = 'Koš';

var TYPY = ['Krmení', 'Měření', 'Svlek', 'Výkaly', 'Terárium', 'Čištění', 'Zdraví', 'Výdaj', 'Poznámka', 'Koupě'];

// [klíč, nadpis sloupce, druh, nejvyšší povolená hodnota]
var SLOUPCE = [
  ['id', 'ID', 'text'],
  ['datum', 'Datum', 'datum'],
  ['cas', 'Čas', 'text'],
  ['typ', 'Typ', 'text'],
  ['potrava', 'Potrava', 'text'],
  ['potravaG', 'Hmotnost kusu (g)', 'cislo', 10000],
  ['kusy', 'Počet kusů', 'cislo', 100],
  ['prijem', 'Příjem potravy', 'text'],
  ['vaha', 'Váha hada (g)', 'cislo', 20000],
  ['delka', 'Délka hada (cm)', 'cislo', 400],
  ['svlek', 'Stav svleku', 'text'],
  ['svlecka', 'Délka svlečky (cm)', 'cislo', 500],
  ['teplo', 'Teplá strana (°C)', 'cislo', 80],
  ['chlad', 'Chladná strana (°C)', 'cislo', 80],
  ['vlhkost', 'Vlhkost (%)', 'cislo', 100],
  ['cena', 'Cena (Kč)', 'cislo', 10000000],
  ['poznamka', 'Poznámka', 'text'],
  ['fotky', 'Fotky', 'fotky'],
  ['zapsal', 'Zapsal(a)', 'text'],
  ['zapsano', 'Zapsáno', 'text']
];

// [klíč, název v tabulce, výchozí hodnota, druh]
var NASTAVENI = [
  ['jmeno', 'Jméno', '', 'text'],
  ['druh', 'Druh', 'Krajta královská (Python regius)', 'text'],
  ['pohlavi', 'Pohlaví', 'Neznámé', 'text'],
  ['zbarveni', 'Zbarvení (morf)', '', 'text'],
  ['narozeni', 'Datum narození (odhad)', '', 'datum'],
  ['prodejce', 'Chovatel / prodejce', '', 'text'],
  ['intervalKrmeni', 'Interval krmení (dní)', 7, 'cislo'],
  ['klidPoKrmeni', 'Klid po krmení (dní)', 2, 'cislo'],
  ['intervalVazeni', 'Interval vážení (dní)', 30, 'cislo']
];

// ---------------------------------------------------------------- nastavení

/** Spusťte jednou z editoru. Opakované spuštění nic nepřepíše. */
function nastavit() {
  var vlastnosti = PropertiesService.getScriptProperties();
  var ja = Session.getEffectiveUser().getEmail();
  var vlastnik = vlastnosti.getProperty('VLASTNIK');
  if (vlastnik && vlastnik !== ja) throw new Error('Nastavení může spustit jen vlastník aplikace.');
  vlastnosti.setProperty('VLASTNIK', ja);

  // Každé ID se ukládá hned, aby se po přerušení pokračovalo a nevznikaly duplicity.
  var slozkaId = vlastnosti.getProperty('SLOZKA_ID');
  var slozka = slozkaId ? DriveApp.getFolderById(slozkaId) : DriveApp.createFolder('Krajta královská');
  vlastnosti.setProperty('SLOZKA_ID', slozka.getId());

  if (!vlastnosti.getProperty('FOTKY_ID')) {
    vlastnosti.setProperty('FOTKY_ID', slozka.createFolder('Fotky').getId());
  }

  var ss;
  var tabulkaId = vlastnosti.getProperty('TABULKA_ID');
  if (tabulkaId) {
    ss = SpreadsheetApp.openById(tabulkaId);
  } else {
    ss = SpreadsheetApp.create('Krajta – deník');
    vlastnosti.setProperty('TABULKA_ID', ss.getId());
  }
  DriveApp.getFileById(ss.getId()).moveTo(slozka);
  ss.setSpreadsheetLocale('cs_CZ');
  ss.setSpreadsheetTimeZone(ZONA);

  if (!ss.getSheetByName(LIST_NASTAVENI)) {
    var n = ss.insertSheet(LIST_NASTAVENI);
    var radky = NASTAVENI.map(function (p) {
      var h = VYCHOZI_NASTAVENI[p[0]] === undefined ? p[2] : VYCHOZI_NASTAVENI[p[0]];
      return [p[1], doBunky_(h, p[3])];
    });
    n.getRange(1, 1, radky.length + 1, 2).setValues([['Údaj', 'Hodnota']].concat(radky));
    zahlavi_(n, 2);
    n.setColumnWidth(1, 200).setColumnWidth(2, 280);
    n.getRange(2, 2, radky.length, 1).setHorizontalAlignment('left');
  }
  if (!ss.getSheetByName(LIST_KOS)) zalozListZaznamu_(ss, LIST_KOS);
  if (!ss.getSheetByName(LIST_ZAZNAMY)) {
    var z = zalozListZaznamu_(ss, LIST_ZAZNAMY);
    ss.setActiveSheet(z);
    ss.moveActiveSheet(1);
    VYCHOZI_ZAZNAMY.forEach(function (x, i) {
      x.id = 'start' + (i + 1);
      zapis_(z, x, ja);
    });
  }
  ['List 1', 'List1', 'Sheet1'].forEach(function (jm) {
    var prazdny = ss.getSheetByName(jm);
    if (prazdny && prazdny.getLastRow() === 0) ss.deleteSheet(prazdny);
  });

  var editori = slozka.getEditors().map(function (u) { return u.getEmail().toLowerCase(); });
  SPOLUUZIVATELE.forEach(function (e) {
    if (editori.indexOf(e.toLowerCase()) === -1 && e.toLowerCase() !== ja.toLowerCase()) slozka.addEditor(e);
  });

  console.log('Hotovo. Účet: ' + ja);
  console.log('Složka: ' + slozka.getUrl());
  console.log('Tabulka: ' + ss.getUrl());
  console.log('Teď: Nasadit → Nové nasazení → Webová aplikace.');
}

function zalozListZaznamu_(ss, nazev) {
  var list = ss.insertSheet(nazev);
  list.getRange(1, 1, 1, SLOUPCE.length).setValues([SLOUPCE.map(function (s) { return s[1]; })]);
  SLOUPCE.forEach(function (s, i) {
    var sl = list.getRange(2, i + 1, list.getMaxRows() - 1, 1);
    if (s[2] === 'datum') sl.setNumberFormat('d. m. yyyy');
    if (s[2] === 'text') sl.setNumberFormat('@');
  });
  zahlavi_(list, SLOUPCE.length);
  list.setColumnWidth(17, 260);
  list.hideColumns(1);
  return list;
}

function zahlavi_(list, sirka) {
  list.setFrozenRows(1);
  list.getRange(1, 1, 1, sirka).setFontWeight('bold').setBackground('#5b3d1e').setFontColor('#ffffff').setWrap(true);
}

// ------------------------------------------------------------------ stránka

function doGet() {
  try {
    tabulka_();
  } catch (e) {
    return HtmlService.createHtmlOutput(
      '<meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<div style="font:18px/1.5 sans-serif;padding:24px"><h2>Deník se nepodařilo otevřít</h2><p>Přihlášený účet: <b>' +
      html_(Session.getActiveUser().getEmail() || 'neznámý') + '</b></p><p>Buď tento účet nemá sdílenou složku ' +
      's deníkem, nebo ještě nebyla spuštěna funkce <b>nastavit</b>.</p><p style="color:#777;font-size:14px">' +
      html_(e.message) + '</p></div>').setTitle('Deník krajty');
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Deník krajty')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

function html_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ------------------------------------------------- funkce volané z aplikace

function nacti() {
  var ss = tabulka_();
  return {
    uzivatel: Session.getActiveUser().getEmail(),
    dnes: Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd'),
    odkazTabulka: ss.getUrl(),
    odkazFotky: 'https://drive.google.com/drive/folders/' + vlastnost_('FOTKY_ID'),
    nastaveni: ctiNastaveni_(ss),
    zaznamy: ctiZaznamy_(ss.getSheetByName(LIST_ZAZNAMY))
  };
}

/** Přidá záznam, nebo přepíše záznam se stejným ID (opakované odeslání tak nevytvoří duplicitu). */
function ulozZaznam(z) {
  var cisty = over_(z);
  zamkni_(function () {
    zapis_(tabulka_().getSheetByName(LIST_ZAZNAMY), cisty, Session.getActiveUser().getEmail());
  });
  return nacti();
}

/** Přesune záznam na list Koš. Fotky na Disku zůstávají. */
function smazZaznam(id) {
  zamkni_(function () {
    var ss = tabulka_();
    var list = ss.getSheetByName(LIST_ZAZNAMY);
    var radek = najdiRadek_(list, id);
    if (!radek) return;
    var hodnoty = list.getRange(radek, 1, 1, list.getLastColumn()).getValues()[0].map(bezpecne_);
    var kos = ss.getSheetByName(LIST_KOS);
    kos.getRange(kos.getLastRow() + 1, 1, 1, hodnoty.length).setValues([hodnoty]);
    list.deleteRow(radek);
  });
  return nacti();
}

function ulozNastaveni(n) {
  zamkni_(function () {
    var list = tabulka_().getSheetByName(LIST_NASTAVENI);
    var nazvy = list.getRange(1, 1, list.getLastRow(), 1).getValues().map(function (r) { return r[0]; });
    NASTAVENI.forEach(function (p) {
      if (n[p[0]] === undefined) return;
      var h = n[p[0]];
      if (p[3] === 'cislo') {
        h = Number(h);
        if (!(h >= 1 && h <= 365)) throw new Error(p[1] + ': zadejte číslo 1 až 365.');
      }
      if (p[3] === 'datum' && h) overDatum_(h);
      var i = nazvy.indexOf(p[1]);
      var radek = i === -1 ? list.getLastRow() + 1 : i + 1;
      list.getRange(radek, 1, 1, 2).setValues([[p[1], doBunky_(h, p[3])]]);
    });
  });
  return nacti();
}

/** Uloží jednu fotku (JPEG v base64) a vrátí její ID. */
function nahrajFotku(f) {
  if (!f || typeof f.data !== 'string' || f.data.length > 20000000) throw new Error('Fotka je příliš velká.');
  overDatum_(f.datum);
  var typ = TYPY.indexOf(f.typ) === -1 ? 'Fotka' : f.typ;
  var nazev = f.datum + ' ' + typ + ' ' + Utilities.getUuid().slice(0, 6) + '.jpg';
  var blob = Utilities.newBlob(Utilities.base64Decode(f.data), 'image/jpeg', nazev);
  return DriveApp.getFolderById(vlastnost_('FOTKY_ID')).createFile(blob).getId();
}

/** Náhledy pro více fotek najednou: { id: dataURL nebo '' }. */
function nahledy(ids) {
  var ven = {};
  ids.slice(0, 8).forEach(function (id) {
    try {
      var soubor = DriveApp.getFileById(id);
      ven[id] = dataUrl_(soubor.getThumbnail() || soubor.getBlob());
    } catch (e) {
      ven[id] = '';
    }
  });
  return ven;
}

function fotka(id) {
  return dataUrl_(DriveApp.getFileById(id).getBlob());
}

// ------------------------------------------------------------------ pomocné

function vlastnost_(k) {
  var h = PropertiesService.getScriptProperties().getProperty(k);
  if (!h) throw new Error('Nejdřív spusťte funkci nastavit.');
  return h;
}

function tabulka_() {
  return SpreadsheetApp.openById(vlastnost_('TABULKA_ID'));
}

function dataUrl_(blob) {
  return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
}

function zamkni_(fn) {
  var zamek = LockService.getScriptLock();
  if (!zamek.tryLock(20000)) throw new Error('Tabulka je zrovna zaneprázdněná. Zkuste to znovu.');
  try {
    fn();
    SpreadsheetApp.flush();
  } finally {
    zamek.releaseLock();
  }
}

function overDatum_(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error('Chybí platné datum.');
}

function over_(z) {
  if (!z || !/^[A-Za-z0-9]{4,40}$/.test(z.id)) throw new Error('Neplatné ID záznamu.');
  overDatum_(z.datum);
  if (TYPY.indexOf(z.typ) === -1) throw new Error('Neznámý typ záznamu.');
  if (z.cas && !/^\d{2}:\d{2}$/.test(z.cas)) throw new Error('Neplatný čas.');
  var ven = {};
  SLOUPCE.forEach(function (s) {
    var k = s[0];
    var h = z[k];
    if (k === 'zapsal' || k === 'zapsano') return;
    if (s[2] === 'fotky') {
      ven[k] = (h || []).filter(function (id) { return /^[\w-]{10,100}$/.test(id); });
    } else if (h === undefined || h === null || h === '') {
      ven[k] = '';
    } else if (s[2] === 'cislo') {
      h = Number(h);
      if (!(h >= 0 && h <= s[3])) throw new Error(s[1] + ': zadejte číslo 0 až ' + s[3] + '.');
      ven[k] = h;
    } else {
      ven[k] = String(h).slice(0, 5000);
    }
  });
  return ven;
}

/** Text začínající = + - @ by tabulka mohla vzít jako vzorec. */
function bezpecne_(h) {
  return typeof h === 'string' && /^[=+\-@']/.test(h) ? "'" + h : h;
}

function doBunky_(h, druh) {
  if (h === undefined || h === null || h === '') return '';
  if (druh === 'datum') return Utilities.parseDate(h, ZONA, 'yyyy-MM-dd');
  if (druh === 'fotky') {
    return h.map(function (id) { return 'https://drive.google.com/file/d/' + id + '/view'; }).join('\n');
  }
  return bezpecne_(h);
}

function zBunky_(h, druh) {
  if (h instanceof Date) return Utilities.formatDate(h, ZONA, druh === 'datum' ? 'yyyy-MM-dd' : 'HH:mm');
  if (druh === 'datum') {
    var m = String(h).match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/);
    return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : String(h);
  }
  if (druh === 'fotky') {
    return (String(h).match(/\/d\/[\w-]+/g) || []).map(function (x) { return x.slice(3); });
  }
  if (druh === 'cislo') {
    var c = typeof h === 'number' ? h : parseFloat(String(h).replace(',', '.'));
    return isNaN(c) ? '' : c;
  }
  // V textových buňkách může ochranný apostrof z bezpecne_ zůstat jako součást hodnoty.
  return String(h).replace(/^'(?=[=+\-@'])/, '');
}

/** Pozice sloupců podle nadpisů – sloupce v tabulce tak jde přesouvat i přidávat. */
function pozice_(list) {
  var nadpisy = list.getRange(1, 1, 1, list.getLastColumn()).getValues()[0];
  var ven = {};
  SLOUPCE.forEach(function (s) {
    var i = nadpisy.indexOf(s[1]);
    if (i === -1) throw new Error('V listu ' + list.getName() + ' chybí sloupec „' + s[1] + '“.');
    ven[s[0]] = i;
  });
  return ven;
}

function ctiZaznamy_(list) {
  if (list.getLastRow() < 2) return [];
  var p = pozice_(list);
  var hodnoty = list.getRange(2, 1, list.getLastRow() - 1, list.getLastColumn()).getValues();
  var ven = [];
  hodnoty.forEach(function (r, i) {
    if (!r[p.datum] || !r[p.typ]) return;
    var z = {};
    SLOUPCE.forEach(function (s) { z[s[0]] = zBunky_(r[p[s[0]]], s[2]); });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(z.datum)) return;
    // Řádek dopsaný ručně v tabulce nemá ID, dostane ho při prvním načtení.
    if (!z.id) {
      z.id = 'r' + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
      list.getRange(i + 2, p.id + 1).setValue(z.id);
    }
    ven.push(z);
  });
  return ven;
}

function ctiNastaveni_(ss) {
  var mapa = {};
  ss.getSheetByName(LIST_NASTAVENI).getDataRange().getValues().forEach(function (r) { mapa[r[0]] = r[1]; });
  var ven = {};
  NASTAVENI.forEach(function (p) {
    var h = mapa[p[1]] === undefined ? '' : zBunky_(mapa[p[1]], p[3]);
    ven[p[0]] = h === '' && p[3] === 'cislo' ? p[2] : h;
  });
  return ven;
}

function najdiRadek_(list, id) {
  if (list.getLastRow() < 2) return 0;
  var ids = list.getRange(2, pozice_(list).id + 1, list.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return i + 2;
  return 0;
}

function zapis_(list, z, kdo) {
  var p = pozice_(list);
  var radek = najdiRadek_(list, z.id);
  var sirka = list.getLastColumn();
  var novy = !radek;
  if (novy) {
    radek = list.getLastRow() + 1;
    if (radek > list.getMaxRows()) list.insertRowsAfter(list.getMaxRows(), 100);
  }
  // Zapisují se jen sloupce aplikace, vlastní sloupce (třeba se vzorci) zůstanou.
  SLOUPCE.forEach(function (s) {
    var h;
    if (s[0] === 'zapsal' || s[0] === 'zapsano') {
      if (!novy) return;
      h = s[0] === 'zapsal' ? kdo : Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd HH:mm');
    } else {
      h = doBunky_(z[s[0]], s[2]);
    }
    if (p[s[0]] < sirka) list.getRange(radek, p[s[0]] + 1).setValue(h);
  });
}
