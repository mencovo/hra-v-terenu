# Hra v terénu – verze pro GitHub Pages

Obrazovka hráče běží na GitHub Pages. Data, logika hry a administrace zůstávají v Google tabulce a Apps Scriptu.
Google verze (`…/exec?hra=KOD`) funguje dál beze změny. Obě verze používají stejné hry, týmy i log.

**Výhody GitHub verze**
- bez pruhu „Tato aplikace byla vytvořena uživatelem Google Apps Scriptu“,
- rychlejší načtení (aplikace se ukládá do telefonu),
- instalace na plochu jako aplikace: vlastní ikona, celá obrazovka,
- GPS a kompas běží přímo, ne v rámci (iframe) Googlu.

## Obsah

| Soubor | Co to je |
|---|---|
| `index.html` | Obrazovka hráče (stejná jako v Apps Scriptu) |
| `config.js` | **Adresa serveru** – webové aplikace Apps Scriptu (končí `/exec`) |
| `manifest.webmanifest` | Informace pro instalaci na plochu |
| `sw.js` | Ukládání aplikace do telefonu pro rychlé spuštění |
| `ikona-*.png` | Ikony aplikace |

## Zprovoznění (jednou)

1. Založte si účet na **github.com** (zdarma).
2. Vpravo nahoře **+ → New repository**. Název např. `hra-v-terenu`, zvolte **Public** a klikněte na **Create repository**.
3. Na stránce repozitáře klikněte na **uploading an existing file** (nebo **Add file → Upload files**). Přetáhněte **všechny soubory z této složky** a dole klikněte na **Commit changes**.
4. **Settings → Pages**: v *Build and deployment* zvolte **Source: Deploy from a branch**, **Branch: main**, složka **/ (root)** a dejte **Save**.
5. Za 1–2 minuty bude stránka na adrese `https://VAS-UZIVATEL.github.io/hra-v-terenu/` (ukáže se nahoře v Settings → Pages).
6. Hra: `https://VAS-UZIVATEL.github.io/hra-v-terenu/?hra=KODHRY`, test bez GPS: `…/?hra=KODHRY&test=TESTOVACI_KLIC`.
7. V tabulce: **Hra v terénu → Nastavení → Nastavit adresu GitHub verze**. Vložte adresu z bodu 5 a odkazy na GitHub verzi se pak ukážou v **Zobrazit odkazy**.

## Aktualizace

- **Změna otázek a nastavení** v tabulce se projeví hned v obou verzích.
- **Nový Code.gs**: stačí v Apps Scriptu dát *Nasadit → Spravovat implementace → Nová verze*. Adresa zůstane stejná a GitHub se nemění.
- **Nový Index.html**: nahrajte ho do Apps Scriptu (soubor `Index`) a zároveň nový `index.html` z balíčku na GitHub (**Add file → Upload files**, stejný název = přepíše se). Telefony si novou verzi stáhnou při příštím otevření.
- `config.js` měňte jen tehdy, když v Apps Scriptu vytvoříte **novou implementaci** (jiná adresa /exec), nebo když zavedete **soukromou adresu administrace** (`HRA_ADMIN`).
- **Admin.html** se mění jen v Apps Scriptu. Na GitHubu je `admin.html` jen spouštěč s ikonou, ten se neaktualizuje.

## Instalace na plochu

- **Android (Chrome):** otevřete odkaz na hru a dejte ⋮ → **Instalovat aplikaci** (nebo **Přidat na plochu**).
- **iPhone (Safari):** **Sdílet → Přidat na plochu**.
- **Ikona podle tématu hry:** v nastavení hry vyplňte `Ikona` (prvouka, matematika, skauti, vlastiveda, advent). Ikona na ploše otevře naposledy hranou hru. Hra bez tématu dostane obecnou ikonu kompasu.
- **Administrace:** otevřete `https://VAS-UZIVATEL.github.io/hra-v-terenu/admin.html` a nainstalujte ji stejně. Ikona s grafem otevře administraci na Googlu.

### Nové téma ikony

1. Do `config.js` do `window.IKONY_TEMAT` přidejte řádek `tema: 'Krátký název',`.
2. Do složky `ikony/` nahrajte `tema-180.png`, `tema-192.png`, `tema-512.png` a `tema-maskable-512.png`.
3. Do složky `hry/` nahrajte `tema.webmanifest` (zkopírujte `skauti.webmanifest` a přepište téma, názvy a barvu).
4. V nastavení hry vyplňte `Ikona` = `tema`.

Kódy her do repozitáře nepatří – je veřejný.

## Poznámky

- Repozitář je veřejný, ale obsahuje jen vzhled aplikace. Otázky, týmy a výsledky jsou dál jen ve vaší Google tabulce.
- Klíč Mapy.com posílá server, v repozitáři není. Na developer.mapy.com si ho můžete omezit na doménu `VAS-UZIVATEL.github.io` (a `script.googleusercontent.com` pro Google verzi).
- Administrace zůstává na Google adrese `…/exec?admin`.
