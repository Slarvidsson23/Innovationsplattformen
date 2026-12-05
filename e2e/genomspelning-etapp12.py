# Genomspelning etapp 12: en roll per funktion, efter stödet (avsluta, följa upp, väcka igen), mejla in ett behov,
# tydlig demo, vem kontaktar vem, ledningens tre frågor, diariet bara för registrator och stödteam, och lugnare Idag och Lära.
# Kör mot `npx vite preview --port 4174`.
from playwright.sync_api import sync_playwright, expect
B='http://localhost:4174/#'
errs=[]
def login(p, who): p.select_option('#login', who); p.wait_for_timeout(200)
with sync_playwright() as pw:
    br=pw.chromium.launch(); p=br.new_page(viewport={'width':1280,'height':900})
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(B+'/'); p.evaluate('localStorage.clear()'); p.goto(B+'/'); p.wait_for_timeout(400)

    # 1 Prova en roll: en per roll, grupperad
    expect(p.locator('label[for=login]')).to_have_text('Prova en roll')
    for g in ['Verksamheten', 'Innovationsenheten', 'Stödfunktionerna', 'Ledningen']: assert p.locator(f'#login optgroup[label="{g}"]').count()==1, g
    roles=p.locator('#login optgroup:not([label^="Övriga"]) option').count(); assert 18<=roles<=22, roles
    expect(p.locator('text=Beskriv ett problem').first).to_be_visible(); expect(p.locator('h2:has-text("Följ mina behov")')).to_be_visible(); print('1 roller och ingångar', roles)

    # 2 Lina: ett kort besked för tre veckor sedan. Följ upp, avsluta och väck igen.
    login(p,'lina'); p.goto(B+'/behov/behov-ingang'); p.wait_for_timeout(500)
    expect(p.locator('text=Vem kontaktar vem:')).to_be_visible(); expect(p.locator('text=simulerat i demonstrationen').first).to_be_visible()
    s=p.locator('#efter-stodet'); expect(s).to_be_visible()
    s.locator('button[role=radio]:has-text("4")').click(); s.locator('button[role=radio]:has-text("Delvis")').click()
    s.locator('#nojd-varfor').fill('Vägledningen hjälpte, men skyltningen räckte inte på vintern.'); s.locator('button:has-text("Skicka uppföljningen")').click(); p.wait_for_timeout(300)
    expect(p.locator('text=Din uppföljning: 4 av 5')).to_be_visible()
    p.click('button:has-text("Avsluta behovet")'); p.wait_for_timeout(300)
    p.goto(B+'/behov'); p.wait_for_timeout(300); p.click('button[role=tab]:has-text("Avslutade")'); p.wait_for_timeout(200)
    expect(p.locator('text=Besökare hittar inte ingången').first).to_be_visible(); print('2 följa upp och avsluta')
    p.goto(B+'/behov/behov-ingang'); p.wait_for_timeout(400)
    p.click('#efter-stodet button:has-text("Väck behovet igen")'); p.locator('#vack-text').fill('Nu ska entrén byggas om, och samma problem kommer tillbaka i vår.')
    p.click('#efter-stodet button:has-text("Väck behovet igen") >> nth=-1'); p.wait_for_timeout(300)
    expect(p.locator('text=Skickat till mottagningen').first).to_be_visible(); print('3 väcka igen')

    # 3 Mottagningen ser att det är väckt igen, och nöjdheten
    login(p,'erik'); p.goto(B+'/samordning/tur'); p.wait_for_timeout(300)
    expect(p.locator('li.queue-row:has-text("Besökare hittar inte ingången") .chip:has-text("Väckt igen")')).to_be_visible()
    p.goto(B+'/samordning/uppfoljning'); p.wait_for_timeout(300)
    expect(p.locator('h2:has-text("Nöjdhet med stödet")')).to_be_visible(); expect(p.locator('text=Vägledningen hjälpte').first).to_be_visible(); print('4 nöjdhet för innovationsenheten')

    # 4 Mejla in ett behov: tolkningen, svaret och granskningen
    p.goto(B+'/epost'); p.wait_for_timeout(300); p.fill('#ep-fran', 'kim.nyberg@regionuppsala.se')
    p.click('button:has-text("Skicka mejlet (simulerat)")'); p.wait_for_timeout(500)
    expect(p.locator('h2:has-text("Så blev mejlet")')).to_be_visible()
    expect(p.locator('pre.mail-reply').first).to_contain_text('Logga in med den här e-postadressen')
    p.click('a:has-text("Öppna behovet")'); p.wait_for_timeout(500)
    expect(p.locator('summary:has-text("Kom in med e-post")')).to_be_visible()
    p.click('button:has-text("Tolkningen stämmer")'); p.wait_for_timeout(200); expect(p.locator('.chip:has-text("Tolkningen granskad")')).to_be_visible(); print('5 mejla in')

    # 5 Ledningen: tre frågor, inget diarium
    login(p,'malin'); p.goto(B+'/oversikt'); p.wait_for_timeout(300)
    expect(p.locator('h2:has-text("Tre frågor för ledningen")')).to_be_visible(); expect(p.locator('text=Källa:').first).to_be_visible()
    login(p,'bengt'); p.goto(B+'/diarium'); p.wait_for_timeout(300); expect(p.locator('text=För registrator och stödteamet')).to_be_visible(); print('6 ledningen')

    # 6 Lugnare Idag och Lära
    login(p,'lina'); p.goto(B+'/idag'); p.wait_for_timeout(300)
    expect(p.locator('summary:has-text("För dig")')).to_be_visible(); expect(p.locator('text=Får verktyget lära sig')).not_to_be_visible()
    p.goto(B+'/larande'); p.wait_for_timeout(300); assert p.locator('nav[aria-label="Lära"] > a').count()<=6
    p.click('nav[aria-label="Lära"] summary:has-text("Mer")'); expect(p.locator('.subnav-more-list a:has-text("Stödformer och begrepp")')).to_be_visible(); print('7 Idag och Lära')
    print('FEL', errs); br.close()
