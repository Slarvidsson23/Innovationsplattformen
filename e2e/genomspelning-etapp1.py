import sys
from playwright.sync_api import sync_playwright, expect

BASE = 'http://localhost:4174/#'
OUT = '/home/claude/e2e/shots'
errors = []

def login(page, who):
    page.select_option('#login', who)
    page.wait_for_timeout(150)

def shot(page, name):
    page.screenshot(path=f'{OUT}/{name}.png', full_page=True)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1280, 'height': 900})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: d.accept())

    page.goto(BASE + '/')
    shot(page, '01-start')

    # 1. Lina, utan inloggning först: utkast på enheten
    page.click('text=Beskriv vad som behöver fungera bättre')
    page.fill('textarea', 'Besökare som kommer till kvällsarrangemang för första gången')
    page.click('text=Nästa fråga')
    page.fill('textarea', 'De hittar inte ingången och kommer för sent.')
    page.click('text=Nästa fråga')
    page.click('text=Det vet vi inte ännu')  # fråga 3: vad har ni sett
    for _ in range(3):
        page.click('text=Nästa fråga') if page.locator('text=Nästa fråga').count() else page.click('text=Visa mitt utkast')
    if page.locator('text=Visa mitt utkast').count():
        page.click('text=Visa mitt utkast')
    expect(page.locator('h1')).to_contain_text('Du har ännu inte skickat det till någon')
    expect(page.locator('text=Sparat på den här enheten')).to_be_visible()
    advice = page.locator('section[aria-labelledby=rad]').inner_text()
    assert 'tvekar' in advice.lower() and 'kvällsarrangemang' in advice.lower(), advice
    assert 'byte' not in advice.lower()
    shot(page, '02-utkast-enhet')

    # Logga in som Lina: utkastet flyttas till kontot vid nästa ändring, och hon ber om besked
    login(page, 'lina')
    page.fill('#titel', 'Besökare hittar inte till kvällsarrangemang')
    page.click('text=Be om besked från stödet')
    k=page.locator('#kontroll')
    if k.locator('button:has-text("Övrigt")').count(): k.locator('button:has-text("Övrigt")').click()
    page.click('button:has-text("Skicka till mottagningen")'); page.wait_for_timeout(300)
    expect(page.locator('h1')).to_contain_text('Skickat till mottagningen')
    shot(page, '03-kvitto')

    # 2. Erik ger besked
    login(page, 'erik')
    page.goto(BASE + '/samordning')
    expect(page.locator('text=Besökare hittar inte till kvällsarrangemang')).to_be_visible()
    shot(page, '04-samordning')
    page.click('text=Besökare hittar inte till kvällsarrangemang')
    page.select_option('#typ', 'utforskning')
    page.fill('#skal', 'Viktigt men ännu otydligt. Ett samtal hjälper oss att avgränsa.')
    page.fill('#nasta', 'Erik ringer Lina senast fredag')
    page.click('text=Lämna beskedet')
    expect(page.locator('text=Besked · Kort utforskning')).to_be_visible()

    # 3. Anna svarar inte nu på trafikfrågan
    login(page, 'anna')
    page.goto(BASE + '/idag')
    expect(page.locator('text=Fråga till dig').first).to_be_visible()
    shot(page, '05-anna-idag')
    page.click('text=Vilka visningslägen finns i trafikinformationen vid störning?')
    expect(page.locator('text=Du ser bara det som gäller din fråga')).to_be_visible()
    assert page.locator('text=Resenärer som behöver byta').count() == 0, 'mottagaren ser för mycket'
    shot(page, '06-anna-mottagarvy')
    page.click('button:has-text("Inte nu")')
    page.click('text=Lämna beskedet inte nu')
    expect(page.locator('text=Ditt besked är lämnat').first).to_be_visible()

    # 4. Erik lämnar tillbaka med besked
    login(page, 'erik')
    page.goto(BASE + '/behov/behov-trafik')
    page.click('text=Lämna tillbaka med besked och val')
    page.wait_for_timeout(200)

    # 5. Sara väljer en annan väg och bekräftar sammanfattningen
    login(page, 'sara')
    page.goto(BASE + '/behov/behov-trafik')
    expect(page.locator('text=Frågan kan prövas igen tidigast')).to_be_visible()
    page.check('text=Pröva en annan väg nu')
    page.check('text=Vänta och ta ställning igen')
    page.click('button:text-is("Fortsätt")')
    expect(page.locator('text=Det här händer om du bekräftar')).to_be_visible()
    shot(page, '07-sara-sammanfattning')
    page.click('button:has-text("Bekräfta")')
    page.wait_for_timeout(200)

    # 6. Jonas tar stegen, Erik föreslår avslut, Jonas ber om mer stöd, Erik ger besked
    login(page, 'jonas')
    page.goto(BASE + '/idag')
    expect(page.locator('text=Föreslaget till dig').first).to_be_visible()
    shot(page, '08-jonas-idag')
    page.goto(BASE + '/behov/behov-trafik')
    page.click('role=tab[name="Mitt nästa steg"]')
    while page.locator('button:has-text("Jag tar det")').count():
        page.locator('button:has-text("Jag tar det")').first.click()
        page.wait_for_timeout(150)
    page.locator('summary:has-text("Registrera att verksamheten")').click()
    page.fill('#obs', 'Jonas ledde test 2. Teamet tolkade utfallet och föreslog nästa beslut.')
    page.click('button:has-text("Registrera")')
    page.wait_for_timeout(150)

    login(page, 'erik')
    page.goto(BASE + '/behov/behov-trafik')
    page.click('button:has-text("Föreslå avslut")')
    page.wait_for_timeout(150)

    login(page, 'jonas')
    page.goto(BASE + '/behov/behov-trafik')
    expect(page.locator('h3:has-text("Är ni redo att fortsätta själva?")')).to_be_visible()
    shot(page, '09-jonas-avslut')
    page.click('text=Vi behöver stöd lite till')
    page.fill('#mer', 'Vi behöver hjälp att tolka test 3.')
    page.click('text=Skicka begäran')
    page.wait_for_timeout(150)

    login(page, 'erik')
    page.goto(BASE + '/behov/behov-trafik')
    page.fill('#svar-mer', 'Stödet upphör enligt överenskommelsen. Idékoordinatorn hjälper er med tolkningen.')
    page.click('button:has-text("Stödet upphör enligt överenskommelsen")')
    page.wait_for_timeout(300)
    print('TOASTS:', page.locator('.toast').all_inner_texts())
    shot(page, '09b-erik-beslut')

    login(page, 'jonas')
    page.goto(BASE + '/behov/behov-trafik')
    expect(page.locator('text=Besked om mer stöd:')).to_be_visible()
    expect(page.locator('text=Verksamheten leder arbetet').first).to_be_visible()
    shot(page, '10-jonas-efter-avslut')

    # Mobil
    m = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True)
    mp = m.new_page()
    mp.goto(BASE + '/guide')
    mp.screenshot(path=f'{OUT}/11-mobil-guide.png')
    b.close()

print('KONSOLFEL:', errors)
print('KLART')
