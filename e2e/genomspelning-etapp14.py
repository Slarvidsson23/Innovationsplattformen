# Genomspelning etapp 14: navigationen. Ordnat sidhuvud, tillbaka till samma höjd, flytande undermenyer,
# info vid muspekaren på processen, Metodbanken nära, fler verktyg, moderering av nya konton och fler administratörer.
# Kör mot `npx vite preview --port 4174`.
from playwright.sync_api import sync_playwright, expect
B='http://localhost:4174/#'
errs=[]
def login(p, who): p.select_option('#login', who); p.wait_for_timeout(200)
with sync_playwright() as pw:
    br=pw.chromium.launch(); p=br.new_page(viewport={'width':1280,'height':900})
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(B+'/'); p.evaluate('localStorage.clear(); sessionStorage.clear()'); p.goto(B+'/'); p.wait_for_timeout(400)

    # 1 Sidhuvudet: märke, meny, användare på en rad. Rollväljaren ligger i demobandet, inte i menyn.
    brand=p.locator('.topbar .brand').bounding_box(); navb=p.locator('.topbar nav').first.bounding_box()
    assert brand['x'] < navb['x'], 'märket ska stå först'
    assert p.locator('.topbar #login').count()==0 and p.locator('.demo-band #login').count()==1, 'rollväljaren ska ligga i demobandet'
    assert p.locator('.topbar').bounding_box()['height'] < 90, 'sidhuvudet ska vara en rad'
    print('1 sidhuvud')

    # 2 Metodbanken nås från menyn och startsidan
    expect(p.locator('.topbar a:has-text("Metodbanken")').first).to_be_visible()
    p.locator('.topbar a:has-text("Metodbanken")').first.click(); p.wait_for_timeout(400)
    assert '/metoder' in p.url; expect(p.locator('h1')).to_contain_text('Metoder')
    print('2 metodbanken')

    # 3 Info vid muspekaren på processen
    login(p,'sara'); p.goto(B+'/process'); p.wait_for_timeout(500)
    host=p.locator('.ptip-host').first; host.hover(); p.wait_for_timeout(250)
    tip=host.locator('[role=tooltip]'); expect(tip).to_be_visible(); assert 'Leder' in tip.inner_text() or 'Klart när' in tip.inner_text(), tip.inner_text()
    print('3 info på processen')

    # 4 Tillbaka hamnar på samma höjd
    p.goto(B+'/metoder'); p.wait_for_timeout(500)
    p.mouse.wheel(0, 1400); p.wait_for_timeout(400)
    y=p.evaluate('scrollY'); assert y>600, y
    card=p.locator('main a[href*="#/metod"]').filter(has=p.locator(':scope')).nth(0)
    links=p.locator('main a[href^="#/metod/"]')
    # klicka på en länk som syns i fönstret
    idx=next(i for i in range(links.count()) if 0 < links.nth(i).bounding_box()['y'] < 850)
    links.nth(idx).click(); p.wait_for_timeout(500)
    assert p.evaluate('scrollY') < 50, 'ny sida ska börja överst'
    p.locator('.back-btn').first.click(); p.wait_for_timeout(700)
    y2=p.evaluate('scrollY'); assert abs(y2-y) < 40, (y, y2)
    p.go_forward(); p.wait_for_timeout(400); p.go_back(); p.wait_for_timeout(700)
    assert abs(p.evaluate('scrollY')-y) < 40, 'webbläsarens bakåt ska också minnas höjden'
    print('4 tillbaka till samma höjd', y, y2)

    # 5 Undermenyn flyter med
    p.goto(B+'/kurser'); p.wait_for_timeout(400); p.mouse.wheel(0, 1600); p.wait_for_timeout(300)
    sub=p.locator('.subnav').first; bb=sub.bounding_box(); top=p.locator('.topbar').bounding_box()
    assert top['y'] == 0 and abs(bb['y'] - top['height']) <= 2, (top, bb)
    p.goto(B+'/oversikt'); p.wait_for_timeout(500); p.mouse.wheel(0, 1600); p.wait_for_timeout(300)
    bb=p.locator('main .subnav').first.bounding_box(); assert abs(bb['y'] - top['height']) <= 2, bb
    print('5 undermenyn lägger sig under sidhuvudet')

    # 6 Fler verktyg: beslutsmatris räknar och sorterar
    p.goto(B+'/verktyg'); p.wait_for_timeout(400)
    for name in ['Testplan', 'Empatikarta', 'Beslutsmatris', 'Riskanalys', 'Kommunikationsplan', 'Workshopplan', 'Drivkraftsdiagram']:
        expect(p.locator(f'main :text("{name}")').first).to_be_visible()
    p.goto(B+'/verktyg/beslutsmatris'); p.wait_for_timeout(400)
    expect(p.locator('.matrix-top, .tool-visual').first).to_be_attached()
    for tid in ['testplan','empatikarta','riskanalys','kommunikationsplan','workshop','drivkraft']:
        p.goto(B+f'/verktyg/{tid}'); p.wait_for_timeout(250); expect(p.locator('h1')).to_be_visible()
    print('6 fler verktyg')

    # 7 Nya konton: administratören ser kön, godkänner och ändrar regeln
    login(p,'nora'); p.goto(B+'/admin/registreringar'); p.wait_for_timeout(500)
    expect(p.locator('h1')).to_contain_text('Nya konton')
    expect(p.locator('[role=tab] .count-badge')).to_have_text('3')
    card=p.locator('[data-reg="reg-konsult"]'); card.locator('input').fill('Konsult i Digital ombokning')
    card.locator('button:has-text("Godkänn")').click(); p.wait_for_timeout(300)
    expect(p.locator('[data-reg="reg-konsult"]')).to_have_count(0)
    expect(p.locator('text=Konsult i Digital ombokning')).to_be_visible()
    p.locator('[data-reg="reg-privat"] button:has-text("Neka")').click(); p.wait_for_timeout(300)
    expect(p.locator('[role=tab] .count-badge')).to_have_text('1')
    p.check('input[name=signup-mode][value=alla_granskas]'); p.click('button:has-text("Spara regeln")'); p.wait_for_timeout(300)
    p.goto(B+'/admin/logg'); p.wait_for_timeout(400); expect(p.locator('main')).to_contain_text('Kontot godkändes')
    print('7 moderering')

    # 8 Fler administratörer, men aldrig noll
    p.goto(B+'/admin/roller'); p.wait_for_timeout(400)
    own=p.locator('input[aria-label="Administratör för Nora Lind"]'); assert own.is_disabled(), 'sista administratören ska inte kunna tas bort'
    p.fill('main input[type=search]', 'Erik'); p.wait_for_timeout(300)
    box=p.locator('input[aria-label^="Administratör för Erik"]').first; box.check(); p.wait_for_timeout(300)
    assert box.is_checked()
    p.fill('main input[type=search]', 'Nora'); p.wait_for_timeout(300)
    assert not p.locator('input[aria-label="Administratör för Nora Lind"]').is_disabled(), 'med två administratörer går det att ta bort en'
    print('8 fler administratörer')

    # 9 Mobil: inget spill i sidhuvudet
    m=br.new_page(viewport={'width':390,'height':844}); m.goto(B+'/'); m.wait_for_timeout(400)
    assert m.evaluate('document.documentElement.scrollWidth') <= 391, 'spill på mobil'
    print('9 mobil')

    assert not errs, errs
    print('KLART etapp 14')
    br.close()
