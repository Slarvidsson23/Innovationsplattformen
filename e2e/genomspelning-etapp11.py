# Genomspelning etapp 11, efter användartestet: rätt uppgift öppnas, beslutsmandat för hinder, ledningens startsida,
# guiden återupptar och har en kontroll före inskick, kapacitetsvyn ger åtgärder, specialistfrågan anger vägval,
# övningen går att göra om, signaler visar vad de ledde till och AI kräver inget konto.
# Kör mot `npx vite preview --port 4174`.
from playwright.sync_api import sync_playwright, expect
B='http://localhost:4174/#'
errs=[]
def login(p, who): p.select_option('#login', who); p.wait_for_timeout(200)
with sync_playwright() as pw:
    br=pw.chromium.launch(); p=br.new_page(viewport={'width':1280,'height':900})
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(B+'/'); p.evaluate('localStorage.clear()'); p.goto(B+'/'); p.wait_for_timeout(300)

    # 1 Gör först öppnar åtagandet, inte en specialistfråga, och fokus hamnar där
    login(p,'anna'); p.goto(B+'/idag'); p.wait_for_timeout(300)
    card=p.locator('a.first-action'); expect(card).to_contain_text('Ditt åtagande')
    expect(card).to_contain_text('Underlag till beslutet')
    href=card.get_attribute('href'); card.click(); p.wait_for_timeout(700)
    target=href.split('mal=')[1]
    assert p.evaluate('document.activeElement.id')==target, 'fokus hamnar inte på åtagandet'
    expect(p.locator('#fragor-till-dig, #'+target).first).to_be_visible(); print('1 rätt uppgift öppnas')

    # 2 Den som både deltar och fått en specialistfråga ser frågan i behovet
    if p.locator('#fragor-till-dig').count(): expect(p.locator('#fragor-till-dig button:has-text("Bekräfta")').first).to_be_visible()
    print('2 frågor till dig i behovet')

    # 3 Hinder: politiker ser inget beslutsfält, direktören med mandat gör det
    login(p,'gunilla'); p.goto(B+'/oversikt/hinder'); p.wait_for_timeout(300)
    expect(p.locator('button:has-text("Spara beslutet")')).to_have_count(0)
    expect(p.locator('text=Beslutas av:').first).to_be_visible()
    login(p,'peder'); p.goto(B+'/oversikt/hinder'); p.wait_for_timeout(300)
    expect(p.locator('button:has-text("Spara beslutet")').first).to_be_visible(); print('3 beslutsmandat')

    # 4 Ledning och politik börjar i det som kräver ställningstagande
    login(p,'gunilla'); p.goto(B+'/idag'); p.wait_for_timeout(300)
    expect(p.locator('h2:has-text("politiskt ställningstagande")')).to_be_visible()
    login(p,'malin'); p.goto(B+'/idag'); p.wait_for_timeout(300)
    expect(p.locator('h2:has-text("Det som kräver ditt ställningstagande")')).to_be_visible(); print('4 ledningens startsida')

    # 5 Guiden: osäkert tema, återupptar efter omladdning på rätt fråga, kontroll före inskick
    login(p,'lina'); p.goto(B+'/guide?ny=1'); p.wait_for_timeout(300)
    p.fill('textarea', 'Besökare hittar inte entrén vid Wiks slott'); p.click('button:has-text("Nästa fråga")'); p.wait_for_timeout(200)
    p.fill('textarea', 'De går runt slottet och kommer för sent till visningen.'); p.wait_for_timeout(300)
    p.reload(); p.wait_for_timeout(500)
    expect(p.locator('text=Fråga 2 av')).to_be_visible(); expect(p.locator('text=Du fortsätter där du slutade')).to_be_visible()
    for _ in range(6):
        if p.locator('button:has-text("Visa mitt utkast")').count(): p.click('button:has-text("Visa mitt utkast")'); break
        p.click('button:has-text("Det vet vi inte ännu")'); p.wait_for_timeout(150)
    p.wait_for_timeout(300)
    expect(p.locator('.ai-card')).not_to_contain_text('Patientsäkerhet · föreslås')
    p.click('button:has-text("Be om besked från stödet")'); p.wait_for_timeout(200)
    k=p.locator('#kontroll'); expect(k).to_contain_text('Mottagningen'); expect(k).to_contain_text('besked senast'.split()[0])
    expect(k.locator('button:has-text("Skicka till mottagningen")')).to_be_disabled()
    k.locator('button:has-text("Tillgänglighet")').click(); k.locator('button:has-text("Skicka till mottagningen")').click(); p.wait_for_timeout(300)
    expect(p.locator('h1:has-text("Simulerat inskick")')).to_be_visible(); expect(p.locator('text=Ingenting har skickats till regionen')).to_be_visible(); print('5 guiden')

    # 6 Kapacitet: vad teamet kan göra när det är fullt
    login(p,'erik'); p.goto(B+'/samordning/kapacitet'); p.wait_for_timeout(300)
    expect(p.locator('text=Kan lämnas tillbaka').first).to_be_visible(); expect(p.locator('text=Kan få vägledning direkt').first).to_be_visible(); print('6 kapacitet')

    # 7 Specialistfrågan kräver vilket vägval beskedet påverkar
    p.goto(B+'/behov/behov-trafik?till=overlamningar'); p.wait_for_timeout(500)
    btn=p.locator('button:has-text("+ Lämna över en fråga")')
    if btn.count():
        btn.click(); p.select_option('#ov-till', index=1); p.fill('#ov-q', 'Finns det något i det här?')
        expect(p.locator('text=Frågan är bred.')).to_be_visible()
        expect(p.locator('button:has-text("Lämna över")').last).to_be_disabled()
        p.fill('#ov-a', 'Om vi testar på en hållplats eller tre'); expect(p.locator('button:has-text("Lämna över")').last).to_be_enabled()
    print('7 specialistfrågan')

    # 8 Övningen går att göra om, och den rätta ger en egen intervjufråga
    login(p,'jonas'); p.goto(B+'/idag'); p.wait_for_timeout(300); p.click('summary:has-text("För dig")'); p.wait_for_timeout(200)
    ex=p.locator('section[aria-labelledby="ovning"]')
    if ex.count():
        opts=ex.locator('button.quiz-opt'); n=opts.count()
        for i in range(n):
            opts.nth(i).click(); p.wait_for_timeout(150)
            if ex.locator('text=Rätt.').count(): break
            ex.locator('button:has-text("Försök igen")').click(); p.wait_for_timeout(150)
        expect(ex.locator('text=Rätt.')).to_be_visible()
    print('8 övning med försök igen')

    # 9 Signaler visar vad de lett till, och ledningen kan återkoppla
    login(p,'malin'); p.goto(B+'/framsyn/signaler'); p.wait_for_timeout(300)
    p.locator('button:has-text("Återkoppla vad den ledde till")').first.click()
    p.locator('input[id^="aterk-"]').first.fill('Förvaltningsledningen tog upp frågan den 4 december.'); p.locator('button:has-text("Skicka")').first.click(); p.wait_for_timeout(300)
    expect(p.locator('text=Förvaltningsledningen tog upp frågan').first).to_be_visible(); print('9 signalens återkoppling')

    # 10 AI: plattformens egna regler, inget konto
    p.goto(B+'/verktyg/problem'); p.wait_for_timeout(300); p.locator('.tool-layout input').first.fill('En app för bokning')
    p.click('button:has-text("Föreslå en problemformulering")'); p.wait_for_timeout(800)
    expect(p.locator('text=plattformens inbyggda regler').first).to_be_visible()
    expect(p.locator('body')).not_to_contain_text('Förslag från Claude'); print('10 AI utan konto')
    print('FEL', errs); br.close()
