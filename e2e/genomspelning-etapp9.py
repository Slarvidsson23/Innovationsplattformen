# Genomspelning: underlag inför test, framsyn, redaktion, utskrift och allmän handling, kö och påminnelser i skala.
from playwright.sync_api import sync_playwright, expect
import os
B='http://localhost:4174/#'
errs=[]
os.makedirs('/tmp/etapp9', exist_ok=True)
def shot(p, n): p.screenshot(path=f'/tmp/etapp9/{n}.png', full_page=False)
def login(p, who): p.select_option('#login', who); p.wait_for_timeout(200)
with sync_playwright() as pw:
    br=pw.chromium.launch(); p=br.new_page(viewport={'width':1280,'height':900}, accept_downloads=True)
    p.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(B+'/'); p.evaluate('localStorage.clear()'); p.reload(); p.wait_for_timeout(400)

    # 1 Kö: vem står på tur, ta ett behov, fördela
    login(p,'erik'); p.goto(B+'/samordning'); p.wait_for_timeout(500)
    n=p.locator('.queue-row').count(); assert n>15, n
    expect(p.locator('.queue-row.late').first).to_be_visible()
    p.click('.facet:has-text("Ansvarig") > summary'); p.click('.facet-opt:has-text("Ingen ännu")'); p.wait_for_timeout(200)
    before=p.locator('.queue-row').count()
    first=p.locator('.queue-row').first.locator('.queue-main a').inner_text()
    p.locator('.queue-row').first.locator('button:has-text("Ta")').click(); p.wait_for_timeout(300)
    assert p.locator('.queue-row').count()==before-1
    p.click('text=Rensa alla'); p.wait_for_timeout(200)
    row=p.locator('.queue-row', has_text=first).first
    expect(row.locator('select')).to_have_value('erik')
    row.locator('select').select_option('jenny'); p.wait_for_timeout(300)
    expect(p.locator('.toast').last).to_contain_text('Jenny Falk har fått behovet'); shot(p,'01-kö'); print('1 kö och fördelning')

    # 2 Påminnelser: påminn, påminn alla, lyft
    p.goto(B+'/samordning/paminn'); p.wait_for_timeout(500)
    f=p.locator('.follow').count(); assert f>8, f
    p.locator('.follow:not(.follow-escalate) button:has-text("Påminn"):not([disabled])').first.click(); p.wait_for_timeout(300)
    expect(p.locator('.toast').last).to_contain_text('är påmind')
    esc=p.locator('.follow-escalate button:has-text("Lyft till")').first
    expect(esc).to_be_visible(); esc.click(); p.wait_for_timeout(300)
    expect(p.locator('.toast').last).to_contain_text('Frågan är lyft till')
    bulk=p.locator('button:has-text("som inte påmints")')
    if bulk.count(): bulk.click(); p.wait_for_timeout(500)
    shot(p,'02-paminnelser'); print('2 påminnelser och lyft')

    # 3 Utforska och testa: fem frågor, fyra fält, överlämning med bakgrund
    p.goto(B+'/behov/behov-kallelser'); p.wait_for_timeout(400)
    p.get_by_role('tab', name='Utforska och testa').click(); p.wait_for_timeout(300)
    expect(p.locator('#fem-fragor')).to_be_visible(); expect(p.locator('#tester')).to_be_visible()
    p.click('#sammanfattning button:has-text("Fyll i de fyra fälten")')
    for k,v in {'seen':'Var femte återbesök uteblev.','interpret':'Patienter vet inte hur de bokar om.','unknown':'Om det gäller andra mottagningar.','propose':'Testa en kallelse där ombokningen står först.'}.items(): p.fill(f'#sum-{k}', v)
    p.click('#sammanfattning button:has-text("Spara")'); p.wait_for_timeout(300)
    p.click('#sammanfattning button:has-text("Revidera")'); p.fill('#sum-interpret', 'Patienter vet att de har en tid men inte vem de ska ringa.'); p.click('#sammanfattning button:has-text("Spara")'); p.wait_for_timeout(300)
    p.click('#sammanfattning summary:has-text("Vad utforskningen tillförde")'); expect(p.locator('#sammanfattning .diff-new')).to_contain_text('vem de ska ringa'); shot(p,'03-utforska')
    p.click('role=tab[name="Allt i behovet"]'); p.wait_for_timeout(300)
    if not p.locator('#overlamningar[open]').count(): p.click('#overlamningar > summary')
    p.click('button:has-text("+ Lämna över en fråga")'); p.select_option('#ov-till', 'maria'); p.fill('#ov-q', 'Får vi skicka ombokningslänken med sms?'); p.fill('#ov-w', 'Ja eller nej'); p.fill('#ov-a', 'Om vi testar sms med länk eller ringer upp')
    expect(p.locator('label.check:has-text("Skicka med de fyra fälten") input')).to_be_checked(); p.click('button:text-is("Lämna över")'); p.wait_for_timeout(300)
    login(p,'maria'); p.goto(B+'/behov/behov-kallelser'); p.wait_for_timeout(400)
    expect(p.locator('text=Bakgrund från teamet')).to_be_visible(); expect(p.locator('text=vem de ska ringa')).to_be_visible()
    expect(p.locator('text=Var femte återbesök uteblev')).to_be_visible(); shot(p,'04-mottagare'); print('3 fem frågor, fyra fält och bakgrund till mottagaren')

    # 4 Framsyn: utmaningsfråga, signal med osäkerhet, scenario till behov
    login(p,'lina'); p.goto(B+'/framsyn'); p.wait_for_timeout(400)
    expect(p.locator('button:has-text("Ställ en utmaningsfråga")')).to_have_count(0)
    login(p,'malin'); p.goto(B+'/framsyn/fragor'); p.wait_for_timeout(300)
    p.click('button:has-text("Ställ en utmaningsfråga")'); p.fill('#utm-q', 'Hur når vi invånare som inte använder digitala kanaler?'); p.fill('#utm-why', 'Kanalstrategin för nästa år')
    p.click('button:has-text("Publicera frågan")'); p.wait_for_timeout(300)
    expect(p.locator('.challenge').first).to_contain_text('inte använder digitala kanaler'); shot(p,'05-utmaningar')
    login(p,'saga'); p.goto(B+'/framsyn/scenarier'); p.wait_for_timeout(300)
    p.click('button:has-text("Nytt scenario")'); p.fill('#sc-t', 'Färre bilar på landsbygden'); p.fill('#sc-p', 'Anta att fler äldre på landsbygden slutar köra bil.')
    p.fill('#sc-vn-0', 'Långsamt'); p.fill('#sc-vt-0', 'Några färre bilar varje år, och anhöriga skjutsar.'); p.fill('#sc-vn-1', 'Snabbt'); p.fill('#sc-vt-1', 'Många slutar köra samtidigt när bensinen blir dyrare.')
    p.fill('#sc-a', 'Äldre på landsbygden som behöver vård'); p.fill('#sc-c', 'Fler sjukresor och missade besök på vårdcentralen')
    p.select_option('#sc-u', 'utm-resmonster'); p.click('button:has-text("Dela scenariot")'); p.wait_for_timeout(300)
    card=p.locator('.scenario', has_text='Färre bilar på landsbygden'); expect(card).to_be_visible()
    card.locator('a:has-text("Formulera ett behov")').click(); p.wait_for_timeout(500)
    expect(p.locator('textarea').first).to_have_value('Äldre på landsbygden som behöver vård'); shot(p,'06-scenario-behov'); print('4 utmaningsfråga, scenario och behov')

    # 5 Redaktion: ändra ett tips, dölj och återställ, ge rollen
    login(p,'lina'); p.goto(B+'/redaktion'); p.wait_for_timeout(300); expect(p.locator('text=En administratör ger rollen redaktör')).to_be_visible()
    login(p,'linnea'); p.goto(B+'/redaktion/metoder/test'); p.wait_for_timeout(400)
    p.fill('#ed-tip', 'Skriv förutsägelsen innan ni börjar, och be en kollega läsa den.'); p.click('button:has-text("Spara")'); p.wait_for_timeout(300)
    p.goto(B+'/metod/test'); p.wait_for_timeout(300); expect(p.locator('text=be en kollega läsa den')).to_be_visible()
    p.goto(B+'/redaktion/stod/vardhygien'); p.wait_for_timeout(300); expect(p.locator('#ed-name')).to_have_value('Vårdhygien')
    p.goto(B+'/stod'); p.wait_for_timeout(300); expect(p.locator('text=Vårdhygien').first).to_be_visible()
    p.goto(B+'/redaktion/metoder/test'); p.wait_for_timeout(300); p.click('button:has-text("Återställ grundinnehållet")'); p.wait_for_timeout(300)
    p.goto(B+'/metod/test'); p.wait_for_timeout(300); expect(p.locator('text=be en kollega läsa den')).to_have_count(0); shot(p,'07-redaktion')
    login(p,'nora'); p.goto(B+'/admin/roller'); p.wait_for_timeout(300); p.fill('.fbar input[type=search]', 'Hanna'); p.wait_for_timeout(200)
    p.check('input[aria-label="Redaktör för Hanna Bergqvist"]'); p.wait_for_timeout(300)
    p.goto(B+'/admin/logg'); p.wait_for_timeout(300); expect(p.locator('text=Fick rollen redaktör').first).to_be_visible(); print('5 redaktion och rollen redaktör')

    # 6 Utskrift och PDF
    login(p,'helena'); p.goto(B+'/behov/behov-kallelser'); p.wait_for_timeout(300); p.click('a:has-text("Skriv ut eller PDF")'); p.wait_for_timeout(500)
    expect(p.locator('.paper')).to_contain_text('Behovet med egna ord'); expect(p.locator('.paper')).to_contain_text('Överlämning av utforskningen')
    with p.expect_download() as d: p.click('button:has-text("Ladda ned PDF")')
    path=d.value.path(); head=open(path,'rb').read(5); assert head==b'%PDF-', head; assert d.value.suggested_filename.startswith('Behovskort'), d.value.suggested_filename
    p.click('role=tab[name="Uppdragskort"]'); p.wait_for_timeout(300); expect(p.locator('.paper')).to_contain_text('Förmågor ni övar på'); shot(p,'08-utskrift')
    expect(p.locator('role=tab[name="Som allmän handling"]')).to_have_count(0); print('6 behovskort och uppdragskort som PDF')

    # 7 Allmän handling: registrator prövar, maskerar och lämnar ut
    login(p,'elin'); p.goto(B+'/diarium'); p.wait_for_timeout(300)
    p.fill('.fbar input[type=search]', 'Patienter missar återbesök'); p.wait_for_timeout(200)
    p.locator('a:has-text("Lämna ut")').first.click(); p.wait_for_timeout(600)
    expect(p.locator('h1:has-text("Allmän handling")')).to_be_visible()
    p.click('button:has-text("Ladda ned PDF")'); p.wait_for_timeout(300)
    expect(p.locator('.toast.fel').last).to_contain_text('sekretessprövningen')
    p.locator('fieldset label.check').first.locator('input').check(); p.fill('#skal', 'Offentlighets- och sekretesslagen')
    expect(p.locator('.paper .masked').first).to_be_visible()
    p.check('label.check:has-text("Jag har prövat sekretessen") input')
    with p.expect_download() as d: p.click('button:has-text("Ladda ned PDF")')
    assert d.value.suggested_filename.startswith('Allman handling IP'), d.value.suggested_filename
    expect(p.locator('.paper')).not_to_contain_text('Öppna åtaganden'); shot(p,'09-allman-handling')
    p.goto(B+'/admin/logg'); p.wait_for_timeout(300); expect(p.locator('td >> text=Lämnade ut handling').first).to_be_visible(); print('7 allmän handling med sekretessprövning och logg')

    # 8 Tillgänglighetsredogörelse och meddelanden
    login(p,'lina'); p.click('footer >> text=Tillgänglighet'); p.wait_for_timeout(400)
    expect(p.locator('h1:has-text("Tillgänglighetsredogörelse")')).to_be_visible(); expect(p.locator('text=delvis förenlig')).to_be_visible()
    p.fill('#a11y-sida', 'Kartan i översikten'); p.fill('#a11y-text', 'Jag kan inte se vilka prickar som är mina med skärmläsare.'); p.click('button:has-text("Skicka anmälan")'); p.wait_for_timeout(300)
    p.locator('.toast button[aria-label="Stäng meddelandet"]').last.click(); p.wait_for_timeout(200)
    expect(p.locator('#senaste')).to_be_visible()
    login(p,'nora'); p.goto(B+'/idag'); p.wait_for_timeout(400); expect(p.locator('text=Brist i tillgängligheten anmäld').first).to_be_visible(); print('8 tillgänglighet och anmälan')

    # 9 Mobil: nya sidor utan sidledsrullning
    m=br.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
    m.on('pageerror', lambda e: errs.append(str(e)))
    m.goto(B+'/'); m.select_option('#login','erik'); m.wait_for_timeout(300)
    for path in ['/samordning', '/samordning/paminn', '/framsyn', '/framsyn/scenarier', '/behov/behov-kallelser/utskrift/behovskort', '/tillganglighet']:
        m.goto(B+path); m.wait_for_timeout(500)
        w=m.evaluate('document.documentElement.scrollWidth'); assert w<=392, (path, w)
    m.goto(B+'/'); m.select_option('#login','linnea'); m.goto(B+'/redaktion/metoder/intervju'); m.wait_for_timeout(500)
    assert m.evaluate('document.documentElement.scrollWidth')<=392; print('9 mobil')

    print('FEL', [e for e in errs if 'favicon' not in e]); br.close()
