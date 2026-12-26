/**
 * Lesní stráž – příprava na zkoušku. Server aplikace (Google Apps Script nad Google tabulkou).
 *
 * Z prohlížeče se volá jen funkce api(). Funkce s podtržítkem na konci z webu volat nejdou
 * a funkce z nabídky začínají getUi(), takže mimo otevřenou tabulku skončí chybou.
 */

var LISTY = {
  Nastaveni: ['Klíč', 'Hodnota', 'Popis'],
  Okruhy: ['Kód', 'Název', 'Počet ve zkoušce', 'Popis'],
  Otazky: ['ID', 'Aktivní', 'Okruh', 'Otázka', 'A', 'B', 'C', 'D', 'Správně', 'Vysvětlení', 'Zdroj', 'Nemíchat', 'Poznámka'],
  Tahak: ['Skupina', 'Pojem', 'Text', 'Zdroj'],
  Podklady: ['Předpis', 'Název', 'K čemu slouží', 'Odkaz', 'Stav znění'],
  Uzivatele: ['E-mail', 'Přezdívka', 'Registrace', 'Poslední přihlášení', 'Datum zkoušky', 'Pokrok'],
  Relace: ['Otisk', 'E-mail', 'Vytvořeno', 'Platí do'],
  Testy: ['ID', 'E-mail', 'Začátek', 'Režim', 'Otázek', 'Správně', 'Nezodpovězeno', 'Procent', 'Uspěl', 'Trvání (s)', 'Limit celkem (s)', 'Limit na otázku (s)', 'Odpovědi'],
  Aktivita: ['E-mail', 'Den', 'Procházení (s)', 'Testy (s)', 'Ostatní (s)'],
  Hlaseni: ['Kdy', 'E-mail', 'Otázka', 'Zpráva', 'Vyřízeno']
};

var VYCHOZI = {
  NAZEV: 'Lesní stráž – příprava na zkoušku',
  ZKOUSKA_MINUT: 0,
  ZKOUSKA_USPECH: 75,
  PRIHLASENI_DNI: 60,
  POVOLENE_EMAILY: '',
  SPRAVCI: '',
  AUTOR_JMENO: '', AUTOR_TEXT: '', AUTOR_EMAIL: '', AUTOR_WEB: '',
  PRISPEVEK_UCET: '', PRISPEVEK_PRIJEMCE: '', PRISPEVEK_ZPRAVA: 'Prispevek Lesni straz',
  PRISPEVEK_VS: '', PRISPEVEK_CASTKY: '50;100;200', PRISPEVEK_TEXT: ''
};

/* ---------- Stránka a nabídka ---------- */

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(String(nastaveni_().NAZEV))
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Lesní stráž')
    .addItem('1. Připravit tabulku', 'pripravitTabulku')
    .addItem('Zkontrolovat otázky a nastavení', 'zkontrolovat')
    .addItem('Zobrazit adresu aplikace', 'zobrazitAdresu')
    .addToUi();
}

function onEdit() {
  CacheService.getScriptCache().remove('nastaveni');
}

function pripravitTabulku() {
  var ui = SpreadsheetApp.getUi();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone('Europe/Prague');
  var nove = [];
  Object.keys(LISTY).forEach(function (nazev) {
    var l = ss.getSheetByName(nazev);
    if (!l) { l = ss.insertSheet(nazev); nove.push(nazev); }
    if (l.getLastRow() === 0) {
      l.getRange(1, 1, 1, LISTY[nazev].length).setValues([LISTY[nazev]]).setFontWeight('bold');
      l.setFrozenRows(1);
    }
  });
  var sul = PropertiesService.getScriptProperties();
  if (!sul.getProperty('SUL')) sul.setProperty('SUL', Utilities.getUuid() + Utilities.getUuid());
  CacheService.getScriptCache().remove('nastaveni');
  ui.alert('Tabulka je připravená', (nove.length ? 'Přidané listy: ' + nove.join(', ') + '.\n\n' : '') +
    'Teď nasaďte aplikaci: Rozšíření → Apps Script → Nasadit → Nové nasazení → Webová aplikace ' +
    '(Spustit jako: já, Přístup: kdokoli).', ui.ButtonSet.OK);
}

function zkontrolovat() {
  var ui = SpreadsheetApp.getUi();
  var chyby = [], n = nastaveni_(), idcka = {}, pocty = {};
  tabulka_('Otazky').radky.forEach(function (r, i) {
    if (!r['Otázka']) return;
    var kde = 'Otazky, řádek ' + (i + 2) + ': ';
    if (!r.ID) chyby.push(kde + 'chybí ID');
    if (idcka[r.ID]) chyby.push(kde + 'ID ' + r.ID + ' už existuje');
    idcka[r.ID] = 1;
    var s = String(r['Správně']).trim().toUpperCase();
    if (['A', 'B', 'C', 'D'].indexOf(s) === -1 || r[s] === '') chyby.push(kde + 'neplatná správná odpověď');
    if (jeAno_(r['Aktivní'])) pocty[r.Okruh] = (pocty[r.Okruh] || 0) + 1;
  });
  tabulka_('Okruhy').radky.forEach(function (o) {
    if (!o['Kód']) return;
    if ((pocty[o['Kód']] || 0) < Number(o['Počet ve zkoušce'])) {
      chyby.push('Okruh ' + o['Kód'] + ' má méně otázek, než vyžaduje zkouška');
    }
    delete pocty[o['Kód']];
  });
  Object.keys(pocty).forEach(function (k) { chyby.push('Okruh „' + k + '“ není v listu Okruhy'); });
  if (n.PRISPEVEK_UCET && !iban_(n.PRISPEVEK_UCET)) chyby.push('PRISPEVEK_UCET není platné číslo účtu ani IBAN');
  if (!n.PRISPEVEK_UCET) chyby.push('PRISPEVEK_UCET není vyplněn – stránka s příspěvkem je skrytá');
  if (!n.AUTOR_JMENO) chyby.push('AUTOR_JMENO není vyplněno – chybí informace o autorovi');
  ui.alert('Kontrola', chyby.length ? chyby.slice(0, 25).join('\n') : 'Vše je v pořádku.', ui.ButtonSet.OK);
}

function zobrazitAdresu() {
  var ui = SpreadsheetApp.getUi();
  ui.alert('Adresa aplikace', ScriptApp.getService().getUrl() || 'Aplikace ještě není nasazená.', ui.ButtonSet.OK);
}

/* ---------- Vstupní bod pro prohlížeč ---------- */

function api(akce, token, data) {
  try {
    data = data || {};
    if (akce === 'verejne') return { ok: true, data: verejne_() };
    if (akce === 'kod') return { ok: true, data: posliKod_(data) };
    if (akce === 'prihlasit') return { ok: true, data: prihlasit_(data) };
    var email = overToken_(token);
    if (!email) return { ok: false, odhlasen: true, chyba: 'Přihlášení vypršelo. Přihlaste se znovu.' };
    if (!Object.prototype.hasOwnProperty.call(AKCE, akce)) throw chyba_('Neznámá akce.');
    return { ok: true, data: AKCE[akce](email, data, token) };
  } catch (e) {
    if (!e.proUzivatele) console.error(akce + ': ' + (e.stack || e));
    return { ok: false, chyba: e.proUzivatele ? e.message : 'Něco se nepovedlo. Zkuste to prosím znovu.' };
  }
}

var AKCE = {
  nacti: nacti_,
  ulozTest: ulozTest_,
  pokrok: pokrok_,
  profil: profil_,
  nahlasit: nahlasit_,
  prehled: prehled_,
  odhlasit: odhlasit_,
  smazatUcet: smazatUcet_
};

/* ---------- Přihlášení kódem ---------- */

function posliKod_(d) {
  var email = email_(d.email);
  var n = nastaveni_(), cache = CacheService.getScriptCache(), klic = otisk_(email);
  if (!jePovolen_(email, n)) throw chyba_('Tento e-mail nemá do aplikace přístup.');
  var kod = zamek_(function () {
    if (cache.get('pauza' + klic)) throw chyba_('Kód jsme právě poslali. O nový můžete požádat za minutu.');
    var pocet = Number(cache.get('pocet' + klic) || 0);
    if (pocet >= 5) throw chyba_('Příliš mnoho žádostí o kód. Zkuste to za hodinu.');
    if (MailApp.getRemainingDailyQuota() < 1) throw chyba_('Dnešní limit odeslaných e-mailů je vyčerpaný. Zkuste to prosím zítra.');
    var k = nahodnyKod_();
    cache.put('pauza' + klic, '1', 60);
    cache.put('pocet' + klic, String(pocet + 1), 3600);
    cache.put('kod' + klic, JSON.stringify({ h: otisk_(email + k), pokusy: 0, do: Date.now() + 600000 }), 600);
    return k;
  });
  MailApp.sendEmail({
    to: email,
    subject: kod + ' je váš přihlašovací kód',
    name: String(n.NAZEV),
    body: 'Váš přihlašovací kód: ' + kod + '\n\nPlatí 10 minut. Pokud jste o něj nežádali, e-mail ignorujte.\n\n' + n.NAZEV
  });
  return { email: email };
}

function prihlasit_(d) {
  var email = email_(d.email), kod = String(d.kod || '').replace(/\D/g, '');
  var cache = CacheService.getScriptCache(), klic = 'kod' + otisk_(email);
  return zamek_(function () {
    var z = JSON.parse(cache.get(klic) || 'null');
    if (!z || z.do < Date.now()) throw chyba_('Kód už neplatí. Nechte si poslat nový.');
    if (z.h !== otisk_(email + kod)) {
      z.pokusy++;
      if (z.pokusy >= 5) { cache.remove(klic); throw chyba_('Pětkrát špatný kód. Nechte si poslat nový.'); }
      cache.put(klic, JSON.stringify(z), Math.max(1, Math.ceil((z.do - Date.now()) / 1000)));
      throw chyba_('Kód nesouhlasí. Zkontrolujte ho a zkuste to znovu.');
    }
    cache.remove(klic);
    var ted = new Date(), u = najdiUzivatele_(email);
    if (u) u.list.getRange(u.radek, 4).setValue(ted);
    else pridej_('Uzivatele', [email, '', ted, ted, '', '{}']);
    var token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    var dni = Number(nastaveni_().PRIHLASENI_DNI) || 60;
    smazRadky_('Relace', function (r) { return new Date(r['Platí do']).getTime() < Date.now(); });
    pridej_('Relace', [otisk_(token), email, ted, new Date(ted.getTime() + dni * 86400000)]);
    return { token: token };
  });
}

function overToken_(token) {
  if (!/^[0-9a-f]{64}$/.test(String(token || ''))) return null;
  var h = otisk_(token), cache = CacheService.getScriptCache(), email = cache.get('rel' + h);
  if (!email) {
    var r = tabulka_('Relace').radky.filter(function (x) {
      return x.Otisk === h && new Date(x['Platí do']).getTime() > Date.now();
    })[0];
    if (!r) return null;
    email = r['E-mail'];
    cache.put('rel' + h, email, 600);
  }
  return jePovolen_(email, nastaveni_()) ? email : null;
}

function odhlasit_(email, d, token) {
  var h = otisk_(token);
  zamek_(function () { smazRadky_('Relace', function (r) { return r.Otisk === h; }); });
  CacheService.getScriptCache().remove('rel' + h);
  return {};
}

/* ---------- Data pro aplikaci ---------- */

function verejne_() {
  var n = nastaveni_();
  var iban = iban_(n.PRISPEVEK_UCET);
  return {
    nazev: String(n.NAZEV),
    podklady: tabulka_('Podklady').radky.filter(function (r) { return r['Předpis']; }).map(function (r) {
      return { cislo: String(r['Předpis']), nazev: String(r['Název']), popis: String(r['K čemu slouží']), odkaz: odkaz_(r.Odkaz), stav: datumText_(r['Stav znění']) };
    }),
    autor: { jmeno: String(n.AUTOR_JMENO), text: String(n.AUTOR_TEXT), email: String(n.AUTOR_EMAIL), web: odkaz_(n.AUTOR_WEB) },
    prispevek: iban ? {
      iban: iban, ucet: String(n.PRISPEVEK_UCET), prijemce: String(n.PRISPEVEK_PRIJEMCE), zprava: String(n.PRISPEVEK_ZPRAVA),
      vs: String(n.PRISPEVEK_VS).replace(/\D/g, '').slice(0, 10), text: String(n.PRISPEVEK_TEXT),
      castky: String(n.PRISPEVEK_CASTKY).split(/[;,]/).map(Number).filter(function (x) { return x > 0; })
    } : null,
    zkouska: { minut: Number(n.ZKOUSKA_MINUT) || 0, uspech: Number(n.ZKOUSKA_USPECH) || 75 }
  };
}

function otazky_() {
  return tabulka_('Otazky').radky.filter(function (r) {
    var s = String(r['Správně']).trim().toUpperCase();
    return r.ID && r['Otázka'] && jeAno_(r['Aktivní']) && ['A', 'B', 'C', 'D'].indexOf(s) !== -1 && r[s] !== '';
  }).map(function (r) {
    var odp = {};
    ['A', 'B', 'C', 'D'].forEach(function (p) { if (r[p] !== '') odp[p] = String(r[p]); });
    return {
      id: String(r.ID), okruh: String(r.Okruh), text: String(r['Otázka']), odp: odp,
      s: String(r['Správně']).trim().toUpperCase(), vysv: String(r['Vysvětlení']), zdroj: String(r.Zdroj), pevne: jeAno_(r['Nemíchat'])
    };
  });
}

function nacti_(email) {
  var u = najdiUzivatele_(email);
  if (!u) throw chyba_('Účet neexistuje. Přihlaste se znovu.');
  return {
    email: email,
    prezdivka: String(u.data['Přezdívka']),
    datumZkousky: denText_(u.data['Datum zkoušky']),
    pokrok: json_(u.data.Pokrok),
    spravce: jeSpravce_(email),
    okruhy: tabulka_('Okruhy').radky.filter(function (r) { return r['Kód']; }).map(function (r) {
      return { kod: String(r['Kód']), nazev: String(r['Název']), pocet: Number(r['Počet ve zkoušce']) || 0, popis: String(r.Popis) };
    }),
    otazky: otazky_(),
    tahak: tabulka_('Tahak').radky.filter(function (r) { return r.Pojem; }).map(function (r) {
      return { skupina: String(r.Skupina), pojem: String(r.Pojem), text: String(r.Text), zdroj: String(r.Zdroj) };
    }),
    testy: tabulka_('Testy').radky.filter(function (r) { return r['E-mail'] === email; }).slice(-200).map(testVen_),
    aktivita: tabulka_('Aktivita').radky.filter(function (r) { return r['E-mail'] === email; }).map(function (r) {
      return { den: denText_(r.Den), p: Number(r['Procházení (s)']) || 0, t: Number(r['Testy (s)']) || 0, o: Number(r['Ostatní (s)']) || 0 };
    })
  };
}

function testVen_(r) {
  return {
    id: String(r.ID), zacatek: new Date(r['Začátek']).getTime(), rezim: String(r['Režim']), otazek: Number(r['Otázek']),
    spravne: Number(r['Správně']), prazdne: Number(r['Nezodpovězeno']), procent: Number(r.Procent), uspel: jeAno_(r['Uspěl']),
    trvani: Number(r['Trvání (s)']), limit: Number(r['Limit celkem (s)']), limitOtazka: Number(r['Limit na otázku (s)']),
    odpovedi: String(r['Odpovědi'])
  };
}

/** Výsledek počítá server podle listu Otazky. Opakované odeslání stejného testu se uloží jen jednou. */
function ulozTest_(email, d) {
  var id = String(d.id || '');
  if (!/^[a-z0-9]{8,40}$/.test(id)) throw chyba_('Neplatný test.');
  if (['zkouska', 'vlastni', 'cviceni'].indexOf(d.rezim) === -1) throw chyba_('Neplatný režim testu.');
  if (!Array.isArray(d.odpovedi) || !d.odpovedi.length || d.odpovedi.length > 200) throw chyba_('Neplatné odpovědi.');
  var klic = {}, videne = {}, spravne = 0, prazdne = 0, zapis = [], zmeny = {};
  otazky_().forEach(function (q) { klic[q.id] = q; });
  d.odpovedi.forEach(function (o) {
    var q = klic[String(o[0])], volba = String(o[1] || '');
    if (!q || videne[q.id]) return;
    videne[q.id] = 1;
    if (!Object.prototype.hasOwnProperty.call(q.odp, volba)) volba = '';
    var ok = volba === q.s;
    if (ok) spravne++;
    if (!volba) prazdne++;
    zapis.push(q.id + ':' + (volba || '-') + ':' + cislo_(o[2], 0, 86400));
    zmeny[q.id] = { ok: ok, prazdne: !volba };
  });
  if (!zapis.length) throw chyba_('Otázky z testu už v tabulce nejsou.');
  var procent = Math.round(spravne / zapis.length * 1000) / 10;
  var uspel = procent >= (Number(nastaveni_().ZKOUSKA_USPECH) || 75);
  var zacatek = new Date(cislo_(d.zacatek, Date.now() - 30 * 86400000, Date.now()));
  return zamek_(function () {
    var stary = tabulka_('Testy').radky.filter(function (r) { return r.ID === id && r['E-mail'] === email; })[0];
    var u = najdiUzivatele_(email), p = json_(u.data.Pokrok);
    if (stary) return { test: testVen_(stary), pokrok: p };
    var radek = [id, email, zacatek, d.rezim, zapis.length, spravne, prazdne, procent, uspel ? 'ANO' : 'NE',
      cislo_(d.trvani, 0, 86400), cislo_(d.limit, 0, 86400), cislo_(d.limitOtazka, 0, 3600), zapis.join(' ')];
    pridej_('Testy', radek);
    Object.keys(zmeny).forEach(function (q) {
      var x = p[q] || {}, z = zmeny[q];
      x.v = 1;
      if (!z.prazdne) x.n = (x.n || 0) + 1;
      if (z.ok) { x.s = (x.s || 0) + 1; x.r = (x.r || 0) + 1; } else x.r = 0;
      p[q] = x;
    });
    u.list.getRange(u.radek, 6).setValue(JSON.stringify(p));
    var o = {};
    LISTY.Testy.forEach(function (k, i) { o[k] = radek[i]; });
    return { test: testVen_(o), pokrok: p };
  });
}

/** Záložky, zhlédnuté otázky a čas strávený v aplikaci. */
function pokrok_(email, d) {
  return zamek_(function () {
    var u = najdiUzivatele_(email), p = json_(u.data.Pokrok), zmena = false;
    var videne = Array.isArray(d.videne) ? d.videne.slice(0, 500) : [];
    var zalozky = d.zalozky || {};
    if (videne.length || Object.keys(zalozky).length) {
      var platne = {};
      otazky_().forEach(function (q) { platne[q.id] = 1; });
      videne.forEach(function (id) { if (platne[id] === 1) { p[id] = p[id] || {}; p[id].v = 1; zmena = true; } });
      Object.keys(zalozky).forEach(function (id) {
        if (platne[id] !== 1) return;
        p[id] = p[id] || {};
        if (zalozky[id]) p[id].z = 1; else delete p[id].z;
        zmena = true;
      });
    }
    if (zmena) u.list.getRange(u.radek, 6).setValue(JSON.stringify(p));
    var c = d.cas || {}, s = [c.p, c.t, c.o].map(function (x) { return cislo_(x, 0, 900); });
    if (s[0] + s[1] + s[2] > 0) {
      var den = Utilities.formatDate(new Date(), 'Europe/Prague', 'yyyy-MM-dd'), t = tabulka_('Aktivita'), i;
      for (i = t.radky.length - 1; i >= 0; i--) {
        if (t.radky[i]['E-mail'] === email && denText_(t.radky[i].Den) === den) break;
      }
      if (i >= 0) {
        var r = t.radky[i];
        t.list.getRange(i + 2, 3, 1, 3).setValues([[
          (Number(r['Procházení (s)']) || 0) + s[0], (Number(r['Testy (s)']) || 0) + s[1], (Number(r['Ostatní (s)']) || 0) + s[2]]]);
      } else pridej_('Aktivita', [email, den, s[0], s[1], s[2]]);
    }
    return {};
  });
}

function profil_(email, d) {
  var prezdivka = String(d.prezdivka || '').trim().slice(0, 40), datum = String(d.datumZkousky || '');
  if (datum && !/^\d{4}-\d{2}-\d{2}$/.test(datum)) throw chyba_('Neplatné datum zkoušky.');
  return zamek_(function () {
    var u = najdiUzivatele_(email);
    u.list.getRange(u.radek, 2).setValue(bezpecne_(prezdivka));
    u.list.getRange(u.radek, 5).setValue(datum);
    return { prezdivka: prezdivka, datumZkousky: datum };
  });
}

function nahlasit_(email, d) {
  var text = String(d.text || '').trim().slice(0, 1000), id = String(d.id || '').slice(0, 20);
  if (text.length < 3) throw chyba_('Napište prosím, co je špatně.');
  var cache = CacheService.getScriptCache(), k = 'hl' + otisk_(email), pocet = Number(cache.get(k) || 0);
  if (pocet >= 20) throw chyba_('Hlášení je teď hodně. Zkuste to později.');
  cache.put(k, String(pocet + 1), 3600);
  zamek_(function () { pridej_('Hlaseni', [new Date(), email, id, text, '']); });
  return {};
}

function smazatUcet_(email) {
  zamek_(function () {
    var moje = function (r) { return r['E-mail'] === email; };
    var cache = CacheService.getScriptCache();
    tabulka_('Relace').radky.filter(moje).forEach(function (r) { cache.remove('rel' + r.Otisk); });
    ['Relace', 'Testy', 'Aktivita', 'Hlaseni', 'Uzivatele'].forEach(function (l) { smazRadky_(l, moje); });
  });
  return {};
}

/** Souhrn pro správce: žádné výsledky jednotlivých lidí, jen součty a obtížnost otázek. */
function prehled_(email) {
  if (!jeSpravce_(email)) throw chyba_('Přehled je jen pro správce.');
  var tyden = Date.now() - 7 * 86400000, q = {}, testy = tabulka_('Testy').radky;
  testy.forEach(function (t) {
    String(t['Odpovědi']).split(' ').forEach(function (x) {
      var c = x.split(':');
      if (!c[0]) return;
      q[c[0]] = q[c[0]] || { n: 0, s: {} };
      q[c[0]].n++;
      q[c[0]].s[c[1]] = (q[c[0]].s[c[1]] || 0) + 1;
    });
  });
  var tezke = otazky_().filter(function (o) { return q[o.id] && q[o.id].n >= 3; }).map(function (o) {
    return { id: o.id, text: o.text, n: q[o.id].n, uspesnost: Math.round((q[o.id].s[o.s] || 0) / q[o.id].n * 100) };
  }).sort(function (a, b) { return a.uspesnost - b.uspesnost; }).slice(0, 15);
  var uziv = tabulka_('Uzivatele').radky.filter(function (r) { return r['E-mail']; });
  var zk = testy.filter(function (t) { return t['Režim'] === 'zkouska'; });
  return {
    uzivatelu: uziv.length,
    aktivnich: uziv.filter(function (r) { return new Date(r['Poslední přihlášení']).getTime() > tyden; }).length,
    testu: testy.length,
    zkousek: zk.length,
    uspelo: zk.filter(function (t) { return jeAno_(t['Uspěl']); }).length,
    hlaseni: tabulka_('Hlaseni').radky.filter(function (r) { return r['Zpráva'] && !r['Vyřízeno']; }).slice(-20).map(function (r) {
      return { id: String(r['Otázka']), text: String(r['Zpráva']) };
    }),
    tezke: tezke,
    emailu: MailApp.getRemainingDailyQuota()
  };
}

/* ---------- Pomocné funkce ---------- */

function chyba_(text) { var e = new Error(text); e.proUzivatele = true; return e; }

function list_(nazev) {
  var l = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nazev);
  if (!l) throw chyba_('V tabulce chybí list ' + nazev + '. Spusťte v nabídce Lesní stráž „Připravit tabulku“.');
  return l;
}

function tabulka_(nazev) {
  var l = list_(nazev), v = l.getDataRange().getValues(), hl = v.shift() || [];
  return { list: l, radky: v.map(function (r) {
    var o = {};
    hl.forEach(function (h, i) { o[h] = r[i]; });
    return o;
  }) };
}

function pridej_(nazev, radek) { list_(nazev).appendRow(radek.map(bezpecne_)); }

/** Text od uživatele se v tabulce nesmí vyhodnotit jako vzorec. */
function bezpecne_(x) { return typeof x === 'string' && /^[=+\-@\t\r]/.test(x) ? "'" + x : x; }

function smazRadky_(nazev, podminka) {
  var t = tabulka_(nazev);
  for (var i = t.radky.length - 1; i >= 0; i--) {
    if (podminka(t.radky[i])) {
      if (t.list.getMaxRows() <= 2) t.list.insertRowAfter(t.list.getMaxRows());
      t.list.deleteRow(i + 2);
    }
  }
}

function najdiUzivatele_(email) {
  var t = tabulka_('Uzivatele');
  for (var i = 0; i < t.radky.length; i++) {
    if (t.radky[i]['E-mail'] === email) return { list: t.list, radek: i + 2, data: t.radky[i] };
  }
  return null;
}

function nastaveni_() {
  var cache = CacheService.getScriptCache(), c = cache.get('nastaveni');
  if (c) return JSON.parse(c);
  var n = {};
  Object.keys(VYCHOZI).forEach(function (k) { n[k] = VYCHOZI[k]; });
  tabulka_('Nastaveni').radky.forEach(function (r) {
    if (r['Klíč'] && r.Hodnota !== '') n[r['Klíč']] = r.Hodnota;
  });
  cache.put('nastaveni', JSON.stringify(n), 300);
  return n;
}

function zamek_(f) {
  var z = LockService.getScriptLock();
  if (!z.tryLock(20000)) throw chyba_('Aplikace je teď vytížená. Zkuste to za chvíli.');
  try { var v = f(); SpreadsheetApp.flush(); return v; } finally { z.releaseLock(); }
}

function otisk_(text) {
  var sul = PropertiesService.getScriptProperties().getProperty('SUL');
  if (!sul) throw chyba_('Aplikace ještě není připravená. V tabulce spusťte Lesní stráž → Připravit tabulku.');
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sul + text, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function nahodnyKod_() {
  var h = otisk_(Utilities.getUuid() + Utilities.getUuid());
  return ('000000' + parseInt(h.slice(0, 12), 16) % 1000000).slice(-6);
}

function email_(x) {
  var e = String(x || '').trim().toLowerCase();
  if (e.length > 120 || !/^[a-z0-9._%+\-]+@[a-z0-9\-]+(\.[a-z0-9\-]+)+$/.test(e) || /^[+\-]/.test(e)) throw chyba_('Zadejte platný e-mail.');
  return e;
}

function seznam_(x) { return String(x || '').toLowerCase().split(/[\s,;]+/).filter(String); }

/** Prázdný seznam = přístup má každý. Položka „@obec.cz“ povolí celou doménu. */
function jePovolen_(email, n) {
  var s = seznam_(n.POVOLENE_EMAILY);
  return !s.length || jeSpravce_(email) || s.some(function (x) {
    return x === email || (x.charAt(0) === '@' && email.slice(-x.length) === x);
  });
}

function jeSpravce_(email) { return seznam_(nastaveni_().SPRAVCI).indexOf(email) !== -1; }
function jeAno_(x) { return x === true || /^(ano|true|1|x)$/i.test(String(x).trim()); }
function json_(x) { try { return JSON.parse(x || '{}') || {}; } catch (e) { return {}; } }
function odkaz_(x) { return /^https?:\/\//.test(String(x)) ? String(x) : ''; }
function cislo_(x, min, max) { x = Math.round(Number(x)); return isFinite(x) ? Math.min(max, Math.max(min, x)) : min; }

function jeDatum_(x) { return Object.prototype.toString.call(x) === '[object Date]'; }
function denText_(x) { return jeDatum_(x) ? Utilities.formatDate(x, 'Europe/Prague', 'yyyy-MM-dd') : String(x || ''); }
function datumText_(x) { return jeDatum_(x) ? Utilities.formatDate(x, 'Europe/Prague', 'd. M. yyyy') : String(x || ''); }

/** Přijme IBAN i české číslo účtu (předčíslí-číslo/kód banky). Vrací IBAN, u chybného čísla ''. */
function iban_(ucet) {
  var u = String(ucet || '').replace(/\s/g, '').toUpperCase();
  var m = /^(?:(\d{1,6})-)?(\d{2,10})\/(\d{4})$/.exec(u);
  if (m) {
    var vahy = [6, 3, 7, 9, 10, 5, 8, 4, 2, 1];
    var ok = [m[1] || '', m[2]].every(function (c) {
      return ('0000000000' + c).slice(-10).split('').reduce(function (s, x, i) { return s + x * vahy[i]; }, 0) % 11 === 0;
    });
    if (!ok) return '';
    var bban = m[3] + ('000000' + (m[1] || '')).slice(-6) + ('0000000000' + m[2]).slice(-10);
    return 'CZ' + ('0' + (98 - mod97_(bban + '123500'))).slice(-2) + bban;
  }
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(u)) return '';
  var cisla = (u.slice(4) + u.slice(0, 4)).replace(/[A-Z]/g, function (z) { return z.charCodeAt(0) - 55; });
  return mod97_(cisla) === 1 ? u : '';
}

function mod97_(s) { return s.split('').reduce(function (z, c) { return (z * 10 + Number(c)) % 97; }, 0); }
