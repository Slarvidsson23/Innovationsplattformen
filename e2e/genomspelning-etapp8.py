# Genomspelning: administration av roller, logg över ändringar, gallring och de registrerades rättigheter (demonstrationen).
from playwright.sync_api import sync_playwright, expect
import json
B='http://localhost:4174/#'
errs=[]
def login(p, who): p.select_option('#login', who); p.wait_for_timeout(200)
with sync_playwright() as pw:
    br=pw.chromium.launch(); p=br.new_page(viewport={'width':1280,'height':900}, accept_downloads=True)
    p.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(B+'/'); p.evaluate('localStorage.clear()'); p.reload(); p.wait_for_timeout(300)

    # 1 Bara administratörer ser rollerna
    login(p,'erik'); p.goto(B+'/admin'); p.wait_for_timeout(200); expect(p.locator('h1:has-text("För administratörer")')).to_be_visible()
    login(p,'nora'); p.goto(B+'/admin/roller'); p.wait_for_timeout(300)
    p.fill('.fbar input[type=search]', 'Anna'); p.wait_for_timeout(200)
    p.check('input[aria-label="Mottagning för Anna Berg"]'); p.wait_for_timeout(200)
    expect(p.locator('input[aria-label="Mottagning för Anna Berg"]')).to_be_checked(); print('1 roll given')

    # 2 Anna är nu mottagning och ser Samordning
    login(p,'anna'); p.goto(B+'/idag'); p.wait_for_timeout(200); expect(p.locator('nav.nav a:has-text("Samordning")')).to_be_visible(); print('2 rollen gäller')

    # 3 Loggen visar rollbytet, och registratorn ser loggen men inte rollerna
    login(p,'nora'); p.goto(B+'/admin/logg'); p.wait_for_timeout(300); expect(p.locator('text=Fick rollen mottagning').first).to_be_visible()
    login(p,'elin'); p.goto(B+'/admin'); p.wait_for_timeout(300); expect(p.locator('h1:has-text("Logg över ändringar")')).to_be_visible()
    expect(p.locator('role=tab[name="Roller"]')).to_have_count(0); print('3 logg')

    # 4 Gallring
    login(p,'nora'); p.goto(B+'/admin/gallring'); p.wait_for_timeout(300)
    p.fill('#g-utkastManader', '6'); p.click('button:has-text("Spara reglerna")'); p.wait_for_timeout(200)
    p.click('button:has-text("Gallra nu")'); p.wait_for_timeout(300); expect(p.locator('.toast:has-text("Gallrat")')).to_be_visible(); print('4 gallring')

    # 5 Registerutdrag och borttaget konto
    login(p,'david'); p.goto(B+'/profil'); p.wait_for_timeout(300)
    with p.expect_download() as d: p.click('button:has-text("Ladda ned mina uppgifter")')
    data=json.load(open(d.value.path(), encoding='utf-8')); assert data['profil']['id']=='david' and len(data['behov'])>0
    p.click('button:has-text("Ta bort mitt konto")'); p.fill('#radera','TA BORT'); p.click('button:has-text("Ta bort kontot")'); p.wait_for_timeout(300)
    names=p.evaluate("JSON.parse(localStorage.getItem('innovationsplattformen.db.v1')).people.filter(x=>x.id==='david').map(x=>x.name)")
    assert names==['Borttagen användare'], names; print('5 registerutdrag och borttaget konto')
    print('FEL', errs); br.close()
