# Genomspelning: diarium, verifierade fall, påminnelser, licens och öppet API i demonstrationen.
# Inloggning och delad data kräver Supabase och testas med supabase/tests/rls.test.mjs.
from playwright.sync_api import sync_playwright, expect
B='http://localhost:4174/#'
errs=[]
def login(p, who): p.select_option('#login', who); p.wait_for_timeout(200)
with sync_playwright() as pw:
    br=pw.chromium.launch(); p=br.new_page(viewport={'width':1280,'height':900})
    p.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(B+'/'); p.evaluate('localStorage.clear()'); p.reload(); p.wait_for_timeout(300)

    # 1 Inskick ger diarienummer i kvittensen
    login(p,'david'); p.goto(B+'/guide?ny=1'); p.wait_for_timeout(200)
    for t in ['Patienter som ringer om provsvar','De ringer flera gånger','Många samtal','Inget','Färre samtal','Var börjar vi?']:
        p.fill('textarea', t); p.click('button:has-text("Nästa fråga"), button:has-text("Visa mitt utkast")'); p.wait_for_timeout(120)
    p.click('button:has-text("Be om besked från stödet")'); p.wait_for_timeout(300)
    k=p.locator('#kontroll')
    if k.locator('button:has-text("Övrigt")').count(): k.locator('button:has-text("Övrigt")').click()
    p.click('button:has-text("Skicka till mottagningen")'); p.wait_for_timeout(300)
    dnr=p.locator('dt:has-text("Diarienummer") + dd').inner_text(); assert dnr.startswith('IP'), dnr
    expect(p.locator('text=kan bli en allmän handling')).to_be_visible(); print('1 diarienummer', dnr)

    # 2 Registrator ser diariet och kan exportera
    login(p,'elin'); p.goto(B+'/diarium'); p.wait_for_timeout(300)
    expect(p.locator(f'td:has-text("{dnr}")').first).to_be_visible()
    with p.expect_download() as d: p.click('button:has-text("Exportera för diariet")')
    assert d.value.suggested_filename=='arendeforteckning.csv'; print('2 diarium och export')
    login(p,'david'); p.goto(B+'/diarium'); p.wait_for_timeout(200); expect(p.locator('text=För registrator, stödteam och ledning')).to_be_visible()

    # 3 Verifierat fall: Erik begär granskning, granskarna godkänner
    login(p,'erik'); p.goto(B+'/fall/behov-bibliotek'); p.wait_for_timeout(300)
    p.click('button:has-text("Be verksamheten granska fallet")'); p.wait_for_timeout(300)
    expect(p.locator('text=Granskas').first).to_be_visible()
    reviewers=p.evaluate("JSON.parse(localStorage.getItem('innovationsplattformen.db.v1')).needs.find(n=>n.id==='behov-bibliotek').caseInfo.review.reviewers")
    for r in reviewers:
        login(p, r); p.goto(B+'/fall/behov-bibliotek'); p.wait_for_timeout(300)
        for l in ['Fakta i fallet stämmer','Texten saknar person- och patientuppgifter','Fallet får publiceras som öppna data (CC0)']: p.check(f'text={l}')
        p.click('button:has-text("Godkänn fallet")'); p.wait_for_timeout(300)
    expect(p.locator('.chip:has-text("Verifierat fall")').first).to_be_visible(); print('3 verifierat fall')
    login(p,'elin'); p.goto(B+'/diarium'); p.wait_for_timeout(300); expect(p.locator('td:has-text("Verifierat fall")').first).to_be_visible(); print('4 verifiering diarieförd')

    # 5 Påminnelser i Idag
    login(p,'erik'); p.goto(B+'/idag'); p.wait_for_timeout(300)
    # Med många behov samlas de automatiska påminnelserna på en rad som leder till Påminnelser.
    expect(p.locator('section[aria-labelledby="nytt"] .reminder-group')).to_contain_text('påminnelser om sådant som passerat sitt datum')
    p.click('section[aria-labelledby="nytt"] >> text=Se alla under Påminnelser'); p.wait_for_timeout(400)
    expect(p.locator('.follow').first).to_be_visible(); print('5 påminnelse om försenad överlämning')

    # 6 Licens och öppet API
    p.goto(B+'/oppna-data'); p.wait_for_timeout(200); expect(p.locator('text=CC0 1.0').first).to_be_visible()
    r=p.request.get('http://localhost:4174/api/openapi.json'); assert r.ok and r.json()['info']['license']['name']=='CC0 1.0 Universal'
    r=p.request.get('http://localhost:4174/api/index.json'); assert r.json()['kodlicens']=='EUPL-1.2'; print('6 licens och OpenAPI')
    print('FEL', errs); br.close()
