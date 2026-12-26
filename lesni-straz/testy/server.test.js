// node --test testy/
const test = require('node:test'), a = require('node:assert'), gas = require('./gas'), data = require('./data');
function prihlas(s, email) {
  a.ok(s.api('kod', '', { email }).ok);
  const kod = s.posta.at(-1).body.match(/\d{6}/)[0], r = s.api('prihlasit', '', { email, kod });
  a.ok(r.ok, r.chyba);
  return r.data.token;
}
test('přihlášení: špatný kód, omezení pokusů, jednorázovost', () => {
  const s = gas(data());
  s.api('kod', '', { email: 'A@Test.cz ' });
  const kod = s.posta[0].body.match(/\d{6}/)[0], spatny = kod === '111111' ? '222222' : '111111';
  a.match(s.api('kod', '', { email: 'a@test.cz' }).chyba, /za minutu/);
  for (let i = 0; i < 4; i++) a.match(s.api('prihlasit', '', { email: 'a@test.cz', kod: spatny }).chyba, /nesouhlasí/);
  a.match(s.api('prihlasit', '', { email: 'a@test.cz', kod: spatny }).chyba, /Pětkrát/);
  a.equal(s.api('prihlasit', '', { email: 'a@test.cz', kod }).ok, false);
  const t = prihlas(s, 'b@test.cz');
  a.equal(s.api('prihlasit', '', { email: 'b@test.cz', kod: s.posta.at(-1).body.match(/\d{6}/)[0] }).ok, false);
  a.ok(s.api('nacti', t).ok);
  a.ok(!JSON.stringify(s.listy.Relace).includes(t), 'token se neukládá');
  s.api('odhlasit', t);
  a.ok(s.api('nacti', t).odhlasen);
});
test('bez přihlášení nejde nic, povolené e-maily platí', () => {
  const s = gas(data({ POVOLENE_EMAILY: '@obec.cz; x@test.cz' }));
  for (const k of ['nacti', 'ulozTest', 'prehled', 'smazatUcet', 'constructor']) a.ok(s.api(k, 'f'.repeat(64), {}).odhlasen);
  a.ok(!s.api('kod', '', { email: 'a@test.cz' }).ok);
  a.ok(!s.api('kod', '', { email: 'a@jinaobec.cz' }).ok);
  a.ok(s.api('kod', '', { email: 'a@obec.cz' }).ok);
});
test('výsledek testu počítá server a uloží se jen jednou', () => {
  const s = gas(data()), t = prihlas(s, 'a@test.cz'), d = s.api('nacti', t).data, q = d.otazky.slice(0, 4);
  const test1 = { id: 'abcdefgh12', rezim: 'zkouska', zacatek: Date.now() - 5000, trvani: 5, odpovedi: q.map((x, i) => [x.id, i < 3 ? x.s : '', 1]).concat([[q[0].id, q[0].s, 1], ['neni', 'A', 1]]) };
  const r = s.api('ulozTest', t, test1).data;
  a.deepEqual([r.test.otazek, r.test.spravne, r.test.prazdne, r.test.procent, r.test.uspel], [4, 3, 1, 75, true]);
  s.api('ulozTest', t, test1);
  a.equal(s.listy.Testy.length, 2);
  a.deepEqual(r.pokrok[q[0].id], { v: 1, n: 1, s: 1, r: 1 });
  a.equal(s.api('nacti', t).data.testy.length, 1);
});
test('čas, záložky, vzorce, hlášení a smazání účtu', () => {
  const s = gas(data()), t = prihlas(s, 'a@test.cz'), t2 = prihlas(s, 'b@test.cz'), id = s.api('nacti', t).data.otazky[0].id;
  s.api('pokrok', t, { cas: { p: 30, t: 1e9, o: -5 }, videne: [id, '__proto__'], zalozky: { [id]: 1, zla: 1 } });
  s.api('pokrok', t, { cas: { p: 12 } });
  const d = s.api('nacti', t).data;
  a.deepEqual(d.aktivita.map(x => [x.p, x.t, x.o]), [[42, 900, 0]]);
  a.deepEqual(d.pokrok, { [id]: { v: 1, z: 1 } });
  s.api('profil', t, { prezdivka: '=1+1', datumZkousky: '2027-03-01' });
  a.equal(s.listy.Uzivatele[1][1], "'=1+1");
  s.api('nahlasit', t, { id, text: 'chyba' });
  a.ok(s.api('smazatUcet', t).ok);
  a.ok(!JSON.stringify(s.listy).includes('a@test.cz'));
  a.ok(s.api('nacti', t).odhlasen);
  a.ok(s.api('nacti', t2).ok);
});
test('přehled jen pro správce', () => {
  const s = gas(data());
  a.ok(!s.api('prehled', prihlas(s, 'a@test.cz')).ok);
  a.equal(s.api('prehled', prihlas(s, 'spravce@test.cz')).data.uzivatelu, 2);
});
test('číslo účtu na IBAN', () => {
  const { g } = gas(data());
  a.equal(g.iban_('19-2000145399/0800'), 'CZ6508000000192000145399');
  a.equal(g.iban_('CZ65 0800 0000 1920 0014 5399'), 'CZ6508000000192000145399');
  a.equal(g.iban_('19-2000145398/0800'), '');
  a.equal(g.iban_('CZ6608000000192000145399'), '');
});
