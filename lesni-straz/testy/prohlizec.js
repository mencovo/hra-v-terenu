// Projde aplikaci v prohlížeči: node testy/prohlizec.js [složka na snímky]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), a = require('assert'), gas = require('./gas'), data = require('./data');
(async () => {
  const assertCviceni = () => { const r = s.listy.Testy.at(-1); a.equal(r[3], 'cviceni'); a.equal(r[4], 1); };
  const kam = process.argv[2], s = gas(data()), b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'light', reducedMotion: 'reduce' }), p = await ctx.newPage();
  const chyby = [];
  p.on('pageerror', e => chyby.push(e.message));
  await p.exposeFunction('__api', (x, t, d) => s.api(x, t, d));
  await p.addInitScript(() => {
    const mk = (ok, ne) => ({ withSuccessHandler: f => mk(f, ne), withFailureHandler: f => mk(ok, f), api: (x, t, d) => window.__vypadek ? setTimeout(ne, 20) : window.__api(x, t, d).then(ok, ne) });
    window.google = { script: { run: mk() } };
  });
  await p.route('http://app.test/', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(__dirname, '..', 'Index.html'), 'utf8') }));
  const foto = async n => {
    a.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'přetéká: ' + n);
    if (kam) await p.screenshot({ path: path.join(kam, n + '.png') });
  };
  const nav = x => p.locator('.nav button', { hasText: x }).click(), klik = x => p.getByRole('button', { name: x, exact: true }).click();
  await p.goto('http://app.test/');
  await p.getByLabel('Váš e-mail').fill('spravce@test.cz'); await foto('1-vstup'); await klik('Poslat kód');
  await p.getByLabel('Kód').fill(s.posta[0].body.match(/\d{6}/)[0]);
  await p.getByText('Naučeno 0 z').waitFor(); await foto('2-domu');
  await nav('Otázky'); await foto('3-otazky');
  await p.getByRole('button', { name: /Přidat záložku/ }).first().click(); await p.getByText('★ V záložkách').waitFor();
  await p.getByText('Skrýt odpovědi').click(); a.equal(await p.locator('.odp.dobre').count(), 0);
  await nav('Test'); await foto('4-test');
  await klik('Spustit zkušební test');
  const n = await p.locator('.mapa button').count(); a.equal(n, 20);
  const spravna = async () => { const t = await p.locator('.otazka').textContent(), r = s.api('nacti', await p.evaluate(() => JSON.parse(localStorage.ls_token))).data.otazky.find(q => q.text === t); return r.odp[r.s]; };
  for (let i = 0; i < n; i++) {
    const t = await spravna();
    const o = i < 16 ? p.locator('.odp', { has: p.locator('span').getByText(t, { exact: true }) }).first() : p.locator('.odp').filter({ hasNot: p.locator('span').getByText(t, { exact: true }) }).first();
    await o.click();
    if (i === 5) { await foto('5-bezi'); await p.reload(); await p.getByText('Otázka 6 z 20').waitFor(); }
    if (i === n - 1) { await p.evaluate(() => { window.__vypadek = 1; }); await klik('Vyhodnotit'); } else await klik('Další');
  }
  await p.getByText('Uspěli jste').waitFor(); a.equal(await p.locator('.vysl').textContent(), '16 / 20');
  await p.getByText('čeká na připojení').waitFor(); a.equal(s.listy.Testy.length, 1);
  await p.evaluate(() => { window.__vypadek = 0; }); await klik('Zkusit znovu'); await p.getByText('Výsledek je uložený.').waitFor();
  a.deepEqual(s.listy.Testy[1].slice(3, 9), ['zkouska', 20, 16, 0, 80, 'ANO']); await foto('6-vysledek');
  // vlastni test s limitem na otazku vyprsi sam
  await nav('Test'); await p.getByLabel('Počet otázek').fill('2'); await p.getByLabel('Celkový čas').fill('0'); await p.getByLabel('Čas na otázku').fill('1');
  await klik('Spustit vlastní test'); await p.getByText('Tentokrát to nevyšlo').waitFor({ timeout: 8000 }); await p.getByText('Výsledek je uložený.').waitFor();
  // celkovy limit
  await nav('Test'); await p.getByLabel('Celkový čas').fill('1'); await p.getByLabel('Čas na otázku').fill('0'); await p.clock.install(); await klik('Spustit vlastní test');
  await p.clock.runFor(61000); await p.getByText('Čas vypršel').waitFor(); await p.getByText('Výsledek je uložený.').waitFor();
  await nav('Domů'); await p.getByRole('button', { name: 'Chytré opakování' }).click(); await p.keyboard.press('1'); await p.getByText('✓ Správně').waitFor(); await foto('7-cviceni');
  await klik('Ukončit předčasně'); await p.getByRole('button', { name: /Opravdu ukončit/ }).click(); await p.getByText('Výsledek je uložený.').waitFor(); assertCviceni();
  await nav('Statistiky'); await p.getByText('Vývoj').count(); await foto('8-statistiky');
  if (kam) await p.screenshot({ path: path.join(kam, '8b-statistiky.png'), fullPage: true });
  for (const [x, f] of [['Tahák', '9-tahak'], ['Návod a podklady', '10-navod'], ['Podpořit aplikaci', '11-prispevek'], ['O aplikaci a autorovi', '12-autor'], ['Účet', '13-ucet'], ['Přehled pro správce', '14-sprava']]) {
    await nav('Více'); if (f === '9-tahak') await foto('9a-vice'); await p.locator('.menu button', { hasText: x }).click(); await p.waitForTimeout(100); await foto(f);
    if (f === '11-prispevek') { await klik('200 Kč'); a.equal(await p.locator('.qr').getAttribute('data-spd'), 'SPD*1.0*ACC:CZ6508000000192000145399*AM:200.00*CC:CZK*MSG:Prispevek Lesni straz'); if (kam) await p.locator('.qr').screenshot({ path: path.join(kam, 'qr.png') }); }
  }
  await p.emulateMedia({ colorScheme: 'dark' }); await nav('Statistiky'); await foto('15-tmava');
  await p.setViewportSize({ width: 1200, height: 800 }); await nav('Test'); await foto('16-pocitac');
  a.deepEqual(chyby, []);
  await b.close(); console.log('Prohlížeč v pořádku');
})().catch(e => { console.error(e); process.exit(1); });
