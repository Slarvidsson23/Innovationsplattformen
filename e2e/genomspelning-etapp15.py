# Genomspelning etapp 15: samordning över tid. Koppla ihop liknande behov, portföljgenomgång med beslut och skäl,
# besked till den som äger behovet, och påminnelse i Idag när något ska prövas igen.
# Kör mot `npx vite preview --port 4174`.
import os, glob
from playwright.sync_api import sync_playwright, expect
B='http://localhost:4174/#'
errs=[]
def login(p, who): p.select_option('#login', who); p.wait_for_timeout(200)
with sync_playwright() as pw:
    br=pw.chromium.launch(); p=br.new_page(viewport={'width':1280,'height':900})
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(B+'/'); p.evaluate('localStorage.clear(); sessionStorage.clear()'); p.goto(B+'/'); p.wait_for_timeout(400)

    # 0 Huvudfilen är under byggverktygets gräns
    big=max(os.path.getsize(f) for f in glob.glob('dist/assets/index-*.js'))
    assert big < 500_000, big; print('0 huvudfil', big)

    # 1 Idag påminner stödteamet om det som ska prövas igen
    login(p,'nora'); p.goto(B+'/idag'); p.wait_for_timeout(500)
    expect(p.locator('main a[href="#/samordning/portfolj"]').first).to_be_attached()
    print('1 påminnelse i Idag')

    # 2 Portföljen: gruppen står först och ska prövas igen
    p.goto(B+'/samordning/portfolj'); p.wait_for_timeout(800)
    expect(p.locator('[role=tab]:has-text("Portfölj") .badge')).to_have_text('1')
    first=p.locator('.portfolio-row').first
    expect(first).to_have_attribute('data-item', 'grupp-besok'); expect(first).to_contain_text('Dags att pröva igen')
    print('2 gruppen först')

    # 3 Väntan kräver skäl; sparas med besked
    first.locator('button:has-text("Vänta")').click()
    p.click('button:has-text("Spara och ge besked")'); p.wait_for_timeout(200)
    expect(p.locator('.portfolio-save [role=alert]')).to_be_visible()
    first.locator('input[id$="-skal"]').fill('Tidboken får en ny version i mars, då kan ombokningen testas.')
    p.fill('#genomgang-not', 'Decembergenomgång')
    p.click('button:has-text("Spara och ge besked")'); p.wait_for_timeout(400)
    expect(p.locator('[role=tab]:has-text("Portfölj") .badge')).to_have_count(0)
    expect(p.locator('details:has-text("Decembergenomgång")')).to_be_visible()
    print('3 genomgång sparad')

    # 4 Koppla ihop ett förslag
    sug=p.locator('.link-suggestion').first
    if sug.count():
        sug.locator('button:has-text("Koppla ihop")').click(); p.wait_for_timeout(400)
        assert p.locator('[data-group]').count() >= 2, 'ingen ny grupp'
    print('4 kopplade ihop')

    # 5 Den som äger behovet ser beslutet och får notis
    login(p,'helena'); p.goto(B+'/behov/behov-kallelser'); p.wait_for_timeout(600)
    p.click('role=tab[name="Allt i behovet"]'); p.wait_for_timeout(300)
    box=p.locator('#samordning-behov'); expect(box).to_contain_text('Väntar, prövas igen'); expect(box).to_contain_text('Tidboken får en ny version')
    expect(box).to_contain_text('Tillgänglighet: missade och ombokade besök')
    p.goto(B+'/inkorg'); p.wait_for_timeout(400)
    expect(p.locator('main')).to_contain_text('Portföljgenomgången')
    print('5 behovsägaren ser beslutet')

    # 6 Bara stödteamet ser portföljen
    p.goto(B+'/samordning/portfolj'); p.wait_for_timeout(300)
    assert p.locator('#portfolj').count()==0
    print('6 åtkomst')

    assert not errs, errs
    print('KLART etapp 15')
    br.close()
