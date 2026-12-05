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

    # 1 Lars läser, Erik gör
    login(p,'lars'); p.goto(B+'/idag'); p.wait_for_timeout(300)
    expect(p.locator('.first-action')).to_contain_text('Läs beskedet. Erik äger nästa steg.'); shot(p,'01-lars-idag')
    p.click('.first-action'); p.wait_for_timeout(500)
    assert p.locator('button:has-text("Gör nästa steg till mitt åtagande")').count()==0
    p.click('button:has-text("Jag har läst beskedet")'); p.wait_for_timeout(300)
    p.goto(B+'/idag'); p.wait_for_timeout(300); assert p.locator('.first-action').count()==0
    login(p,'erik'); p.goto(B+'/idag'); p.wait_for_timeout(300)
    expect(p.locator('main')).to_contain_text('Boka ett samtal mellan kundservice'); print('1 läs och gör åtskilda')

    # 2 Jonas: aktiva val och följdfrågor, nästa test
    login(p,'jonas'); p.goto(B+'/behov/behov-trafik?till=tester'); p.wait_for_timeout(600)
    p.click('#tester button:has-text("+ Planera ett test")')
    p.fill('#t-change', 'Skylt vid hållplatsen om vilka byten som fungerar'); p.fill('#t-pred', 'Vi tror att åtta av tio hittar rätt byte vid nästa störning.')
    p.fill('#t-measure', 'Resenärer av tio som hittar rätt byte'); p.click('button:has-text("Spara testet")'); p.wait_for_timeout(300)
    p.click('button:has-text("Starta testet och lås förutsägelsen")'); p.wait_for_timeout(300)
    p.fill('input[placeholder="Värde"]', '7'); p.click('button:has-text("Spara mätpunkten")'); p.wait_for_timeout(300)
    p.click('summary:has-text("Dokumentera vad ni såg")'); p.fill('textarea[id^="r-"]', 'Sju av tio hittade rätt byte.')
    assert p.locator('button:has-text("Spara resultatet")').is_disabled()
    p.click('label:has-text("Delvis")'); p.fill('textarea[id^="s-"]', 'De som kom från stationen missade skylten.')
    p.click('button:has-text("Spara resultatet")'); p.wait_for_timeout(300)
    assert p.locator('button:has-text("Spara beslutet")').is_disabled()
    p.click('label:has-text("Justera och testa igen")')
    expect(p.locator('label:has-text("Vad vill ni justera före nästa test?")')).to_be_visible()
    p.fill('textarea[id^="dt-"]', 'Sätt en skylt även vid stationens utgång.'); p.click('button:has-text("Spara beslutet")'); p.wait_for_timeout(400)
    p.click('button:has-text("Planera nästa test med justeringen")'); p.wait_for_timeout(300)
    assert 'justerat' in p.input_value('#t-change'); assert p.input_value('#t-base').startswith('7') or '7' in p.input_value('#t-base')
    shot(p,'02-jonas-nasta-test'); print('2 aktiva val och nästa test')

    # 3 Erik: fall som mall i behov-unga, ansvarskarta
    login(p,'erik'); p.goto(B+'/fall/behov-bibliotek'); p.wait_for_timeout(400)
    p.select_option('#mall-till', 'behov-unga'); p.click('button:has-text("Använd som mall")'); p.wait_for_timeout(700)
    expect(p.locator('text=Mall från fallet')).to_be_visible()
    p.fill('#t-pred', 'Vi tror att fler unga hittar aktiviteterna om de får ett sms.'); p.click('button:has-text("Spara testet")'); p.wait_for_timeout(300)
    expect(p.locator('#t-diff')).to_be_visible()  # kräver skillnader
    p.fill('#t-diff', 'Unga använder inte bibliotekets app.'); p.fill('#t-retest', 'Om sms når unga över huvud taget.'); p.click('button:has-text("Spara testet")'); p.wait_for_timeout(400)
    expect(p.locator('text=Bygger på fallet')).to_be_visible(); print('3 fall som mall')
    p.click('role=tab[name="Allt i behovet"]'); p.wait_for_timeout(300)
    p.select_option('select[id^="prop-"]', 'lina'); p.click('#ansvar button:has-text("Föreslå")'); p.wait_for_timeout(300)
    expect(p.locator('#ansvar .rmap-foreslaget')).to_contain_text('Sammanställa samtalen'); shot(p,'03-erik-ansvar'); print('4 ansvarskarta')

    # 4 Hitta en kollega
    login(p,'lina'); p.goto(B+'/kollegor'); p.wait_for_timeout(300); p.fill('#sok', 'reserverade'); p.wait_for_timeout(200)
    p.click('button:has-text("Fråga Sofia")'); p.fill('textarea[id^="fr-"]', 'Hur fick ni låntagarna att svara på sms? Vi funderar på samma sak för unga.')
    p.click('button:has-text("Skicka frågan")'); p.wait_for_timeout(300); shot(p,'04-lina-kollega')
    login(p,'sofia'); p.goto(B+'/idag'); p.wait_for_timeout(300)
    expect(p.locator('.first-action')).to_contain_text('Hur fick ni låntagarna'); p.click('.first-action'); p.wait_for_timeout(400)
    p.fill('textarea[id^="svar-"]', 'Vi skrev hyllnumret i sms:et. Det var det som gjorde skillnad.'); p.click('button:has-text("Skicka svaret")'); p.wait_for_timeout(300)
    login(p,'lina'); p.goto(B+'/kollegor'); p.wait_for_timeout(300)
    expect(p.locator('text=Vi skrev hyllnumret')).to_be_visible(); print('5 kollegafråga och svar')

    # 5 Metodbank och metodkort
    p.goto(B+'/stod'); p.wait_for_timeout(300); shot(p,'05-metodbank')
    p.goto(B+'/metod/test'); p.wait_for_timeout(300); expect(p.locator('text=Använd i ett av dina behov')).to_be_visible(); expect(p.locator('h2:has-text("Så gör ni")')).to_be_visible(); print('6 metodkort kopplat till arbete')
    print('FEL', errs); br.close()
