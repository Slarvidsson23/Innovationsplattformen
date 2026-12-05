# Genomspelning etapp 13: förslagen från granskningen. Vardagsord, läget i en mening, Skriv fritt, lärsteg vid uppgiften,
# svara från mejlet, sparade vyer, fördela flera, reserv vid frånvaro och underlag för verifierade fall.
# Kör mot `npx vite preview --port 4174`.
from playwright.sync_api import sync_playwright, expect
B='http://localhost:4174/#'
errs=[]
def login(p, who): p.select_option('#login', who); p.wait_for_timeout(200)
with sync_playwright() as pw:
    br=pw.chromium.launch(); p=br.new_page(viewport={'width':1280,'height':900})
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(B+'/'); p.evaluate('localStorage.clear()'); p.goto(B+'/'); p.wait_for_timeout(400)

    # 1 Läget i en mening, vardagsord och tre flikar
    login(p,'sara'); p.goto(B+'/behov/behov-trafik'); p.wait_for_timeout(500)
    expect(p.locator('.status-line')).to_contain_text('Läget:')
    tabs=[t.strip() for t in p.locator('.lens-tabs [role=tab]').all_inner_texts()]
    assert tabs[0].startswith('Nästa steg') and 'Allt i behovet' in tabs[1] and tabs[-1].startswith('Lärdomar') and len(tabs)<=4, tabs
    body=p.locator('main').inner_text().lower()
    assert 'helhetsägare' not in body and 'stödsamordnare' not in body, 'rollbegrepp kvar'
    expect(p.locator('text=Ansvarig chef').first).to_be_attached(); print('1 läget, vardagsord och flikar')

    # 2 Lärsteg vid uppgiften
    p.click('role=tab[name="Nästa steg"]'); p.wait_for_timeout(300)
    expect(p.locator('.step-learn')).to_be_visible(); expect(p.locator('.step-learn a:has-text("Lektion")')).to_be_visible(); print('2 lärsteg')

    # 3 Skriv fritt
    login(p,'lina'); p.goto(B+'/guide?ny=1'); p.wait_for_timeout(300)
    p.click('button:has-text("Skriv fritt")')
    p.fill('#fritt', 'Besökare på kvällskonserterna hittar inte garderoben. Vi har räknat till tio frågor per kväll. Vi har satt upp en skylt men den syns inte i mörkret. Vi skulle vilja att alla hittar rätt direkt. Vet inte vem vi ska prata med om belysning.')
    p.click('button:has-text("Fördela på frågorna")'); p.wait_for_timeout(400)
    expect(p.locator('text=Vi har fördelat din text på frågorna')).to_be_visible()
    expect(p.locator('#u-sett')).to_have_value('Vi har räknat till tio frågor per kväll.'); print('3 skriv fritt')

    # 4 Svara från mejlet som specialist
    login(p,'anna'); p.goto(B+'/behov/behov-trafik'); p.wait_for_timeout(500)
    assert p.locator('summary:has-text("Aviseringen i e-post")').count()>0, 'ingen avisering'
    if True:
        p.locator('summary:has-text("Aviseringen i e-post")').first.click()
        p.locator('textarea[id^="epsvar-"]').first.fill('Inte nu, tidigast i mars när nya versionen kommer.')
        p.locator('button:has-text("Skicka svaret (simulerat)")').first.click(); p.wait_for_timeout(300)
        expect(p.locator('.toast').last).to_contain_text('inte nu')
    print('4 svara från mejlet')

    # 5 Mottagningen: fördela flera, sparad vy
    login(p,'erik'); p.goto(B+'/samordning/tur'); p.wait_for_timeout(400)
    boxes=p.locator('li.queue-row input[type=checkbox]'); boxes.nth(0).check(); boxes.nth(1).check()
    expect(p.locator('.bulk-bar')).to_contain_text('2 markerade')
    p.select_option('#bulk-till', 'nora'); p.click('.bulk-bar button:has-text("Fördela")'); p.wait_for_timeout(300)
    expect(p.locator('.toast').last).to_contain_text('2 behov fördelade')
    p.click('button:has-text("+ Spara den här vyn")'); p.fill('input[id^="vy-"]', 'Efter fristen'); p.click('.saved-views button:has-text("Spara")'); p.wait_for_timeout(200)
    expect(p.locator('.saved-view button:has-text("Efter fristen")')).to_be_visible(); print('5 fördela flera och sparad vy')

    # 6 Reserv vid frånvaro
    p.goto(B+'/profil'); p.wait_for_timeout(300)
    p.fill('#bort-fran', '2026-01-01'); p.fill('#bort-till', '2099-12-31'); p.select_option('#bort-reserv', 'nora'); p.click('button:has-text("Spara frånvaron")'); p.wait_for_timeout(300)
    login(p,'nora'); p.goto(B+'/idag'); p.wait_for_timeout(400)
    expect(p.locator('text=Som reserv för Erik').first).to_be_visible(); print('6 reserv')

    # 7 Underlag för verifierade fall
    login(p,'erik'); p.goto(B+'/fall/behov-bibliotek'); p.wait_for_timeout(400)
    expect(p.locator('h2:has-text("Vad förändringen gav")')).to_be_visible(); expect(p.locator('dt:has-text("Utgångsläge")')).to_be_visible(); print('7 fallets underlag')
    print('FEL', errs); br.close()
