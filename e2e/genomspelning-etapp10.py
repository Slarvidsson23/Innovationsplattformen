# Genomspelning etapp 10: stödformer och tooltips, processkartans förklaring, kopiera/skriv ut/ladda ned,
# kurser, verktyg, rikare metoder, kalender, tidslinje, inkorg, veckans genomgång, medaljer,
# starthandledningen, nästa steg, AI-knappar och mobil. Kör mot `npx vite preview --port 4174`.
from playwright.sync_api import sync_playwright, expect
B='http://localhost:4174/#'
errs=[]
def login(p, who): p.select_option('#login', who); p.wait_for_timeout(200)
with sync_playwright() as pw:
    br=pw.chromium.launch(); ctx=br.new_context(viewport={'width':1280,'height':900}, accept_downloads=True)
    p=ctx.new_page()
    p.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(B+'/'); p.evaluate('localStorage.clear()'); p.goto(B+'/'); p.wait_for_timeout(300)

    # 1 Stödformer: stege, jämförelse och ordlista
    p.goto(B+'/stodformer'); p.wait_for_timeout(300)
    expect(p.locator('h2:has-text("Vägvisning")').first).to_be_visible()
    expect(p.locator('table')).to_have_count(1)
    p.fill('input[type=search]', 'helhet'); p.wait_for_timeout(200)
    expect(p.locator('dt:has-text("Ansvarig chef")').first).to_be_visible(); print('1 stödformer och ordlista')

    # 2 Tooltip på begrepp i behovssidan
    login(p,'erik'); p.goto(B+'/behov/behov-trafik'); p.wait_for_timeout(400)
    t=p.locator('.term').first; t.hover(); p.wait_for_timeout(200)
    expect(p.locator('[role=tooltip]:visible').first).to_be_visible(); print('2 tooltip')

    # 3 Processkartan förklarar siffrorna och filtrerar
    p.goto(B+'/process'); p.wait_for_timeout(300)
    expect(p.locator('.pmap-legend').first).to_be_visible()
    n=p.locator('.pmap a, .pmap button').first
    # Förklaringen är en egen ruta vid muspekaren, kopplad med aria-describedby.
    assert n.get_attribute('aria-describedby') or p.locator('.pmap [role=tooltip]').count()>0, 'nod saknar förklaring'; print('3 processkartans förklaring')

    # 4 Metod: rik sida, kopiera och ladda ned
    p.goto(B+'/metod/fiskben'); p.wait_for_timeout(300)
    expect(p.locator('h2:has-text("Så gör ni")')).to_be_visible()
    expect(p.locator('h2:has-text("Vanliga fallgropar")')).to_be_visible()
    with p.expect_download() as dl: p.locator('button:has-text("Ladda ned")').first.click()
    assert dl.value.suggested_filename.endswith('.txt'); print('4 rik metod och nedladdning')

    # 5 Kurs: lektion kräver svar på frågan
    login(p,'lina'); p.goto(B+'/kurser/grunderna/g1'); p.wait_for_timeout(300)
    klar=p.locator('button:has-text("Klar, nästa lektion")'); expect(klar).to_be_disabled()
    p.locator('.quiz-opt').nth(1).click(); p.wait_for_timeout(200)
    expect(klar).to_be_enabled(); klar.click(); p.wait_for_timeout(300)
    p.goto(B+'/kurser'); expect(p.locator('[aria-label="1 av 3 lektioner klara"], .course-bar[aria-label^="1 av"]').first).to_be_visible(); print('5 kurs med fråga')

    # 6 Verktyg: fyll i och spara i ett behov
    p.goto(B+'/verktyg/femvarfor'); p.wait_for_timeout(300)
    p.locator('.tool-layout input').first.fill('Resenärer missar byten'); p.locator('.tool-layout textarea').first.fill('Avgången ställs in\nInformationen kommer sent')
    expect(p.locator('.tool-result')).to_contain_text('Avgången ställs in')
    if p.locator('#till-behov').count():
        p.select_option('#till-behov', index=1); p.locator('button:has-text("Spara")').last.click(); p.wait_for_timeout(300)
    print('6 verktyg')

    # 7 AI-knapp ger förslag även utan modell (regler)
    p.goto(B+'/verktyg/problem'); p.wait_for_timeout(300)
    p.locator('.tool-layout input').first.fill('En app för trafikstörningar')
    p.locator('button:has-text("Föreslå en problemformulering")').click(); p.wait_for_timeout(5500)
    expect(p.locator('.ai-result').first).to_be_visible(); print('7 AI med reservregler')

    # 8 Kalender, tidslinje och inkorg
    login(p,'erik'); p.goto(B+'/kalender'); p.wait_for_timeout(300)
    expect(p.locator('h1')).to_contain_text('Kalender')
    with p.expect_download() as dl: p.locator('button:has-text("kalenderfil"), button:has-text(".ics")').first.click()
    assert dl.value.suggested_filename.endswith('.ics')
    p.goto(B+'/tidslinje'); p.wait_for_timeout(300); expect(p.locator('.gantt').first).to_be_visible()
    p.goto(B+'/inkorg'); p.wait_for_timeout(300); expect(p.locator('h1')).to_contain_text('kommit till dig'); print('8 kalender, tidslinje, inkorg')

    # 9 Veckans genomgång
    p.goto(B+'/samordning'); p.wait_for_timeout(300)
    p.locator('[role=tab]:has-text("genomgång"), button:has-text("genomgång")').first.click(); p.wait_for_timeout(300)
    expect(p.locator('.review').first).to_be_visible(); print('9 veckans genomgång')

    # 10 Medaljer
    p.goto(B+'/medaljer'); p.wait_for_timeout(300); expect(p.locator('.medal-card')).to_have_count(18); print('10 arton medaljer')

    # 11 Nästa steg via hjälpmenyn
    p.click('button[aria-label="Hjälp och starthandledning"]'); p.click('text=Nästa steg här'); p.wait_for_timeout(300)
    expect(p.locator('.coach')).to_be_visible(); p.locator('.coach button[aria-label="Stäng"]').click(); print('11 nästa steg')

    # 12 Starthandledningen hela vägen med Gör det åt mig
    p.click('button[aria-label="Hjälp och starthandledning"]'); p.click('text=Starta starthandledningen'); p.wait_for_timeout(400)
    for i in range(15):
        tour=p.locator('.tour')
        if tour.locator('button:has-text("Klar")').count(): tour.locator('button:has-text("Klar")').click(); break
        if tour.locator('button:has-text("Gör det åt mig")').count(): tour.locator('button:has-text("Gör det åt mig")').click(); p.wait_for_timeout(500)
        nxt=tour.locator('button:has-text("Nästa")'); expect(nxt).to_be_enabled(timeout=4000); nxt.click(); p.wait_for_timeout(500)
    else: raise AssertionError('handledningen tog aldrig slut')
    expect(p.locator('.tour')).to_have_count(0); print('12 starthandledningen,', i, 'steg')

    # 13 Mobil: inget sidledes scroll på de nya sidorna, kort sidhuvud
    m=br.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
    m.goto(B+'/'); m.select_option('#login','erik')
    for path in ['/stodformer','/kurser','/verktyg/fiskben','/kalender','/tidslinje','/inkorg','/metod/scenarier']:
        m.goto(B+path); m.wait_for_timeout(300)
        w=m.evaluate('document.documentElement.scrollWidth'); assert w<=392, (path,w)
    assert m.evaluate("document.querySelector('.topbar').getBoundingClientRect().height")<120; print('13 mobil')
    print('FEL', errs); br.close()
