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

    # 1 Samordning: jämförelse, bedömning, kapacitet
    login(p,'erik'); p.goto(B+'/samordning'); p.wait_for_timeout(300)
    # Med många behov står inflödet i en kö. Markera för att jämföra bredvid varandra.
    p.fill('.fbar input[type=search]', 'boka om sin tid'); p.wait_for_timeout(200)
    p.locator('.queue-row input[type=checkbox]').first.check(); p.wait_for_timeout(200)
    expect(p.locator('table.compare')).to_contain_text('Invånare kan inte boka om sin tid digitalt')
    p.fill('.fbar input[type=search]', '')
    p.goto(B+'/samordning/kapacitet'); p.wait_for_timeout(300); expect(p.locator('text=Stöd vi har lovat')).to_be_visible()
    p.select_option('#res-behov-trafik', 'nora'); p.wait_for_timeout(200); shot(p,'01-samordning'); print('1 samordning')
    p.goto(B+'/behov/behov-lokaler'); p.wait_for_timeout(300)
    p.click('button:has-text("Gör din bedömning")')
    for i,c in enumerate(['strategi','nytta','osakerhet','agarskap','larande','insats']):
        p.locator(f'input[name="k-{c}"]').nth(i%3).check()
    p.fill('#bed-beslut', 'Pröva kommunens upplägg innan något system beställs?'); p.click('button:has-text("Spara bedömningen")'); p.wait_for_timeout(300)
    expect(p.locator('#bed-h')).to_be_visible(); expect(p.locator('text=1 i stödteamet har bedömt')).to_be_visible(); print('2 bedömning')
    # 2 besked: förval efter stödform, förhandsvisning, paus
    expect(p.locator('input[name="vem-nasta"]').nth(1)).to_be_checked()  # utforskning -> stödet
    expect(p.locator('.preview')).to_contain_text('Läs beskedet. Erik äger nästa steg.')
    p.select_option('#typ', 'vagledning'); expect(p.locator('input[name="vem-nasta"]').nth(0)).to_be_checked()
    p.select_option('#typ', 'paus'); expect(p.locator('#paus-villkor')).to_be_visible()
    p.fill('#skal', 'Kommunens upplägg behöver prövas först.'); p.fill('#nasta', 'Omar tar upp frågan igen efter samtalet med kommunen.')
    p.fill('#paus-villkor', 'när kulturhuset har pratat med kommunens fritidsförvaltning'); shot(p,'02-besked-paus')
    p.click('button:has-text("Lämna beskedet")'); p.wait_for_timeout(400)
    login(p,'omar'); p.goto(B+'/behov/behov-lokaler'); p.wait_for_timeout(400)
    expect(p.locator('#besked-sek')).to_contain_text('Omar Said äger nästa steg'); expect(p.locator('#besked-sek')).to_contain_text('Paus med villkor'); print('3 besked och paus')

    # 3 Löftet, omprövning och motexempel, kördiagram med en punkt
    login(p,'jonas'); p.goto(B+'/behov/behov-trafik'); p.wait_for_timeout(300)
    expect(p.locator('.promise')).to_contain_text('Stöd vi har lovat')
    # Underlag inför test: de fem frågorna och de fyra fälten finns under fliken Utforska och testa.
    p.get_by_role('tab', name='Utforska och testa').click(); p.wait_for_timeout(300)
    p.click('#fem-fragor button:has-text("Svara på frågorna")')
    p.fill('#ff-berors', 'Resenärer som ska byta när en avgång ställs in, särskilt på mindre hållplatser.')
    p.fill('#ff-alternativ', 'De kanske inte litar på informationen.'); p.fill('#ff-test', 'En skylt om byten vid en hållplats i fyra veckor.')
    p.select_option('#ff-beslutar', 'sara'); p.click('#fem-fragor button:has-text("Spara svaren")'); p.wait_for_timeout(300)
    expect(p.locator('#fem-fragor')).to_contain_text('3 av 5'); expect(p.locator('#fem-fragor')).to_contain_text('Sara Lind beslutar om testet')
    p.click('#sammanfattning button:has-text("Fyll i de fyra fälten")')
    p.fill('#sum-seen', 'Många frågor till kundservice efter störningar.'); p.fill('#sum-interpret', 'Resenärer vet om störningen men inte vilket byte som fungerar.')
    p.fill('#sum-unknown', 'Om det gäller även större hållplatser.'); p.fill('#sum-propose', 'Testa en skylt om byten.')
    p.click('#sammanfattning button:has-text("Spara")'); p.wait_for_timeout(300)
    expect(p.locator('#sammanfattning .summary-grid')).to_contain_text('vilket byte som fungerar')
    if not p.locator('#ompova[open]').count(): p.click('#ompova > summary')
    p.fill('#mot', 'En resenär hittade rätt byte genom att fråga föraren.'); p.click('#ompova button:has-text("Lägg till")'); p.wait_for_timeout(300)
    expect(p.locator('.counter')).to_contain_text('fråga föraren'); shot(p,'03-ompova'); print('4 löfte, omprövning och motexempel')
    p.click('#tester button:has-text("+ Planera ett test")'); p.fill('#t-change', 'Skylt om byten vid hållplatsen'); p.fill('#t-pred', 'Vi tror att åtta av tio hittar rätt byte.'); p.fill('#t-measure', 'Hittar rätt, av tio')
    p.click('button:has-text("Spara testet")'); p.wait_for_timeout(300); p.click('button:has-text("Starta testet och lås förutsägelsen")'); p.wait_for_timeout(300)
    p.fill('input[placeholder="Värde"]', '7'); p.click('button:has-text("Spara mätpunkten")'); p.wait_for_timeout(300)
    expect(p.locator('text=En observation sparad. Det finns ännu för lite underlag')).to_be_visible(); print('5 kördiagram med en punkt')

    # 4 Hinder och ledningsbeslut
    login(p,'erik'); p.goto(B+'/oversikt/hinder'); p.wait_for_timeout(300)
    expect(p.locator('text=Tidboken i primärvården')).to_be_visible()
    p.click('button:has-text("Markera: har en ägare")'); p.wait_for_timeout(200)
    p.click('button:has-text("Registrera ett hinder")'); p.fill('#h-besk', 'Trafikinformationen kan inte visa vilka byten som fungerar vid störning.')
    p.fill('#h-funk', 'Systemförvaltningen för trafikinformation'); p.select_option('#h-niva', 'regionledning'); p.click('label:has-text("Hitta rätt byte vid störning")')
    p.click('button:has-text("Registrera")'); p.wait_for_timeout(300)
    # Bara den som har mandat sparar beslutet. Verksamhetschefen kan begära komplettering.
    login(p,'sara'); p.goto(B+'/oversikt/hinder'); p.wait_for_timeout(300)
    expect(p.locator('button:has-text("Spara beslutet")')).to_have_count(0)
    expect(p.locator('button:has-text("Begär komplettering")').first).to_be_visible()
    login(p,'peder'); p.goto(B+'/oversikt/hinder'); p.wait_for_timeout(300)
    art=p.locator('article:has(.chip:has-text("Du har mandat"))').first
    art.locator('input[id^="hb-"]').fill('Förvaltningen prioriterar digital ombokning i nästa version av tidboken.'); art.locator('button:has-text("Spara beslutet")').click(); p.wait_for_timeout(300)
    expect(p.locator('text=Beslut: Förvaltningen prioriterar')).to_be_visible(); shot(p,'04-hinder'); print('6 hinder')
    p.goto(B+'/oversikt/paverkan'); p.wait_for_timeout(300); p.click('button:has-text("Kopiera som ledningsunderlag")'); p.wait_for_timeout(200)
    expect(p.locator('pre.export')).to_contain_text('Hinder som behöver beslut'); shot(p,'05-paverkan'); print('7 ledningsunderlag')

    # 5 Signaler utifrån och bevakning av tema
    # Medarbetare ser inte sammanställningar (åtkomstmatrisen). Verksamhetschefen delar signalen.
    login(p,'lina'); p.goto(B+'/oversikt/signaler'); p.wait_for_timeout(300)
    expect(p.locator('text=är till för stödteamet och ledningen')).to_be_visible()
    login(p,'sara'); p.goto(B+'/oversikt/signaler'); p.wait_for_timeout(300)
    p.click('button:has-text("Tillgänglighet")'); p.wait_for_timeout(200)
    # Signalkorten finns under Idékraft och framsyn. Vad som är osäkert är obligatoriskt.
    p.click('text=Signaler utifrån finns under Idékraft och framsyn'); p.wait_for_timeout(300)
    p.click('button:has-text("Dela en signal")'); p.fill('#es-sett', 'Trafikbolaget i grannlänet visar fungerande byten direkt i appen vid störning.'); p.fill('#es-kalla', 'Samtal med en trafikplanerare på en konferens')
    p.fill('#es-beslut', 'Vad test 1 i trafikbehovet ska gälla'); p.fill('#es-agera', 'Om deras lösning bygger på samma trafikdata som vår'); p.select_option('#es-behov', 'behov-trafik')
    p.click('button:has-text("Dela signalen")'); p.wait_for_timeout(300)
    expect(p.locator('.toast.fel')).to_contain_text('vad som är osäkert')
    p.fill('#es-osakert', 'Om resenärerna i grannlänet liknar våra'); p.select_option('#es-utm', 'utm-storningar')
    p.click('button:has-text("Dela signalen")'); p.wait_for_timeout(300)
    expect(p.locator('.signal-utifran').first).to_contain_text('Om resenärerna i grannlänet liknar våra')
    login(p,'samir'); p.goto(B+'/framsyn/signaler'); p.wait_for_timeout(300)
    p.locator('.signal-utifran button:has-text("Jag ser också det här")').first.click(); p.wait_for_timeout(200)
    shot(p,'06-signaler'); print('8 signaler utifrån')

    # 6 Fall och öppna data
    login(p,'lina'); p.goto(B+'/fall'); p.wait_for_timeout(300); expect(p.locator('.case-card >> text=Demoexempel').first).to_be_visible()
    p.goto(B+'/fall/behov-introduktion'); p.wait_for_timeout(300); expect(p.locator('text=Vad som ändrades i vardagen')).to_be_visible()
    p.goto(B+'/oppna-data'); p.wait_for_timeout(300); r=p.request.get('http://localhost:4174/api/fall.json'); assert r.ok and len(r.json())==4
    shot(p,'07-oppna-data'); print('9 fall och öppna data')
    print('FEL', errs); br.close()
