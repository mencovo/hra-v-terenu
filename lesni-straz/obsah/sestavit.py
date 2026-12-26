"""Z otazky.txt a tahak.txt sestaví tabulka.json a Lesni-straz.xlsx.
Volitelně ověří citace: python3 obsah/sestavit.py <složka s textovým zněním předpisů>"""
import json, os, random, re, sys
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation
Z = os.path.dirname(os.path.abspath(__file__)); K = os.path.dirname(Z)
P = {'LZ': ('lesního zákona č. 289/1995 Sb.', '289'), 'V': ('vyhlášky č. 101/1996 Sb.', '101'), 'PZ': ('zákona č. 250/2016 Sb., o odpovědnosti za přestupky', '250'),
     'TZ': ('trestního zákoníku č. 40/2009 Sb.', '40'), 'TR': ('trestního řádu č. 141/1961 Sb.', '141')}
cisti = lambda s: re.sub(r'\s+', ' ', s).strip()

def paragrafy(cesta):
    out, k = {}, None
    for r in open(cesta, encoding='utf8'):
        m = re.match(r'^§ (\d+[a-z]*)(?=\s|$)', r)
        if m: k = m.group(1); out[k] = ''
        if k: out[k] += ' ' + r
    return {a: cisti(b) for a, b in out.items()}

otazky, okruh, q = [], None, None
for r in open(os.path.join(Z, 'otazky.txt'), encoding='utf8'):
    r = r.strip()
    if not r or r[0] == '#': continue
    if r.startswith('== '): okruh = r[3:]; continue
    t, v = r[0], r[2:].strip()
    if t == '?': q = {'okruh': okruh, 'text': v, 'dobre': None, 'zle': [], 'pozn': ''}; otazky.append(q)
    elif t == '+': assert q['dobre'] is None, v; q['dobre'] = v
    elif t == '-': q['zle'].append(v)
    elif t == '@': q['zdroj'] = [x.strip() for x in v.split('|')]
    elif t == '*': q['pozn'] = v
    else: raise SystemExit('Neznámý řádek: ' + r)
assert len({q['text'] for q in otazky}) == len(otazky), 'opakovaná otázka'
for q in otazky: assert q['dobre'] and len(q['zle']) == 2 and len({q['dobre'], *q['zle']}) == 3 and len(q['zdroj']) == 3, q['text']

if len(sys.argv) > 1:
    chyby = 0
    for q in otazky:
        p, par, cit = q['zdroj']
        c = re.match(r'§ (\d+[a-z]*)', par).group(1)
        for pre in 'zvn':
            f = os.path.join(sys.argv[1], pre + P[p][1] + '.txt')
            if os.path.exists(f) and cisti(cit) not in paragrafy(f).get(c, ''):
                chyby += 1; print('NESEDÍ', os.path.basename(f), par, '|', cit)
    print('Ověřeno citací:', len(otazky), 'chyb:', chyby)
    if chyby: sys.exit(1)

nah, cislo, radky, poradi = random.Random(289), {}, [], {}
for q in otazky:
    o = q['okruh']; cislo[o] = cislo.get(o, 0) + 1
    if not poradi.get(o): poradi[o] = nah.sample('ABC', 3)
    s = poradi[o].pop(); zle = nah.sample(q['zle'], 2)
    odp = {p: (q['dobre'] if p == s else zle.pop()) for p in 'ABC'}
    p, par, cit = q['zdroj']
    vysv = (q['pozn'] + ' ' if q['pozn'] else '') + 'Předpis říká: „' + cit.rstrip('.,;') + '“.'
    radky.append(['%s%03d' % (o, cislo[o]), 'ANO', o, q['text'], odp['A'], odp['B'], odp['C'], '', s, vysv, par + ' ' + P[p][0], '', ''])
Z27 = 'Znění účinné k 26. 12. 2026. '
T = {
 'Otazky': [['ID', 'Aktivní', 'Okruh', 'Otázka', 'A', 'B', 'C', 'D', 'Správně', 'Vysvětlení', 'Zdroj', 'Nemíchat', 'Poznámka']] + radky,
 'Okruhy': [['Kód', 'Název', 'Počet ve zkoušce', 'Popis'], ['LZ', 'Lesní zákon a lesní stráž', 10, 'Lesní zákon a vyhláška č. 101/1996 Sb.'], ['PR', 'Přestupky', 5, 'Zákon č. 250/2016 Sb.'], ['TR', 'Trestní předpisy', 5, 'Trestní zákoník a trestní řád']],
 'Nastaveni': [['Klíč', 'Hodnota', 'Popis'],
  ['NAZEV', 'Lesní stráž – příprava na zkoušku', 'Název aplikace'],
  ['SPRAVCI', '', 'E-maily správců oddělené čárkou. Uvidí v aplikaci přehled využití a hlášení chyb.'],
  ['POVOLENE_EMAILY', '', 'Prázdné = přihlásí se kdokoli. Jinak seznam e-mailů, celou doménu povolíte zápisem @obec.cz.'],
  ['PRIHLASENI_DNI', 60, 'Kolik dní zůstane uživatel přihlášený'],
  ['ZKOUSKA_USPECH', 75, 'Kolik procent stačí k úspěchu. Vyhláška: 15 z 20, tedy 75 %.'],
  ['ZKOUSKA_MINUT', 0, 'Časový limit zkušebního testu v minutách. Vyhláška limit neurčuje, 0 = bez limitu.'],
  ['AUTOR_JMENO', '', 'Jméno autora na stránce O aplikaci'],
  ['AUTOR_TEXT', '', 'Pár vět o autorovi'],
  ['AUTOR_EMAIL', '', 'Veřejný kontaktní e-mail (nepovinné)'],
  ['AUTOR_WEB', '', 'Odkaz na web začínající https:// (nepovinné)'],
  ['PRISPEVEK_UCET', '', 'Číslo účtu (123456789/0800) nebo IBAN. Prázdné = stránka s příspěvkem se nezobrazí.'],
  ['PRISPEVEK_PRIJEMCE', '', 'Jméno příjemce v QR platbě (nepovinné)'],
  ['PRISPEVEK_ZPRAVA', 'Prispevek Lesni straz', 'Zpráva pro příjemce'],
  ['PRISPEVEK_VS', '', 'Variabilní symbol (nepovinné)'],
  ['PRISPEVEK_CASTKY', '50;100;200', 'Nabízené částky oddělené středníkem'],
  ['PRISPEVEK_TEXT', '', 'Vlastní text nad QR kódem (nepovinné)']],
 'Tahak': [['Skupina', 'Pojem', 'Text', 'Zdroj']] + [r.rstrip('\n').split('|') for r in open(os.path.join(Z, 'tahak.txt'), encoding='utf8') if r.strip()],
 'Podklady': [['Předpis', 'Název', 'K čemu slouží', 'Odkaz', 'Stav znění'],
  ['Zákon č. 289/1995 Sb.', 'Lesní zákon', 'Užívání lesů, zákazy, ustanovení, práva a povinnosti lesní stráže, přestupky v lese.', 'https://www.zakonyprolidi.cz/cs/1995-289', Z27 + 'Použité citace jsou i ve znění od 1. 1. 2027.'],
  ['Vyhláška č. 101/1996 Sb.', 'Podrobnosti o opatřeních k ochraně lesa a vzor služebního odznaku a průkazu lesní stráže', 'Předpoklady pro funkci, průběh zkoušky, kalamitní škůdci.', 'https://www.zakonyprolidi.cz/cs/1996-101', Z27.strip()],
  ['Zákon č. 250/2016 Sb.', 'Zákon o odpovědnosti za přestupky a řízení o nich', 'Zavinění, tresty, příkaz na místě, řízení o přestupku.', 'https://www.zakonyprolidi.cz/cs/2016-250', Z27.strip()],
  ['Zákon č. 40/2009 Sb.', 'Trestní zákoník', 'Úřední osoba, nutná obrana, krajní nouze, vybrané trestné činy.', 'https://www.zakonyprolidi.cz/cs/2009-40', Z27.strip()],
  ['Zákon č. 141/1961 Sb.', 'Trestní řád', 'Omezení osobní svobody přistiženého pachatele, oznamování, svědectví.', 'https://www.zakonyprolidi.cz/cs/1961-141', Z27 + 'Použité citace jsou i ve znění od 1. 1. 2027.']],
}
assert all(len(r) == 4 for r in T['Tahak'])
json.dump(T, open(os.path.join(K, 'tabulka.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
SIRKY = {'Otazky': [9, 9, 8, 60, 38, 38, 38, 20, 9, 70, 42, 10, 30], 'Okruhy': [8, 28, 18, 45], 'Nastaveni': [24, 42, 80], 'Tahak': [32, 32, 80, 50], 'Podklady': [26, 48, 60, 46, 50]}
w = Workbook(); w.remove(w.active)
for n in ['Nastaveni', 'Otazky', 'Okruhy', 'Tahak', 'Podklady']:
    l = w.create_sheet(n)
    for r in T[n]: l.append(r)
    for i, s in enumerate(SIRKY[n]): l.column_dimensions[chr(65 + i)].width = s
    for c in l[1]: c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor='1F6240')
    for r in l.iter_rows(min_row=2):
        for c in r: c.alignment = Alignment(wrap_text=True, vertical='top')
    l.freeze_panes = 'A2'
l = w['Otazky']
for obl, sez in [('B2:B1000', '"ANO,NE"'), ('I2:I1000', '"A,B,C,D"'), ('L2:L1000', '"ANO,NE"')]:
    d = DataValidation(type='list', formula1=sez, allow_blank=True); l.add_data_validation(d); d.add(obl)
w.save(os.path.join(K, 'Lesni-straz.xlsx'))
print(cislo, 'otázek celkem', len(radky), {p: sum(r[8] == p for r in radky) for p in 'ABC'})
