(function () {
'use strict';
var S = { verejne: null, d: null, token: '', obraz: '', klic: {}, test: null };
var cas = { p: 0, t: 0, o: 0 }, videne = {}, zalozky = {}, tikac = null;

/* ---------- Pomocne ---------- */
function h(tag, vl) {
  var e = document.createElement(tag);
  Object.keys(vl || {}).forEach(function (k) {
    var v = vl[k];
    if (v === null || v === undefined || v === false) return;
    if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'hidden') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  });
  pridat(e, Array.prototype.slice.call(arguments, 2));
  return e;
}
function pridat(e, deti) {
  deti.forEach(function (d) {
    if (Array.isArray(d)) pridat(e, d);
    else if (d !== null && d !== undefined && d !== false) e.appendChild(typeof d === 'object' ? d : document.createTextNode(String(d)));
  });
}
function svg(tag, vl) {
  var e = document.createElementNS('http:/' + '/www.w3.org/2000/svg', tag);
  Object.keys(vl || {}).forEach(function (k) { e.setAttribute(k, vl[k]); });
  pridat(e, Array.prototype.slice.call(arguments, 2));
  return e;
}
function $(id) { return document.getElementById(id); }
var pamet = {
  cti: function (k) { try { return JSON.parse(localStorage.getItem('ls_' + k)); } catch (e) { return null; } },
  pis: function (k, v) { try { if (v === null) localStorage.removeItem('ls_' + k); else localStorage.setItem('ls_' + k, JSON.stringify(v)); } catch (e) { /* bez uloziste */ } }
};
function volej(akce, data) {
  return new Promise(function (ano, ne) {
    google.script.run.withSuccessHandler(function (r) {
      if (r && r.ok) return ano(r.data);
      if (r && r.odhlasen) { odhlasMistne(); vstup(r.chyba); }
      var e = new Error(r ? r.chyba : 'Server neodpověděl.');
      e.server = true;
      ne(e);
    }).withFailureHandler(function () { ne(new Error('Spojení se serverem selhalo. Zkontrolujte připojení a zkuste to znovu.')); })
      .api(akce, S.token, data || {});
  });
}
function zamichej(p) {
  p = p.slice();
  for (var i = p.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = p[i]; p[i] = p[j]; p[j] = x; }
  return p;
}
function doba(s) {
  s = Math.max(0, Math.round(s));
  var hod = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
  if (hod) return hod + ' h ' + m + ' min';
  if (m) return m + ' min' + (m > 9 || !(s % 60) ? '' : ' ' + s % 60 + ' s');
  return s + ' s';
}
function mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
function datum(ms, dlouze) {
  var d = new Date(ms), t = d.getDate() + '. ' + (d.getMonth() + 1) + '.';
  return dlouze ? t + ' ' + d.getFullYear() + ' ' + d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2) : t;
}
function den(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function sklon(n, a, b, c) { return n + '\u00a0' + (n === 1 ? a : n > 1 && 5 > n ? b : c); }
function otazek(n) { return sklon(n, 'otázka', 'otázky', 'otázek'); }
function proc(x) { return String(Math.round(x)).replace('.', ',') + ' %'; }
function pole(popis, vstupni) { return h('label', { class: 'pole' }, popis, vstupni); }
function tl(text, f, tr) { return h('button', { class: 'tl ' + (tr || ''), type: 'button', onclick: f }, text); }
function karta() { return h('section', { class: 'karta' }, Array.prototype.slice.call(arguments)); }
function p(text, tr) { return h('p', { class: tr || null }, text); }
function odkaz(url, text) { return h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, text); }
function hodnota(x, min, max) { x = Math.round(Number(x)) || 0; return Math.min(max, Math.max(min, x)); }
function okruh(k) { return S.d.okruhy.filter(function (o) { return o.kod === k; })[0] || { kod: k, nazev: k, pocet: 0 }; }
function pokrok(id) { return S.d.pokrok[id] || {}; }
function umim(id) { return (pokrok(id).r || 0) >= 2; }
function chybna(id) { var x = pokrok(id); return x.n && !x.r; }

/* ---------- Kostra ---------- */
var MENU = [['domu', 'Domů'], ['otazky', 'Otázky'], ['test', 'Test'], ['statistiky', 'Statistiky'], ['vice', 'Více']];
function ukaz(obraz, obsah) {
  clearInterval(tikac);
  S.obraz = obraz;
  var m = $('main');
  m.textContent = '';
  pridat(m, [obsah]);
  var hl = $('hlava');
  hl.textContent = '';
  pridat(hl, [h('span', { class: 'znacka', 'aria-hidden': 'true' }), h('b', {}, S.verejne ? S.verejne.nazev : '')]);
  var n = $('nav');
  n.textContent = '';
  n.hidden = !S.d || obraz === 'bezi';
  if (!n.hidden) MENU.forEach(function (x) {
    var tady = x[0] === obraz || (x[0] === 'vice' && VICE.indexOf(obraz) !== -1);
    n.appendChild(h('button', { type: 'button', 'aria-current': tady ? 'page' : null, onclick: function () { OBRAZY[x[0]](); } }, x[1]));
  });
  window.scrollTo(0, 0);
  m.focus({ preventScroll: true });
}
var VICE = ['tahak', 'navod', 'prispevek', 'autor', 'ucet', 'sprava'];

/* ---------- Prihlaseni ---------- */
function odhlasMistne() { S.d = null; S.token = ''; pamet.pis('token', null); pamet.pis('test', null); }
function vstup(zprava) {
  var email = h('input', { type: 'email', autocomplete: 'email', required: true, value: pamet.cti('email') || '' });
  var hl = h('p', { class: 'hlas chyba', role: 'alert', hidden: !zprava }, zprava || '');
  var b = h('button', { class: 'tl hl', type: 'submit' }, 'Poslat kód');
  ukaz('vstup', h('div', { class: 'vstup karta' },
    h('h1', {}, 'Připravte se na zkoušku lesní stráže'),
    p('Otázky s vysvětlením a odkazem na předpis, zkušební test a přehled vašich výsledků.', 'tlum'), hl,
    h('form', { class: 'odpovedi', onsubmit: function (e) {
      e.preventDefault();
      b.disabled = true; b.textContent = 'Posílám…'; hl.hidden = true;
      volej('kod', { email: email.value }).then(function (r) { pamet.pis('email', r.email); vstupKod(r.email); })
        .catch(function (x) { hl.textContent = x.message; hl.hidden = false; b.disabled = false; b.textContent = 'Poslat kód'; });
    } }, pole('Váš e-mail', email), b),
    p('Pošleme vám šestimístný kód. Heslo nepotřebujete.', 'tlum'),
    h('div', { class: 'rada' }, h('button', { class: 'odkaz', onclick: navod }, 'Návod a podklady'), h('button', { class: 'odkaz', onclick: autor }, 'O aplikaci'))));
}
function vstupKod(email) {
  var kod = h('input', { class: 'kod', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 7, required: true });
  var hl = h('p', { class: 'hlas chyba', role: 'alert', hidden: true });
  var b = h('button', { class: 'tl hl', type: 'submit' }, 'Přihlásit se');
  function posli(e) {
    if (e) e.preventDefault();
    if (b.disabled) return;
    b.disabled = true; b.textContent = 'Ověřuji…'; hl.hidden = true;
    volej('prihlasit', { email: email, kod: kod.value }).then(function (r) {
      S.token = r.token; pamet.pis('token', r.token);
      return nacti();
    }).catch(function (x) { hl.textContent = x.message; hl.hidden = false; b.disabled = false; b.textContent = 'Přihlásit se'; kod.select(); });
  }
  kod.addEventListener('input', function () { if (kod.value.replace(/\D/g, '').length === 6) posli(); });
  ukaz('vstup', h('div', { class: 'vstup karta' }, h('h1', {}, 'Zadejte kód z e-mailu'),
    p('Poslali jsme ho na ' + email + '. Platí 10 minut. Pokud nepřišel, podívejte se do spamu.', 'tlum'), hl,
    h('form', { class: 'odpovedi', onsubmit: posli }, pole('Kód', kod), b),
    h('button', { class: 'odkaz', onclick: function () { vstup(); } }, 'Změnit e-mail nebo poslat nový kód')));
  kod.focus();
}
function nacti() {
  return volej('nacti').then(function (d) {
    S.d = d; S.klic = {};
    d.otazky.forEach(function (q) { S.klic[q.id] = q; });
    odesliFrontu();
    var t = pamet.cti('test');
    if (t && t.email === d.email && t.q.every(function (x) { return S.klic[x.id]; })) { S.test = t; bezi(); } else domu();
  });
}

/* ---------- Domu ---------- */
function domu() {
  var d = S.d, celkem = d.otazky.length, um = 0, vid = 0, chyb = 0;
  d.otazky.forEach(function (q) { if (umim(q.id)) um++; if (pokrok(q.id).v) vid++; if (chybna(q.id)) chyb++; });
  var zk = d.testy.filter(function (t) { return t.rezim === 'zkouska'; }), posl = zk.slice(-3), dalsi, zbyva = null;
  if (d.datumZkousky) zbyva = Math.round((new Date(d.datumZkousky + 'T12:00:00') - new Date(den(new Date()) + 'T12:00:00')) / 86400000);
  if (!celkem) dalsi = p('V tabulce zatím nejsou žádné otázky.');
  else if (!zk.length) dalsi = p('Začněte zkušebním testem. Hned uvidíte, jak na tom jste.');
  else if (chyb) dalsi = p('Naposledy jste chybovali: ' + otazek(chyb) + '. Projděte si je znovu.');
  else dalsi = p('Žádné neopravené chyby. Zkuste další test.');
  ukaz('domu', [
    h('h1', {}, d.prezdivka ? 'Dobrý den, ' + d.prezdivka : 'Vaše příprava'),
    zbyva !== null && zbyva >= 0 ? h('p', { class: 'hlas' }, zbyva === 0 ? 'Zkouška je dnes. Hodně štěstí!' : 'Do zkoušky ' + (zbyva === 1 ? 'zbývá 1 den' : zbyva > 4 ? 'zbývá ' + zbyva + ' dní' : 'zbývají ' + zbyva + ' dny') +
      (celkem > um ? '. Aby se vše stihlo, naučte se denně ' + otazek(Math.ceil((celkem - um) / zbyva)) + '.' : '.')) : null,
    karta(h('div', { class: 'rada mezi' }, h('h2', {}, 'Naučeno ' + um + ' z ' + celkem), h('span', { class: 'tlum' }, 'Viděno ' + vid)),
      h('div', { class: 'pruh' }, h('i', { style: 'width:' + (celkem ? um / celkem * 100 : 0) + '%' })),
      p('Naučená otázka = dvakrát po sobě správně.', 'tlum male'), dalsi,
      h('div', { class: 'rada' }, celkem ? tl('Zkušební test', function () { spustZkousku(); }, chyb && zk.length ? '' : 'hl') : null,
        chyb ? tl('Opravit chyby (' + chyb + ')', function () { spustCviceni('chyby'); }, zk.length ? 'hl' : '') : null,
        celkem ? tl('Chytré opakování', function () { spustCviceni('chytre'); }) : null)),
    posl.length ? karta(h('h2', {}, 'Poslední zkušební testy'), tabulkaTestu(posl.slice().reverse())) : null
  ]);
}

/* ---------- Prochazeni ---------- */
var filtr = { hledat: '', okruh: '', stav: '', schovat: false };
function otazky() {
  var seznam = h('div', { class: 'odpovedi', style: 'gap:16px' }), pocet = h('p', { class: 'tlum', role: 'status' }), limit = 20;
  function bezDia(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function kresli() {
    var hl = bezDia(filtr.hledat.trim());
    var v = S.d.otazky.filter(function (q) {
      var x = pokrok(q.id);
      if (filtr.okruh && q.okruh !== filtr.okruh) return false;
      if (filtr.stav === 'nove' && x.v) return false;
      if (filtr.stav === 'chyby' && !chybna(q.id)) return false;
      if (filtr.stav === 'neumim' && umim(q.id)) return false;
      if (filtr.stav === 'zalozky' && !x.z) return false;
      return !hl || bezDia([q.id, q.text, q.zdroj, q.vysv].concat(Object.keys(q.odp).map(function (k) { return q.odp[k]; })).join(' ')).indexOf(hl) !== -1;
    });
    pocet.textContent = v.length ? 'Zobrazeno ' + Math.min(limit, v.length) + ' z ' + v.length : 'Tomuto výběru neodpovídá žádná otázka.';
    seznam.textContent = '';
    v.slice(0, limit).forEach(function (q) { videne[q.id] = 1; seznam.appendChild(kartaOtazky(q, filtr.schovat ? 'skryta' : 'spravna')); });
    if (v.length > limit) seznam.appendChild(tl('Zobrazit další', function () { limit += 20; kresli(); }));
  }
  function zmena(k) { return function (e) { filtr[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; limit = 20; kresli(); }; }
  ukaz('otazky', [h('h1', {}, 'Otázky a odpovědi'),
    karta(h('input', { class: 'hledat', type: 'search', placeholder: 'Hledat v otázkách, třeba „průkaz“', 'aria-label': 'Hledat', value: filtr.hledat, oninput: zmena('hledat') }),
      h('div', { class: 'mrizka' },
        pole('Okruh', vyber([['', 'Všechny okruhy']].concat(S.d.okruhy.map(function (o) { return [o.kod, o.nazev]; })), filtr.okruh, zmena('okruh'))),
        pole('Které otázky', vyber([['', 'Všechny'], ['nove', 'Ještě neviděné'], ['neumim', 'Zatím nenaučené'], ['chyby', 'Naposledy špatně'], ['zalozky', 'Se záložkou']], filtr.stav, zmena('stav')))),
      h('label', { class: 'volba' }, h('input', { type: 'checkbox', checked: filtr.schovat, onchange: zmena('schovat') }), 'Skrýt odpovědi, chci si je nejdřív tipnout')),
    pocet, seznam]);
  kresli();
}
function vyber(moznosti, vybrano, f) {
  var s = h('select', { onchange: f }, moznosti.map(function (m) { return h('option', { value: m[0] }, m[1]); }));
  s.value = vybrano;
  return s;
}
function kartaOtazky(q, rezim, volba) {
  var k = h('article', { class: 'karta' }), skryta = rezim === 'skryta';
  function kresli() {
    k.textContent = '';
    var z = pokrok(q.id).z;
    pridat(k, [
      h('div', { class: 'rada mezi' }, h('span', { class: 'tlum male' }, q.id + ' · ' + okruh(q.okruh).nazev),
        h('button', { class: 'odkaz male', 'aria-pressed': z ? 'true' : 'false', onclick: function () { zalozka(q.id); kresli(); } }, z ? '★ V záložkách' : '☆ Přidat záložku')),
      h('p', { class: 'otazka' }, q.text),
      h('div', { class: 'odpovedi' }, Object.keys(q.odp).map(function (x) {
        var ok = !skryta && x === q.s, zle = !skryta && volba !== undefined && x === volba && x !== q.s;
        return h('div', { class: 'odp' + (ok ? ' dobre' : zle ? ' spatne' : '') }, h('b', {}, x), h('span', {}, q.odp[x]),
          ok ? h('em', {}, '✓ Správně') : zle ? h('em', {}, '✗ Vaše odpověď') : null);
      })),
      volba === '' && !skryta ? p('Na tuto otázku jste neodpověděli.', 'tlum') : null,
      skryta ? tl('Ukázat odpověď', function () { skryta = false; kresli(); }) : vysvetleni(q)]);
  }
  kresli();
  return k;
}
function vysvetleni(q) {
  return h('div', { class: 'vysv' }, q.vysv ? p(q.vysv) : null, q.zdroj ? p('Zdroj: ' + q.zdroj, 'tlum') : null,
    h('button', { class: 'odkaz male', onclick: function (e) { nahlasit(q, e.target); } }, 'Nahlásit chybu v otázce'));
}
function zalozka(id) {
  var x = S.d.pokrok[id] = S.d.pokrok[id] || {};
  x.z = x.z ? 0 : 1;
  zalozky[id] = x.z;
}
function nahlasit(q, tlacitko) {
  var t = h('textarea', { rows: 3, maxlength: 1000, 'aria-label': 'Co je špatně' }), stav = h('p', { class: 'tlum', role: 'status' });
  var b = tl('Odeslat hlášení', function () {
    b.disabled = true;
    volej('nahlasit', { id: q.id, text: t.value }).then(function () { f.textContent = 'Děkujeme, hlášení jsme přijali.'; })
      .catch(function (e) { stav.textContent = e.message; b.disabled = false; });
  });
  var f = h('div', { class: 'odpovedi' }, p('Co je špatně?'), t, b, stav);
  tlacitko.replaceWith(f);
  t.focus();
}

/* ---------- Nastaveni testu ---------- */
function test() {
  var v = S.verejne.zkouska, n = pamet.cti('nast') || {}, max = S.d.otazky.length;
  var pocetZk = S.d.okruhy.reduce(function (s, o) { return s + o.pocet; }, 0);
  var okr = S.d.okruhy.map(function (o) {
    return h('input', { type: 'checkbox', value: o.kod, checked: !n.okruhy || n.okruhy.indexOf(o.kod) !== -1 });
  });
  var pocet = h('input', { type: 'number', min: 1, max: Math.min(200, max), value: n.pocet || Math.min(20, max), inputmode: 'numeric' });
  var minut = h('input', { type: 'number', min: 0, max: 600, value: n.minut === undefined ? 30 : n.minut, inputmode: 'numeric' });
  var sekund = h('input', { type: 'number', min: 0, max: 3600, value: n.sekund || 0, inputmode: 'numeric' });
  var zdroj = vyber([['vse', 'Všechny otázky'], ['nove', 'Ještě neviděné'], ['neumim', 'Zatím nenaučené'], ['chyby', 'Naposledy špatně'], ['zalozky', 'Se záložkou']], n.zdroj || 'vse');
  var hned = h('input', { type: 'checkbox', checked: !!n.hned }), hl = h('p', { class: 'hlas chyba', role: 'alert', hidden: true });
  ukaz('test', [h('h1', {}, 'Vyberte si test'),
    karta(h('h2', {}, 'Zkušební test jako u zkoušky'),
      p(otazek(pocetZk) + ' ve složení ' + S.d.okruhy.filter(function (o) { return o.pocet; }).map(function (o) { return o.pocet + '× ' + o.nazev; }).join(', ') + '.'),
      p('K úspěchu je potřeba ' + Math.ceil(pocetZk * v.uspech / 100) + ' správných odpovědí. ' + (v.minut ? 'Časový limit je ' + v.minut + ' minut.' : 'Bez časového limitu.'), 'tlum'),
      h('div', { class: 'rada' }, tl('Spustit zkušební test', spustZkousku, 'hl'))),
    karta(h('h2', {}, 'Vlastní test'),
      h('div', { class: 'mrizka' }, pole('Počet otázek', pocet), pole('Celkový čas v minutách', minut), pole('Čas na otázku v sekundách', sekund), pole('Vybírat z', zdroj)),
      p('Nula znamená bez limitu. S limitem na otázku se nedá vracet zpět.', 'tlum'),
      h('div', {}, h('h3', {}, 'Okruhy'), okr.map(function (i) { return h('label', { class: 'volba' }, i, okruh(i.value).nazev); })),
      h('label', { class: 'volba' }, hned, 'Ukázat správnou odpověď hned po každé otázce'), hl,
      h('div', { class: 'rada' }, tl('Spustit vlastní test', function () {
        var o = { okruhy: okr.filter(function (i) { return i.checked; }).map(function (i) { return i.value; }), pocet: hodnota(pocet.value, 1, 200), minut: hodnota(minut.value, 0, 600), sekund: hodnota(sekund.value, 0, 3600), zdroj: zdroj.value, hned: hned.checked };
        var z = zdrojOtazek(o.zdroj).filter(function (q) { return o.okruhy.indexOf(q.okruh) !== -1; });
        if (!z.length) { hl.textContent = 'Tomuto výběru neodpovídá žádná otázka. Změňte okruhy nebo výběr otázek.'; hl.hidden = false; return; }
        pamet.pis('nast', o);
        spust(o.hned ? 'cviceni' : 'vlastni', zamichej(z).slice(0, o.pocet), o.minut * 60, o.sekund, o.hned);
      }, 'hl')))]);
}
function zdrojOtazek(z) {
  return S.d.otazky.filter(function (q) {
    if (z === 'nove') return !pokrok(q.id).v;
    if (z === 'neumim') return !umim(q.id);
    if (z === 'chyby') return chybna(q.id);
    if (z === 'zalozky') return pokrok(q.id).z;
    return true;
  });
}
function spustZkousku() {
  var v = [];
  S.d.okruhy.forEach(function (o) { v = v.concat(zamichej(S.d.otazky.filter(function (q) { return q.okruh === o.kod; })).slice(0, o.pocet)); });
  spust('zkouska', v, S.verejne.zkouska.minut * 60, 0, false);
}
/* Chytre opakovani: nejdriv chyby, pak neznamé, pak rozucene, nakonec naucene. */
function spustCviceni(typ) {
  var v = zamichej(zdrojOtazek(typ === 'chyby' ? 'chyby' : 'vse'));
  if (typ === 'chytre') {
    var vaha = function (q) { var x = pokrok(q.id); return chybna(q.id) ? 0 : !x.n ? 1 : umim(q.id) ? 3 : 2; };
    v.sort(function (a, b) { return vaha(a) - vaha(b); });
    v = zamichej(v.slice(0, 15));
  }
  spust('cviceni', v.slice(0, 30), 0, 0, true);
}
function spust(rezim, seznam, limit, limitOtazka, hned) {
  if (!seznam.length) return;
  S.test = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 12), email: S.d.email, rezim: rezim, zacatek: Date.now(),
    limit: limit, limitOtazka: limitOtazka, hned: hned, i: 0, odOtazky: Date.now(),
    q: seznam.map(function (q) { var k = Object.keys(q.odp); return { id: q.id, poradi: q.pevne ? k : zamichej(k), volba: '', cas: 0, hotovo: false }; })
  };
  bezi();
}

/* ---------- Bezici test ---------- */
function bezi() {
  var t = S.test, x = t.q[t.i], q = S.klic[x.id], posledni = t.i === t.q.length - 1;
  if (!t.limitOtazka) t.odOtazky = Date.now();
  pamet.pis('test', t);
  var hod = h('span', { class: 'hodiny' }), hodO = h('span', { class: 'hodiny' });
  function odpovedet(k) {
    if (x.hotovo) return;
    x.volba = x.volba === k && !t.hned ? '' : k;
    if (t.hned) { x.hotovo = true; videne[q.id] = 1; }
    zmerit(); bezi();
  }
  function zmerit() { x.cas += Math.round((Date.now() - t.odOtazky) / 1000); if (!t.limitOtazka) t.odOtazky = Date.now(); }
  function jdi(i) { zmerit(); t.i = i; t.odOtazky = Date.now(); bezi(); }
  function dal() { if (posledni) { zmerit(); ukoncit(); } else jdi(t.i + 1); }
  var bezOdp = t.q.filter(function (y) { return !y.volba; }).length;
  ukaz('bezi', [
    h('div', { class: 'rada mezi' }, h('span', { class: 'tlum' }, 'Otázka ' + (t.i + 1) + ' z ' + t.q.length),
      t.limitOtazka ? h('span', { class: 'tlum' }, 'Na otázku ', hodO) : null, h('span', { class: 'tlum' }, t.limit ? 'Zbývá ' : 'Čas ', hod)),
    h('div', { class: 'pruh', 'aria-hidden': 'true' }, h('i', { style: 'width:' + (t.i + 1) / t.q.length * 100 + '%' })),
    h('p', { class: 'otazka' }, q.text),
    h('div', { class: 'odpovedi' }, x.poradi.map(function (k, i) {
      var tr = x.volba === k ? ' vybr' : '', zn = null;
      if (x.hotovo && k === q.s) { tr = ' dobre'; zn = h('em', {}, '✓ Správně'); }
      else if (x.hotovo && k === x.volba) { tr = ' spatne'; zn = h('em', {}, '✗ Vaše odpověď'); }
      return h('button', { class: 'odp' + tr, type: 'button', disabled: x.hotovo, 'aria-pressed': x.volba === k ? 'true' : 'false', onclick: function () { odpovedet(k); } }, h('b', {}, 'ABCD'.charAt(i)), h('span', {}, q.odp[k]), zn);
    })),
    x.hotovo ? vysvetleni(q) : null,
    h('div', { class: 'rada' }, t.i && !t.limitOtazka ? tl('Zpět', function () { jdi(t.i - 1); }) : null,
      tl(posledni ? 'Vyhodnotit' : x.volba ? 'Další' : 'Přeskočit', function () {
        if (posledni && bezOdp && !t.limitOtazka && !potvrd(this, 'Bez odpovědi: ' + otazek(bezOdp) + '. Opravdu vyhodnotit?')) return;
        dal();
      }, 'hl roste')),
    !t.limitOtazka ? h('div', { class: 'mapa', 'aria-label': 'Přehled otázek' }, t.q.map(function (y, i) {
      var zle = y.hotovo && y.volba !== S.klic[y.id].s;
      return h('button', { type: 'button', class: (zle ? 'chyb' : y.volba ? 'ma' : '') + (i === t.i ? ' tady' : ''), 'aria-label': 'Otázka ' + (i + 1) + (y.volba ? ', zodpovězená' : ''), onclick: function () { jdi(i); } }, i + 1);
    })) : null,
    h('div', { class: 'rada mezi' },
      h('button', { class: 'odkaz', onclick: function () { if (potvrd(this, 'Opravdu zahodit test? Výsledek se neuloží.')) { S.test = null; pamet.pis('test', null); domu(); } } }, 'Zahodit test'),
      posledni ? null : h('button', { class: 'odkaz', onclick: function () { if (potvrd(this, 'Opravdu ukončit a vyhodnotit?')) { zmerit(); ukoncit(); } } }, 'Ukončit předčasně'))
  ]);
  S.klavesa = function (e) {
    var i = '1234'.indexOf(e.key);
    if (i === -1) i = 'abcd'.indexOf(e.key.toLowerCase());
    if (i !== -1 && x.poradi[i]) odpovedet(x.poradi[i]);
    else if (e.key === 'ArrowRight' && !posledni) dal();
    else if (e.key === 'ArrowLeft' && t.i && !t.limitOtazka) jdi(t.i - 1);
  };
  function tik() {
    var ubehlo = (Date.now() - t.zacatek) / 1000;
    hod.textContent = mmss(t.limit ? t.limit - ubehlo : ubehlo);
    hod.className = 'hodiny' + (t.limit && 60 > t.limit - ubehlo ? ' malo' : '');
    if (t.limit && ubehlo >= t.limit) { zmerit(); return ukoncit(true); }
    if (t.limitOtazka && !x.hotovo) {
      var z = t.limitOtazka - (Date.now() - t.odOtazky) / 1000;
      hodO.textContent = mmss(z);
      hodO.className = 'hodiny' + (6 > z ? ' malo' : '');
      if (0 >= z) dal();
    } else if (t.limitOtazka) hodO.textContent = 'zodpovězeno';
  }
  tikac = setInterval(tik, 250);
  tik();
}
/* Potvrzeni druhym klepnutim na stejne tlacitko (dialogy confirm v ramci Googlu nefunguji vsude). */
function potvrd(b, text) {
  if (b.getAttribute('data-jiste')) return true;
  b.setAttribute('data-jiste', '1');
  b.textContent = text;
  return false;
}
function ukoncit(vyprsel) {
  var t = S.test;
  clearInterval(tikac);
  S.test = null;
  pamet.pis('test', null);
  /* V predcasne ukoncenem cviceni se pocitaji jen zodpovezene otazky. */
  if (t.rezim === 'cviceni' && !vyprsel) t.q = t.q.filter(function (y) { return y.volba; });
  if (!t.q.length) return domu();
  var trvani = Math.round((Date.now() - t.zacatek) / 1000);
  if (t.limit) trvani = Math.min(trvani, t.limit);
  var data = { id: t.id, rezim: t.rezim, zacatek: t.zacatek, trvani: trvani, limit: t.limit, limitOtazka: t.limitOtazka, odpovedi: t.q.map(function (y) { return [y.id, y.volba, y.cas]; }) };
  var ok = t.q.filter(function (y) { return y.volba === S.klic[y.id].s; }).length, pr = Math.round(ok / t.q.length * 1000) / 10;
  var v = { id: t.id, zacatek: t.zacatek, rezim: t.rezim, otazek: t.q.length, spravne: ok, prazdne: t.q.filter(function (y) { return !y.volba; }).length,
    procent: pr, uspel: pr >= S.verejne.zkouska.uspech, trvani: trvani, odpovedi: t.q.map(function (y) { return y.id + ':' + (y.volba || '-') + ':' + y.cas; }).join(' ') };
  t.q.forEach(function (y) {
    var z = S.d.pokrok[y.id] = S.d.pokrok[y.id] || {}, dobre = y.volba === S.klic[y.id].s;
    z.v = 1;
    if (y.volba) z.n = (z.n || 0) + 1;
    if (dobre) { z.s = (z.s || 0) + 1; z.r = (z.r || 0) + 1; } else z.r = 0;
  });
  S.d.testy.push(v);
  var f = (pamet.cti('fronta') || []).filter(function (x) { return x.data.id !== t.id; });
  f.push({ email: S.d.email, data: data });
  pamet.pis('fronta', f);
  S.neulozene = f;
  vysledek(v, vyprsel);
  odesliFrontu();
}
function odesliFrontu() {
  var f = S.neulozene || pamet.cti('fronta') || [], moje = f.filter(function (x) { return x.email === S.d.email; })[0];
  function stav(text, znovu) {
    var s = $('ulozeni');
    if (!s) return;
    s.textContent = text;
    if (znovu) s.appendChild(h('button', { class: 'odkaz', onclick: odesliFrontu }, 'Zkusit znovu'));
  }
  function hotovo() { f = f.filter(function (x) { return x !== moje; }); S.neulozene = f; pamet.pis('fronta', f.length ? f : null); }
  if (!moje) return;
  stav('Ukládám výsledek…');
  volej('ulozTest', moje.data).then(function () {
    hotovo(); stav('Výsledek je uložený.');
    if (S.d) odesliFrontu();
  }).catch(function (e) {
    if (e.server && S.d) { hotovo(); stav('Výsledek se nepodařilo uložit: ' + e.message); }
    else stav('Výsledek zatím není uložený, čeká na připojení. ', true);
  });
}
var REZIMY = { zkouska: 'Zkušební test', vlastni: 'Vlastní test', cviceni: 'Cvičení' };
function vysledek(t, vyprsel, zpet) {
  var odp = t.odpovedi.split(' ').map(function (x) { var c = x.split(':'); return { q: S.klic[c[0]], volba: c[1] === '-' ? '' : c[1], cas: Number(c[2]) }; }).filter(function (o) { return o.q; });
  var chyby = odp.filter(function (o) { return o.volba !== o.q.s; }), jen = chyby.length > 0;
  var seznam = h('div', { class: 'odpovedi', style: 'gap:16px' });
  function kresli() { seznam.textContent = ''; pridat(seznam, (jen ? chyby : odp).map(function (o) { return kartaOtazky(o.q, 'spravna', o.volba); })); }
  var okr = {};
  odp.forEach(function (o) { var x = okr[o.q.okruh] = okr[o.q.okruh] || { n: 0, s: 0 }; x.n++; if (o.volba === o.q.s) x.s++; });
  ukaz(zpet ? 'statistiky' : 'test', [
    karta(p(REZIMY[t.rezim] + ', ' + datum(t.zacatek, true), 'tlum'),
      h('h1', { class: t.uspel ? 'dobre-t' : 'spatne-t' }, t.rezim === 'cviceni' ? 'Hotovo' : t.uspel ? 'Uspěli jste' : 'Tentokrát to nevyšlo'),
      vyprsel ? p('Čas vypršel. Nezodpovězené otázky se počítají jako chyba.') : null,
      h('p', { class: 'vysl' }, t.spravne + ' / ' + t.otazek),
      p(proc(t.procent) + ' správně. K úspěchu je potřeba ' + S.verejne.zkouska.uspech + ' %.'),
      p('Čas ' + doba(t.trvani) + ', průměrně ' + doba(t.trvani / t.otazek) + ' na otázku.' + (t.prazdne ? ' Bez odpovědi: ' + t.prazdne + '.' : ''), 'tlum'),
      Object.keys(okr).length > 1 ? pruhyOkruhu(okr) : null,
      zpet ? null : h('p', { class: 'tlum netisk', id: 'ulozeni', role: 'status' }),
      h('div', { class: 'rada netisk' }, chyby.length ? tl('Procvičit chyby', function () { spust('cviceni', zamichej(chyby.map(function (o) { return o.q; })), 0, 0, true); }, 'hl') : null,
        tl('Nový test', test), tl('Vytisknout', function () { window.print(); }), zpet ? tl('Zpět na statistiky', statistiky) : null)),
    h('div', { class: 'rada mezi' }, h('h2', {}, 'Rozbor odpovědí'),
      chyby.length ? h('button', { class: 'odkaz netisk', onclick: function (e) { jen = !jen; e.target.textContent = jen ? 'Ukázat všechny' : 'Ukázat jen chyby'; kresli(); } }, 'Ukázat všechny') : null),
    seznam]);
  kresli();
}
function pruhyOkruhu(okr) {
  return h('div', { class: 'odpovedi' }, Object.keys(okr).map(function (k) {
    var x = okr[k];
    return h('div', {}, h('div', { class: 'rada mezi male' }, h('span', {}, okruh(k).nazev), h('b', {}, x.s + ' z ' + x.n)),
      h('div', { class: 'pruh' }, h('i', { style: 'width:' + x.s / x.n * 100 + '%' })));
  }));
}

/* ---------- Statistiky ---------- */
function tabulkaTestu(t) {
  return h('div', { class: 'posuv' }, h('table', {}, h('thead', {}, h('tr', {}, ['Test', 'Výsledek', 'Čas'].map(function (x) { return h('th', {}, x); }))),
    h('tbody', {}, t.map(function (x) {
      return h('tr', {}, h('td', {}, h('button', { class: 'odkaz', style: 'padding:0', 'aria-label': 'Rozbor: ' + REZIMY[x.rezim] + ' ' + datum(x.zacatek, true), onclick: function () { vysledek(x, false, true); } }, REZIMY[x.rezim]), h('div', { class: 'tlum male' }, datum(x.zacatek, true))),
        h('td', { class: 'c' }, h('div', {}, x.spravne + ' z ' + x.otazek), x.rezim === 'cviceni' ? null : h('b', { class: x.uspel ? 'dobre-t' : 'spatne-t' }, x.uspel ? '✓ uspěl' : '✗ neuspěl')),
        h('td', { class: 'c' }, doba(x.trvani)));
    }))));
}
function statistiky() {
  var d = S.d, t = d.testy, zk = t.filter(function (x) { return x.rezim !== 'cviceni'; }), dny = {}, celk = { p: 0, t: 0, o: 0 };
  d.aktivita.forEach(function (a) { dny[a.den] = (dny[a.den] || 0) + a.p + a.t + a.o; celk.p += a.p; celk.t += a.t; celk.o += a.o; });
  dny[den(new Date())] = (dny[den(new Date())] || 0) + cas.p + cas.t + cas.o;
  celk.p += cas.p; celk.t += cas.t; celk.o += cas.o;
  var odpovezeno = 0, spravne = 0, okr = {}, tezke = [];
  d.otazky.forEach(function (q) {
    var x = pokrok(q.id), o = okr[q.okruh] = okr[q.okruh] || { n: 0, s: 0 };
    o.n++; if (umim(q.id)) o.s++;
    odpovezeno += x.n || 0; spravne += x.s || 0;
    if (x.n && x.n > (x.s || 0)) tezke.push({ q: q, zle: x.n - (x.s || 0), n: x.n });
  });
  tezke.sort(function (a, b) { return b.zle / b.n - a.zle / a.n || b.zle - a.zle; });
  var serie = 0, dd = new Date();
  if (!dny[den(dd)]) dd.setDate(dd.getDate() - 1);
  while (dny[den(dd)]) { serie++; dd.setDate(dd.getDate() - 1); }
  function c(a, b) { return h('div', {}, h('strong', {}, a), h('span', {}, b)); }
  ukaz('statistiky', [h('h1', {}, 'Vaše výsledky'),
    karta(h('div', { class: 'cisla' }, c(t.length, 'dokončených testů'), c(zk.length ? proc(zk.filter(function (x) { return x.uspel; }).length / zk.length * 100) : '–', 'úspěšných testů'),
      c(odpovezeno ? proc(spravne / odpovezeno * 100) : '–', 'správných odpovědí'), c(doba(celk.p + celk.t + celk.o), 'celkem v aplikaci'), c(serie, 'dnů učení v řadě'))),
    karta(h('h2', {}, 'Úspěšnost testů'), zk.length > 1 ? grafTestu(zk.slice(-30)) : p('Graf se ukáže po druhém testu.', 'tlum')),
    karta(h('h2', {}, 'Naučené otázky podle okruhů'), pruhyOkruhu(okr)),
    karta(h('h2', {}, 'Čas za posledních 14 dní'), grafDnu(dny), p('Procházení ' + doba(celk.p) + ', testy ' + doba(celk.t) + ', ostatní ' + doba(celk.o) + '.', 'tlum')),
    tezke.length ? karta(h('h2', {}, 'V čem nejvíc chybujete'), h('ol', {}, tezke.slice(0, 5).map(function (x) { return h('li', {}, x.q.text + ' ', h('span', { class: 'tlum' }, '(chyba ' + x.zle + '× z ' + x.n + ')')); })),
      h('div', { class: 'rada' }, tl('Procvičit tyto otázky', function () { spust('cviceni', zamichej(tezke.slice(0, 15).map(function (x) { return x.q; })), 0, 0, true); }))) : null,
    karta(h('h2', {}, 'Historie'), t.length ? tabulkaTestu(t.slice().reverse().slice(0, 30)) : p('Zatím žádný dokončený test.', 'tlum'),
      t.length ? h('div', { class: 'rada' }, tl('Stáhnout CSV', stahnout)) : null)]);
}
function grafTestu(t) {
  var W = Math.min(680, Math.max(280, document.documentElement.clientWidth - 74)), H = 210, L = 38, P = 16, B = 26, T = 12, mez = S.verejne.zkouska.uspech;
  function x(i) { return L + (W - L - P) * i / (t.length - 1); }
  function y(v) { return T + (H - T - B) * (1 - v / 100); }
  var tip = h('p', { class: 'tlum tip', role: 'status' }, 'Klepněte na bod pro podrobnosti.');
  var g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'graf', role: 'img', 'aria-label': 'Vývoj úspěšnosti testů v procentech' });
  [0, 50, 100].forEach(function (v) { pridat(g, [svg('line', { x1: L, x2: W - P, y1: y(v), y2: y(v), stroke: 'var(--linka)' }), svg('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, v)]); });
  pridat(g, [svg('line', { x1: L, x2: W - P, y1: y(mez), y2: y(mez), stroke: 'var(--tlum)', 'stroke-dasharray': '5 4' }), svg('text', { x: W - P, y: y(mez) - 6, 'text-anchor': 'end' }, 'hranice úspěchu ' + mez + ' %'),
    svg('polyline', { points: t.map(function (r, i) { return x(i) + ',' + y(r.procent); }).join(' '), fill: 'none', stroke: 'var(--zel)', 'stroke-width': 2 }),
    svg('text', { x: L, y: H - 6 }, datum(t[0].zacatek)), svg('text', { x: W - P, y: H - 6, 'text-anchor': 'end' }, datum(t[t.length - 1].zacatek))]);
  t.forEach(function (r, i) {
    var text = datum(r.zacatek, true) + ': ' + proc(r.procent) + ' (' + r.spravne + ' z ' + r.otazek + '), ' + REZIMY[r.rezim].toLowerCase();
    function f() { tip.textContent = text; }
    var b = svg('g', { style: 'cursor:pointer' }, svg('title', {}, text), svg('circle', { cx: x(i), cy: y(r.procent), r: 14, fill: 'transparent' }), svg('circle', { cx: x(i), cy: y(r.procent), r: 4.5, fill: 'var(--zel)', stroke: 'var(--karta)', 'stroke-width': 2 }));
    b.addEventListener('pointerenter', f); b.addEventListener('click', f);
    g.appendChild(b);
  });
  return h('div', {}, g, tip);
}
function grafDnu(dny) {
  var W = Math.min(680, Math.max(280, document.documentElement.clientWidth - 74)), H = 170, T = 18, B = 26, v = [], max = 600;
  for (var i = 13; i >= 0; i--) { var d = new Date(); d.setDate(d.getDate() - i); v.push({ d: d, s: dny[den(d)] || 0 }); }
  v.forEach(function (x) { max = Math.max(max, x.s); });
  var sir = W / 14, tip = h('p', { class: 'tlum tip', role: 'status' }, 'Klepněte na sloupec pro podrobnosti.');
  var g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'graf', role: 'img', 'aria-label': 'Čas v aplikaci po dnech' }, svg('line', { x1: 0, x2: W, y1: H - B, y2: H - B, stroke: 'var(--linka)' }));
  v.forEach(function (x, i) {
    var vys = x.s ? Math.max(3, (H - T - B) * x.s / max) : 0, text = datum(x.d.getTime()) + ' ' + (x.s ? doba(x.s) : 'bez učení');
    function f() { tip.textContent = text; }
    var r = Math.min(4, vys), a = i * sir + sir * 0.2, b = a + sir * 0.6, dole = H - B, nah = dole - vys;
    var s = svg('g', {}, svg('title', {}, text), svg('rect', { x: i * sir, y: 0, width: sir, height: H, fill: 'transparent' }),
      vys ? svg('path', { d: 'M' + a + ' ' + dole + 'V' + (nah + r) + 'Q' + a + ' ' + nah + ' ' + (a + r) + ' ' + nah + 'H' + (b - r) + 'Q' + b + ' ' + nah + ' ' + b + ' ' + (nah + r) + 'V' + dole + 'Z', fill: 'var(--zel)' }) : null,
      i % 4 === 1 ? svg('text', { x: i * sir + sir / 2, y: H - 6, 'text-anchor': 'middle' }, datum(x.d.getTime())) : null);
    s.addEventListener('pointerenter', f); s.addEventListener('click', f);
    g.appendChild(s);
  });
  return h('div', {}, g, tip);
}
function stahnout() {
  var r = [['Datum', 'Druh', 'Otázek', 'Správně', 'Procent', 'Uspěl', 'Trvání (s)']].concat(S.d.testy.map(function (t) { return [datum(t.zacatek, true), REZIMY[t.rezim], t.otazek, t.spravne, String(t.procent).replace('.', ','), t.uspel ? 'ANO' : 'NE', t.trvani]; }));
  var a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + r.map(function (x) { return x.join(';'); }).join('\r\n')], { type: 'text/csv' })), download: 'lesni-straz-vysledky.csv' });
  document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- Vice ---------- */
function vice() {
  function m(f, a, b) { return h('button', { type: 'button', onclick: f }, h('b', {}, a), h('span', { class: 'tlum' }, b)); }
  ukaz('vice', [h('h1', {}, 'Více'), h('section', { class: 'karta menu', style: 'gap:0;padding:6px 18px' },
    S.d.tahak.length ? m(tahak, 'Tahák', 'Oprávnění, povinnosti a čísla na jedné stránce') : null,
    m(navod, 'Návod a podklady', 'Jak se učit a z jakých předpisů otázky vycházejí'),
    S.verejne.prispevek ? m(prispevek, 'Podpořit aplikaci', 'Dobrovolný příspěvek přes QR kód') : null,
    m(autor, 'O aplikaci a autorovi', 'Kdo ji připravil a jak nakládá s údaji'),
    m(ucet, 'Účet', 'Oslovení, datum zkoušky, odhlášení'),
    S.d.spravce ? m(sprava, 'Přehled pro správce', 'Využití, obtížné otázky a hlášení') : null)]);
}
function zpet() { return h('div', {}, h('button', { class: 'odkaz', onclick: function () { if (S.d) vice(); else vstup(); } }, '← Zpět')); }
function tahak() {
  var sk = {};
  S.d.tahak.forEach(function (t) { (sk[t.skupina] = sk[t.skupina] || []).push(t); });
  ukaz('tahak', [zpet(), h('h1', {}, 'Tahák'), Object.keys(sk).map(function (k) {
    return karta(h('h2', {}, k), sk[k].map(function (t) { return h('div', {}, h('h3', {}, t.pojem), p(t.text), t.zdroj ? p(t.zdroj, 'tlum male') : null); }));
  }), h('div', { class: 'rada netisk' }, tl('Vytisknout tahák', function () { window.print(); }))]);
}
function navod() {
  var pod = S.verejne.podklady;
  ukaz('navod', [zpet(), h('h1', {}, 'Návod a podklady'),
    karta(h('h2', {}, 'Jak se učit'), h('ol', {},
      h('li', {}, 'Dejte si zkušební test a zjistěte, kde máte mezery.'),
      h('li', {}, 'V části Otázky si projděte okruhy se správnými odpověďmi. Zapněte „Skrýt odpovědi“, pokud si chcete nejdřív tipnout.'),
      h('li', {}, 'Každý den spusťte Chytré opakování. Vybírá 15 otázek, nejdřív ty, ve kterých chybujete.'),
      h('li', {}, 'Před zkouškou opakujte zkušební test, dokud několikrát po sobě neuspějete.'))),
    karta(h('h2', {}, 'Test a časové limity'), h('ul', {},
      h('li', {}, 'Správná je vždy jen jedna odpověď. Pořadí odpovědí se míchá.'),
      h('li', {}, 'Ve vlastním testu si nastavíte počet otázek, okruhy, celkový čas i čas na jednu otázku.'),
      h('li', {}, 'Po vypršení celkového času se test sám vyhodnotí. Otázky bez odpovědi se počítají jako chyba.'),
      h('li', {}, 'Rozdělaný test po zavření stránky počká, ale čas běží dál.'),
      h('li', {}, 'Na počítači odpovídejte klávesami 1–4 nebo A–D, šipkami přecházíte mezi otázkami.'))),
    karta(h('h2', {}, 'Statistiky'), p('Otázka je naučená, když na ni odpovíte dvakrát po sobě správně. Po chybě se počítá znovu. Čas se měří, jen když máte aplikaci otevřenou na obrazovce.')),
    karta(h('h2', {}, 'Aplikace na ploše telefonu'), p('Android: v Chromu otevřete nabídku ⋮ a zvolte Přidat na plochu. iPhone: v Safari klepněte na Sdílet a Přidat na plochu.')),
    karta(h('h2', {}, 'Použité podklady'), pod.length ? pod.map(function (x) {
      return h('div', {}, h('h3', {}, x.cislo), p(x.nazev), x.popis ? p(x.popis, 'tlum') : null, x.stav ? p('Stav: ' + x.stav, 'tlum male') : null, x.odkaz ? odkaz(x.odkaz, 'Otevřít znění předpisu') : null);
    }) : p('Podklady zatím nejsou v tabulce vyplněné.', 'tlum'),
      h('p', { class: 'hlas' }, 'Aplikace je neoficiální pomůcka. Rozhoduje aktuální znění předpisů a pokyny úřadu, u kterého zkoušku skládáte.'))]);
}
function autor() {
  var a = S.verejne.autor;
  ukaz('autor', [zpet(), h('h1', {}, 'O aplikaci'),
    a.jmeno || a.text ? karta(h('h2', {}, 'Autor'), a.jmeno ? h('h3', {}, a.jmeno) : null, a.text ? p(a.text) : null,
      h('div', { class: 'rada' }, a.email ? h('a', { href: 'mailto:' + a.email, target: '_blank' }, a.email) : null, a.web ? odkaz(a.web, 'Webové stránky') : null)) : null,
    karta(h('h2', {}, 'Vaše údaje'), p('Ukládáme e-mail, oslovení, datum zkoušky, výsledky testů, pokrok u otázek a čas strávený v aplikaci. Slouží jen k přihlášení a vašim statistikám. Data jsou v Google tabulce správce aplikace.'),
      p('Účet i všechna data můžete kdykoli smazat v části Účet. Aplikace nepoužívá reklamu ani sledování třetích stran.')),
    karta(h('h2', {}, 'Našli jste chybu?'), p('Pod každou otázkou je odkaz „Nahlásit chybu v otázce“. Hlášení uvidí správce aplikace.')),
    S.verejne.prispevek ? h('div', { class: 'rada' }, tl('Podpořit aplikaci', prispevek)) : null]);
}
function bezHacku(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '').replace(/\*/g, '').slice(0, 60); }
function prispevek() {
  var x = S.verejne.prispevek, box = h('div', { class: 'qr' }), info = h('div', {});
  var castka = h('input', { type: 'number', min: 1, max: 100000, step: 1, inputmode: 'numeric', value: x.castky[1] || x.castky[0] || 100, oninput: kresli });
  function kresli() {
    var c = Number(castka.value), ok = c >= 1 && 100000 >= c, k;
    k = 'SPD*1.0*ACC:' + x.iban + (ok ? '*AM:' + c.toFixed(2) : '') + '*CC:CZK' + (x.vs ? '*X-VS:' + x.vs : '') + (x.prijemce ? '*RN:' + bezHacku(x.prijemce).slice(0, 35) : '') + '*MSG:' + bezHacku(x.zprava);
    var q = qrcode(0, 'M');
    q.addData(k); q.make();
    var n = q.getModuleCount(), d = '', r, s;
    for (r = 0; n > r; r++) for (s = 0; n > s; s++) if (q.isDark(r, s)) d += 'M' + s + ' ' + r + 'h1v1h-1z';
    box.textContent = '';
    box.setAttribute('data-spd', k);
    box.appendChild(svg('svg', { viewBox: '-2 -2 ' + (n + 4) + ' ' + (n + 4), role: 'img', 'aria-label': 'QR platba', 'shape-rendering': 'crispEdges' }, svg('path', { d: d, fill: '#000' })));
    info.textContent = '';
    pridat(info, [p('Účet: ' + x.ucet), x.prijemce ? p('Příjemce: ' + x.prijemce) : null, p('Částka: ' + (ok ? c + ' Kč' : 'zadáte v bance')), x.vs ? p('Variabilní symbol: ' + x.vs) : null, p('Zpráva: ' + x.zprava)]);
  }
  ukaz('prispevek', [zpet(), h('h1', {}, 'Podpořit aplikaci'),
    karta(p(x.text || 'Aplikace je zdarma a celá přístupná bez placení. Pokud vám pomohla, můžete dobrovolně přispět na její provoz a aktualizaci otázek.'),
      h('div', { class: 'rada' }, x.castky.map(function (c) { return tl(c + ' Kč', function () { castka.value = c; kresli(); }); })), pole('Částka v Kč', castka),
      box, p('V bankovní aplikaci zvolte platbu přes QR kód a naskenujte ho. Před odesláním zkontrolujte účet i částku.', 'tlum'), info)]);
  kresli();
}
function ucet() {
  var d = S.d, jm = h('input', { maxlength: 40, autocomplete: 'given-name', value: d.prezdivka }), dz = h('input', { type: 'date', value: d.datumZkousky }), stav = h('p', { class: 'tlum', role: 'status' });
  ukaz('ucet', [zpet(), h('h1', {}, 'Účet'),
    karta(p(d.email, 'tlum'), h('div', { class: 'mrizka' }, pole('Jak vás oslovovat', jm), pole('Datum zkoušky', dz)),
      h('div', { class: 'rada' }, tl('Uložit', function (e) {
        var b = e.target; b.disabled = true;
        volej('profil', { prezdivka: jm.value, datumZkousky: dz.value }).then(function (r) { d.prezdivka = r.prezdivka; d.datumZkousky = r.datumZkousky; stav.textContent = 'Uloženo.'; })
          .catch(function (x) { stav.textContent = x.message; }).then(function () { b.disabled = false; });
      }, 'hl')), stav),
    karta(h('div', { class: 'rada' }, tl('Odhlásit se', function () { var x = volej('odhlasit'); odhlasMistne(); vstup(); x.catch(function () {}); }),
      tl('Smazat účet a data', function () {
        var b = this;
        if (!potvrd(b, 'Opravdu smazat? Nelze vrátit zpět.')) return;
        b.disabled = true;
        volej('smazatUcet').then(function () { ['fronta', 'nast', 'email'].forEach(function (k) { pamet.pis(k, null); }); S.neulozene = null; odhlasMistne(); vstup(); })
          .catch(function (x) { stav.textContent = x.message; b.disabled = false; });
      }, 'nebezp')))]);
}
function sprava() {
  ukaz('sprava', [zpet(), h('h1', {}, 'Přehled pro správce'), p('Načítám…', 'tlum')]);
  volej('prehled').then(function (r) {
    if (S.obraz !== 'sprava') return;
    function c(a, b) { return h('div', {}, h('strong', {}, a), h('span', {}, b)); }
    ukaz('sprava', [zpet(), h('h1', {}, 'Přehled pro správce'),
      karta(h('div', { class: 'cisla' }, c(r.uzivatelu, 'uživatelů'), c(r.aktivnich, 'přihlášených za 7 dní'), c(r.testu, 'testů a cvičení'), c(r.zkousek ? proc(r.uspelo / r.zkousek * 100) : '–', 'úspěšných zkoušek'), c(r.emailu, 'e-mailů dnes zbývá'))),
      karta(h('h2', {}, 'Nejobtížnější otázky'), r.tezke.length ? h('ol', {}, r.tezke.map(function (x) { return h('li', {}, x.id + ': ' + x.text + ' ', h('span', { class: 'tlum' }, '(' + x.uspesnost + ' % správně z ' + x.n + ')')); })) : p('Zatím málo odpovědí.', 'tlum')),
      karta(h('h2', {}, 'Nevyřízená hlášení'), r.hlaseni.length ? h('ul', {}, r.hlaseni.map(function (x) { return h('li', {}, h('b', {}, x.id + ': '), x.text); })) : p('Žádná hlášení.', 'tlum'),
        p('Hlášení vyřídíte v listu Hlaseni: do sloupce Vyřízeno napište ANO.', 'tlum'))]);
  }).catch(function (e) { if (S.obraz === 'sprava') $('main').appendChild(p(e.message, 'hlas chyba')); });
}
var OBRAZY = { domu: domu, otazky: otazky, test: test, statistiky: statistiky, vice: vice };

/* ---------- Mereni casu ---------- */
var posledniTik = Date.now(), naposled = Date.now(), aktivni = Date.now();
['pointerdown', 'keydown', 'scroll'].forEach(function (u) { window.addEventListener(u, function () { aktivni = Date.now(); }, { passive: true }); });
setInterval(function () {
  var ted = Date.now(), r = (ted - posledniTik) / 1000;
  posledniTik = ted;
  if (!S.d || document.hidden || r > 10 || ted - aktivni > 180000) return;
  cas[S.obraz === 'otazky' ? 'p' : S.obraz === 'bezi' ? 't' : 'o'] += r;
  if (ted - naposled > 180000) odesliCas();
}, 1000);
document.addEventListener('visibilitychange', function () { if (document.hidden) odesliCas(); });
function odesliCas() {
  var c = { p: Math.round(cas.p), t: Math.round(cas.t), o: Math.round(cas.o) }, v = Object.keys(videne), z = zalozky;
  naposled = Date.now();
  if (!S.d || (5 > c.p + c.t + c.o && !Object.keys(z).length)) return;
  cas = { p: 0, t: 0, o: 0 }; videne = {}; zalozky = {};
  v.forEach(function (id) { (S.d.pokrok[id] = S.d.pokrok[id] || {}).v = 1; });
  var dnes = den(new Date()), a = S.d.aktivita.filter(function (x) { return x.den === dnes; })[0];
  if (!a) { a = { den: dnes, p: 0, t: 0, o: 0 }; S.d.aktivita.push(a); }
  a.p += c.p; a.t += c.t; a.o += c.o;
  volej('pokrok', { cas: c, videne: v, zalozky: z }).catch(function () {
    a.p -= c.p; a.t -= c.t; a.o -= c.o;
    cas.p += c.p; cas.t += c.t; cas.o += c.o;
    v.forEach(function (id) { videne[id] = 1; });
    Object.keys(z).forEach(function (id) { if (!(id in zalozky)) zalozky[id] = z[id]; });
  });
}
document.addEventListener('keydown', function (e) {
  if (S.obraz !== 'bezi' || e.ctrlKey || e.metaKey || e.altKey || /^(TEXTAREA|INPUT)$/.test(e.target.tagName)) return;
  S.klavesa(e);
});

/* ---------- Start ---------- */
function start() {
  S.token = pamet.cti('token') || '';
  volej('verejne').then(function (v) {
    S.verejne = v;
    if (!S.token) return vstup();
    return nacti().catch(function (e) { if (S.token) throw e; });
  }).catch(function (e) { ukaz('chyba', karta(h('h1', {}, 'Aplikaci se nepodařilo načíst'), p(e.message), h('div', { class: 'rada' }, tl('Zkusit znovu', start, 'hl')))); });
}
start();
})();
