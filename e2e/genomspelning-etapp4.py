from playwright.sync_api import sync_playwright, expect
B='http://localhost:4174/#'
errs=[]
def shot(p,n): p.screenshot(path=f'/tmp/{n}.png', full_page=True)
def login(p, who): p.select_option('#login', who); p.wait_for_timeout(200)
with sync_playwright() as pw:
    br=pw.chromium.launch(); p=br.new_page(viewport={'width':1280,'height':900})
    p.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(B+'/'); p.evaluate('localStorage.clear()'); p.goto(B+'/'); p.wait_for_timeout(300)

    # 1 Samtycke krävs innan något lärs in
    login(p,'jonas'); p.goto(B+'/idag'); p.wait_for_timeout(300)
    p.click('summary:has-text("För dig")'); p.wait_for_timeout(200)
    expect(p.locator('text=Får verktyget lära sig vilka vyer du föredrar')).to_be_visible(); shot(p,'01-samtycke')
    p.goto(B+'/behov/behov-trafik'); p.wait_for_timeout(300)
    for i in range(3): p.click('#atagande button:has-text("Tidslinje")'); p.wait_for_timeout(80); p.click('#atagande button:has-text("Lista")'); p.wait_for_timeout(80)
    assert p.locator('text=Du använder oftast tidslinjen').count()==0
    p.goto(B+'/idag'); p.wait_for_timeout(200); p.click('summary:has-text("För dig")'); p.click('aside button:has-text("Ja") >> nth=0'); p.wait_for_timeout(200)
    p.goto(B+'/behov/behov-trafik'); p.wait_for_timeout(300)
    for i in range(3): p.click('#atagande button:has-text("Tidslinje")'); p.wait_for_timeout(120)
    expect(p.locator('text=Du använder oftast tidslinjen')).to_be_visible(); shot(p,'02-forslag')
    p.click('#atagande .card-tint button:has-text("Ja")'); p.wait_for_timeout(200)
    p.goto(B+'/idag'); p.goto(B+'/behov/behov-trafik'); p.wait_for_timeout(300)
    expect(p.locator('#atagande [aria-label="Tidslinje"]')).to_be_visible(); print('1 samtycke och förslag')

    # 2 Risklinsen förvald för stödsamordnaren
    login(p,'erik'); p.goto(B+'/behov/behov-unga'); p.wait_for_timeout(300)
    expect(p.locator('#risk-h')).to_contain_text('riskerar att hamna mellan stolarna'); expect(p.locator('role=tab[name="Det som kan fastna"]')).to_have_attribute('aria-selected','true')
    shot(p,'03-risk'); print('2 risklins')

    # 3 Påverkan
    p.goto(B+'/oversikt/paverkan'); p.wait_for_timeout(300)
    expect(p.locator('text=Antaganden och regler som omprövats')).to_be_visible(); expect(p.locator('text=Regeln att besked bara skickas i appen')).to_be_visible(); shot(p,'04-paverkan'); print('3 påverkan')

    # 4 Teamets framsteg: milstolpar, utmaning och tack
    login(p,'helena'); p.goto(B+'/behov/behov-kallelser'); p.wait_for_timeout(300)
    expect(p.locator('summary:has-text("Teamets framsteg")')).to_be_visible()
    p.select_option('select[id^="utm-"]', 'Intervjua tre berörda den här månaden'); p.click('button:has-text("Anta utmaningen")'); p.wait_for_timeout(300)
    p.locator('button:has-text("Tacka Karin")').first.click(); p.wait_for_timeout(300)
    expect(p.locator('text=Helena tackade Karin')).to_be_visible(); shot(p,'05-framsteg'); print('4 utmaning och tack')
    # spelinslag av
    p.goto(B+'/profil'); p.wait_for_timeout(200); p.click('label:has-text("Visa milstolpar, lärandemärken")'); p.wait_for_timeout(200)
    p.goto(B+'/behov/behov-kallelser'); p.wait_for_timeout(300); assert p.locator('summary:has-text("Teamets framsteg")').count()==0; print('5 spelinslag av')

    # 5 Stöd som trappas ned och lättläst
    login(p,'david'); p.goto(B+'/profil'); p.wait_for_timeout(200)
    expect(p.locator('text=Vill du uppdatera din erfarenhet?')).to_be_visible()
    p.locator('[aria-label="Erfarenhet: Gör ett litet test"] button:has-text("Van")').click(); p.wait_for_timeout(200)
    p.click('label:has-text("Lättläst svenska")'); p.wait_for_timeout(200)
    p.click('button:has-text("Exportera min profil")'); p.wait_for_timeout(200); expect(p.locator('pre.export')).to_contain_text('"van"'); shot(p,'06-profil')
    p.goto(B+'/behov/behov-kallelser?till=tester'); p.wait_for_timeout(600)
    expect(p.locator('#tester button:has-text("Visa tips: gör ett litet test")')).to_be_visible()
    p.goto(B+'/guide?ny=1'); p.wait_for_timeout(300); expect(p.locator('h1')).to_contain_text('Vem har problemet?'); print('6 trappat stöd, export och lättläst')

    # 6 Lärandemärken och upptäcktskarta
    login(p,'sofia'); p.goto(B+'/larande'); p.wait_for_timeout(300); expect(p.locator('#marken')).to_be_visible(); shot(p,'07-marken')
    login(p,'lina'); p.goto(B+'/stod'); p.wait_for_timeout(300); expect(p.locator('text=Outforskad').first).to_be_visible(); print('7 märken och upptäcktskarta')
    print('FEL', errs); br.close()
