# Genomspelning efter granskningen: regionens organisation, inflöde i Idag, åtkomstmatrisen,
# progressiv visning, fem menyval och mobil. Kör mot `npx vite preview --port 4174`.
from playwright.sync_api import sync_playwright, expect
B='http://localhost:4174/#'
errs=[]
def login(p, who): p.select_option('#login', who); p.wait_for_timeout(200)
with sync_playwright() as pw:
    br=pw.chromium.launch(); p=br.new_page(viewport={'width':1280,'height':900})
    p.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(B+'/'); p.evaluate('localStorage.clear()'); p.goto(B+'/'); p.wait_for_timeout(300)

    # 1 Utloggad: funktioner och placering syns, personnamn gör det inte
    p.goto(B+'/stod'); p.wait_for_timeout(300)
    expect(p.locator('h3:has-text("Juridiska enheten")')).to_be_visible()
    expect(p.locator('main >> text=Anna Berg')).to_have_count(0); print('1 kontakter kräver inloggning')

    # 2 Mottagningen ser inflödet i Idag, sorterat med besked senast
    login(p,'erik'); p.goto(B+'/idag'); p.wait_for_timeout(300)
    # Behov som ingen tagit blir ett gemensamt kort, inte samma uppgift hos alla i mottagningen.
    expect(p.locator('text=har ingen som håller i beskedet').first).to_be_visible()
    p.goto(B+'/samordning/tur'); p.wait_for_timeout(300)
    expect(p.locator('text=Invånare kan inte boka om sin tid digitalt').first).to_be_visible(); print('2 inflöde i Idag')

    # 3 Blind bedömning: Nora ser inte Eriks omdömen innan hon gjort sin egen
    # Exempeldatan har redan en bedömning från Nora. Samir har inte gjort sin.
    login(p,'samir'); p.goto(B+'/behov/behov-ombokning'); p.wait_for_timeout(300)
    expect(p.locator('text=Deras omdömen visas när du har sparat din egen')).to_be_visible()
    expect(p.locator('#bed-h ~ * table')).to_have_count(0); print('3 blind bedömning')

    # 4 Fem menyval och ingen Översikt för medarbetare
    login(p,'david'); p.goto(B+'/idag'); p.wait_for_timeout(300)
    links=p.locator('nav.nav a').all_inner_texts(); assert [l.strip().split('\n')[0] for l in links]==['Idag','Behov','Stöd och lärande','Min profil'], links
    p.goto(B+'/oversikt'); p.wait_for_timeout(200); expect(p.locator('text=är till för stödteamet och ledningen')).to_be_visible(); print('4 meny och åtkomst')

    # 5 Byt nivå i profilen: verksamhetschef ser Översikt
    p.goto(B+'/profil'); p.wait_for_timeout(300)
    p.select_option('#org-n','verksamhetschef'); p.click('section:has(#plats) button:has-text("Spara")'); p.wait_for_timeout(300)
    expect(p.locator('nav.nav a:has-text("Översikt")')).to_be_visible()
    p.goto(B+'/oversikt/landskap'); p.wait_for_timeout(300); expect(p.locator('#ls')).to_be_visible(); print('5 nivå styr översikt')

    # 6 Stödroll i profilen: Tove blir upphandlare och syns i katalogen
    login(p,'tove'); p.goto(B+'/profil'); p.wait_for_timeout(300)
    p.select_option('#org-r','upphandlare'); p.click('section:has(#plats) button:has-text("Spara")'); p.wait_for_timeout(300)
    p.goto(B+'/stod'); p.wait_for_timeout(300)
    expect(p.locator('article:has(h3:has-text("Inköp och upphandling"))')).to_contain_text('Tove Strand'); print('6 stödroll i katalogen')

    # 7 Sökning i Behov följer åtkomsten
    login(p,'anna'); p.goto(B+'/behov'); p.wait_for_timeout(300)
    expect(p.locator('.ncard >> text=En fråga till mig').first).to_be_visible()
    p.fill('.fbar input[type=search]','visningslägen'); p.wait_for_timeout(200); expect(p.locator('.ncard')).to_have_count(1)
    p.fill('.fbar input[type=search]','kundservice efter störningar'); p.wait_for_timeout(200); expect(p.locator('text=Inga behov matchar sökningen')).to_be_visible()
    p.fill('.fbar input[type=search]',''); print('7 sökning följer åtkomst')

    # 8 Personnummer stoppar inskick
    login(p,'david'); p.goto(B+'/guide?ny=1'); p.wait_for_timeout(300)
    p.fill('textarea','Patienten 19850101-1234 missade sin tid'); expect(p.locator('text=Det ser ut som ett personnummer')).to_be_visible(); print('8 personnummer')

    # 9 Mobil: ingen sidledsscroll, sidhuvudet följer inte med
    m=br.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
    m.goto(B+'/'); m.select_option('#login','jonas'); m.goto(B+'/behov/behov-trafik'); m.wait_for_timeout(500)
    assert m.evaluate('document.documentElement.scrollWidth')<=390
    assert m.evaluate("getComputedStyle(document.querySelector('.topbar')).position")=='static'
    assert m.evaluate("document.querySelector('.topbar').getBoundingClientRect().height")<120; print('9 mobil')
    # 10 Processkarta, filter och tavla, mått och medaljer
    login(p,'erik'); p.goto(B+'/behov'); p.wait_for_timeout(300)
    p.click('.facet:has-text("Förvaltning") > summary'); p.click('.facet-opt:has-text("Trafik och samhälle")'); p.wait_for_timeout(200)
    expect(p.locator('.achip:has-text("Trafik och samhälle")')).to_be_visible(); n=p.locator('.ncard').count(); assert n>=2, n
    p.click('button:has-text("Tavla")'); p.wait_for_timeout(200); expect(p.locator('.board-col')).to_have_count(7)
    p.click('text=Rensa alla'); p.click('button:has-text("Kort")'); print('10 filter och tavla')
    p.goto(B+'/process'); p.wait_for_timeout(300); p.click('.pnode:has-text("Pröva i liten skala")'); p.wait_for_timeout(200)
    expect(p.locator('#steg-h')).to_have_text('Pröva i liten skala'); expect(p.locator('text=Korta förbättringscykler')).to_be_visible(); print('11 processkarta')
    login(p,'malin'); p.goto(B+'/matt'); p.wait_for_timeout(300); expect(p.locator('.kpi')).to_have_count(11); print('12 mål och mått')
    login(p,'lina'); p.goto(B+'/matt'); p.wait_for_timeout(200); expect(p.locator('.kpi')).to_have_count(0)
    login(p,'jonas'); p.goto(B+'/medaljer'); p.wait_for_timeout(300); expect(p.locator('.medal-card')).to_have_count(18); print('13 medaljer')
    login(p,'david'); p.goto(B+'/guide?ny=1'); p.wait_for_timeout(200)
    for i,t in enumerate(['Patienter som ska boka om sin tid','Vi behöver en app för ombokning','Många samtal','Inget','Färre uteblivna besök','Var börjar vi?']):
        p.fill('textarea', t); p.click('button:has-text("Nästa fråga"), button:has-text("Visa mitt utkast")'); p.wait_for_timeout(120)
    expect(p.locator('text=Beskrivet som en lösning?')).to_be_visible(); expect(p.locator('.ai-card .tag:has-text("föreslås")')).to_be_visible(); print('14 AI-förslag')
    print('FEL', errs); br.close()
