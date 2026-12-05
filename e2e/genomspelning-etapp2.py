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

    # Feedback: guiden återupptar efter omladdning
    p.goto(B+'/guide'); p.fill('textarea', 'Besökare på kvällsarrangemang'); p.wait_for_timeout(300)
    p.reload(); p.wait_for_timeout(400)
    expect(p.locator('text=Du fortsätter där du slutade')).to_be_visible(); print('1 guiden återupptar')

    # Feedback: publik ingång till fall
    p.goto(B+'/'); p.click('text=Se hur andra gjort >> nth=-1'); p.wait_for_timeout(300)
    expect(p.locator('h1:has-text("Se hur andra gjort")')).to_be_visible()
    p.click('text=Reserverade böcker hämtas inte ut'); p.wait_for_timeout(400)
    expect(p.locator('text=Det verksamheten sedan kunde göra själv')).to_be_visible()
    expect(p.locator('text=Logga in för att se vem som ledde')).to_be_visible(); shot(p,'01-fall'); print('2 fall')

    # Feedback: besked som verksamheten ska agera på syns i överblicken och Idag
    login(p,'erik'); p.goto(B+'/behov/behov-lokaler'); p.wait_for_timeout(300)
    p.select_option('#typ', 'vagledning') if p.locator('#typ').count() else None
    p.fill('#skal', 'Ni kan börja själva med en observation.') if p.locator('#skal').count() else None
    p.fill('#nasta', 'Följ tio föreningar genom en bokning och se var det stockar sig.') if p.locator('#nasta').count() else None
    p.click('button:has-text("Lämna besked")'); p.wait_for_timeout(400)
    login(p,'omar'); p.goto(B+'/idag'); p.wait_for_timeout(300)
    expect(p.locator('.first-action')).to_contain_text('Följ tio föreningar'); shot(p,'02-omar-idag')
    p.click('.first-action'); p.wait_for_timeout(500)
    expect(p.locator('.next-action')).to_contain_text('Följ tio föreningar')
    p.click('button:has-text("Gör nästa steg till mitt åtagande")'); p.wait_for_timeout(300)
    expect(p.locator('.next-action')).to_contain_text('Ditt åtagande'); shot(p,'03-omar-behov'); print('3 besked blir åtagande')
    # chef-widget ska inte säga steg 6 av 5
    p.goto(B+'/idag'); p.wait_for_timeout(300)
    assert p.locator('[aria-label*="steg 6"]').count()==0; print('4 inget steg 6 av 5')

    # Erik: obesvarad fråga att lämna vidare, samma i Idag och behovet
    login(p,'erik'); p.goto(B+'/idag'); p.wait_for_timeout(300)
    expect(p.locator('main')).to_contain_text('Lämna beskedet om'); shot(p,'04-erik-idag')
    p.goto(B+'/behov/behov-unga'); p.wait_for_timeout(300)
    expect(p.locator('.next-action')).to_contain_text('Lämna beskedet vidare'); print('5 erik konsekvent')

    # David: dokumentera testet, besluta om införande, återblick
    login(p,'david'); p.goto(B+'/idag'); p.wait_for_timeout(300)
    expect(p.locator('.first-action')).to_contain_text('Dokumentera vad ni såg i testet')
    p.click('.first-action'); p.wait_for_timeout(700); shot(p,'05-david-test')
    p.fill('input[placeholder="Värde"]', '12'); p.click('button:has-text("Spara mätpunkten")'); p.wait_for_timeout(300)
    p.click('summary:has-text("Dokumentera vad ni såg")')
    p.fill('textarea[id^="r-"]', 'Uteblivna besök sjönk varje vecka. Flest ombokningar kom via direktnumret.')
    p.click('text=Ja, som vi trodde'); p.click('button:has-text("Spara resultatet")'); p.wait_for_timeout(300)
    p.click('text=Gå vidare mot införande'); p.fill('textarea[id^="dt-"]', 'Effekten syns och kostnaden är liten.')
    p.click('button:has-text("Spara beslutet")'); p.wait_for_timeout(400)
    expect(p.locator('h2:has-text("Vägvalet för införandebeslut")')).to_be_visible()
    expect(p.locator('.next-action:has-text("Gör en återblick")')).to_be_visible()
    p.click('.next-action:has-text("Gör en återblick")'); p.wait_for_timeout(600)
    p.fill('#d-7', 'Sms-påminnelsen kan också ha bidragit.'); p.fill('#d-8', 'Om uteblivna besök går över 18 igen.')
    p.click('label:has-text("Ompröva antagandet")'); p.fill('input[aria-label^="Vilket antagande"]', 'Att påminnelser är lösningen.')
    p.fill('#d-5', 'Svara på vägvalets frågor.'); p.click('button:has-text("Spara återblicken")'); p.wait_for_timeout(400)
    expect(p.locator('text=Vi omprövar antagandet')).to_be_visible(); shot(p,'06-david-aterblick'); print('6 test, beslut och återblick')

    # Helena: tar stegen i vägvalet och fattar beslutet, Erik tar specialiststeget
    login(p,'erik'); p.goto(B+'/behov/behov-kallelser?till=inforande'); p.wait_for_timeout(600)
    p.click('#inforande button:has-text("Ta på dig steget")'); p.wait_for_timeout(200)
    p.fill('#inforande textarea[id^="ans-"]', 'Dataskyddsombudet: kallelsen ändrar inte behandlingen.'); p.click('#inforande button:has-text("Spara svaret")'); p.wait_for_timeout(300)
    login(p,'helena'); p.goto(B+'/idag'); p.wait_for_timeout(300)
    expect(p.locator('main')).to_contain_text('Steg i införandebeslutet')
    p.goto(B+'/behov/behov-kallelser?till=inforande'); p.wait_for_timeout(600)
    for i in range(4):
        p.locator('#inforande button:has-text("Ta på dig steget")').first.click(); p.wait_for_timeout(200)
        p.locator('#inforande textarea[id^="ans-"]').first.fill(f'Svar {i+1}: underlaget finns i testet och avdelningens budget.')
        p.locator('#inforande button:has-text("Spara svaret")').first.click(); p.wait_for_timeout(250)
    p.fill('#inf-text', 'Den nya kallelsen blir ordinarie på hjärtmottagningen.'); p.fill('#inf-basis', 'Test i fem veckor och vägvalets svar.')
    p.click('button:has-text("Spara införandebeslutet")'); p.wait_for_timeout(400)
    expect(p.locator('text=Införandebeslut · inom verksamhetens mandat')).to_be_visible(); shot(p,'07-helena-inforande'); print('7 införandebeslut')

    # Förmåga och signalbevakning
    login(p,'david'); p.goto(B+'/behov/behov-kallelser?till=uppdrag'); p.wait_for_timeout(500)
    p.locator('#uppdrag ~ * button:has-text("Uppdatera"), section:has(#uppdrag) button:has-text("Uppdatera")').first.click()
    p.locator('label:has-text("Vi gör det själva")').first.click()
    p.locator('input[id^="ev-"]').first.fill('David planerade test 2 och tolkade resultatet utan stöd.')
    p.locator('section:has(#uppdrag) button:has-text("Spara")').first.click(); p.wait_for_timeout(300)
    expect(p.locator('section:has(#uppdrag) .chip-good:has-text("Vi gör det själva")')).to_be_visible(); print('8 förmåga')
    login(p,'erik'); p.goto(B+'/oversikt/signaler'); p.wait_for_timeout(300)
    p.locator('button:has-text("Bevaka signalen")').first.click()
    p.locator('input[id^="trig-"]').first.fill('Ett fjärde behov om ombokning'); p.locator('input[id^="dec-"]').first.fill('Om ombokning blir ett strategiskt uppdrag')
    p.locator('button:has-text("Bevaka") >> nth=0').click(); p.wait_for_timeout(300)
    expect(p.locator('text=Bevakas av Erik Nord')).to_be_visible(); shot(p,'08-signal'); print('9 bevakning')

    # Lärande: nästa steg utgår från arbetet
    login(p,'jonas'); p.goto(B+'/larande'); p.wait_for_timeout(300)
    expect(p.locator('text=Ditt nästa steg i arbetet')).to_be_visible(); shot(p,'09-jonas-larande'); print('10 lärande från arbetet')
    print('FEL', errs); br.close()
