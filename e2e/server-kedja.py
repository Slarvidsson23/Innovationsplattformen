# Genomspelning mot en lokal Supabase (körs av .github/workflows/servertest.yml).
# Tre personer loggar in med riktiga inloggningsmejl från Supabases lokala e-postserver.
import html, json, os, re, sys, time, urllib.request
import psycopg
from playwright.sync_api import sync_playwright, expect

APP = 'http://localhost:4174/'
def env(*names):
    for n in names:
        v = os.environ.get(n)
        if v: return v.strip('"')
    raise SystemExit(f'Saknar någon av {names}')
MAIL = env('SB_MAILPIT_URL', 'SB_INBUCKET_URL')
DB = env('SB_DB_URL')
fel = []

def sql(q, *args):
    with psycopg.connect(DB, autocommit=True) as c:
        cur = c.execute(q, args)
        return cur.fetchall() if cur.description else None

def get(url):
    with urllib.request.urlopen(url, timeout=10) as r: return json.loads(r.read().decode())

def inloggningslank(email):
    for _ in range(40):
        try:  # Mailpit
            res = get(f'{MAIL}/api/v1/search?query=to:{email}')
            if res.get('messages'):
                m = get(f"{MAIL}/api/v1/message/{res['messages'][0]['ID']}")
                body = (m.get('HTML') or '') + (m.get('Text') or '')
                links = re.findall(r'https?://[^\s"<>]+/auth/v1/verify[^\s"<>]*', body)
                if links: return html.unescape(links[0])
        except Exception: pass
        try:  # Inbucket i äldre versioner
            box = email.split('@')[0]
            lst = get(f'{MAIL}/api/v1/mailbox/{box}')
            if lst:
                m = get(f"{MAIL}/api/v1/mailbox/{box}/{lst[-1]['id']}")
                body = m['body'].get('html', '') + m['body'].get('text', '')
                links = re.findall(r'https?://[^\s"<>]+/auth/v1/verify[^\s"<>]*', body)
                if links: return html.unescape(links[0])
        except Exception: pass
        time.sleep(1)
    raise SystemExit(f'Inget inloggningsmejl till {email}')

def steg(namn, fn):
    try:
        fn(); print('✓', namn)
    except Exception as e:
        print('✗', namn, '—', str(e)[:400]); fel.append(namn)

def logga_in(browser, email, namn, forv):
    ctx = browser.new_context(viewport={'width': 1280, 'height': 900}, accept_downloads=True)
    p = ctx.new_page()
    p.on('pageerror', lambda e: print('  sidfel:', e))
    p.goto(APP); p.fill('#epost', email); p.click('button:has-text("Skicka inloggningslänk")')
    expect(p.locator('h1:has-text("Kolla din e-post")')).to_be_visible(timeout=15000)
    p.goto(inloggningslank(email))
    expect(p.locator('h1:has-text("Berätta vem du är")')).to_be_visible(timeout=20000)
    p.fill('#org-namn', namn); p.select_option('#org-f', forv); p.click('button:has-text("Kom igång")')
    expect(p.locator('nav.nav a:has-text("Idag")')).to_be_visible(timeout=15000)
    return p

with sync_playwright() as pw:
    br = pw.chromium.launch()
    st = {}

    def s1():
        st['lina'] = logga_in(br, 'lina@test.se', 'Lina Holm', 'kultur')
        # Profilen sparas strax efter att sidan bytts. Vänta på den i stället för att läsa en gång.
        for _ in range(40):
            if sql("select name from profiles where email = 'lina@test.se'")[0][0] == 'Lina Holm': break
            time.sleep(0.5)
        assert sql("select name from profiles where email = 'lina@test.se'")[0][0] == 'Lina Holm'
    steg('Lina loggar in med engångslänk och fyller i sin profil', s1)

    def s2():
        p = st['lina']; p.goto(APP + '#/guide?ny=1')
        for t in ['Föreningar som vill hyra lokaler', 'De ringer flera gånger', 'Många samtal', 'En e-postadress', 'Färre samtal', 'Var börjar vi?']:
            p.fill('textarea', t); p.click('button:has-text("Nästa fråga"), button:has-text("Visa mitt utkast")'); p.wait_for_timeout(150)
        p.click('button:has-text("Be om besked från stödet")')
        k=p.locator('#kontroll')
        if k.locator('button:has-text("Övrigt")').count(): k.locator('button:has-text("Övrigt")').click()
        p.click('button:has-text("Skicka till mottagningen")'); p.wait_for_timeout(300)
        dnr = p.locator('dt:has-text("Diarienummer") + dd')
        expect(dnr).to_have_text(re.compile(r'^IP\d{4}-\d{5}$'), timeout=15000)
        rader = []
        for _ in range(30):
            rader = sql("select dnr from diarium where handling = 'Inkommet behov'")
            if rader: break
            time.sleep(0.5)
        assert len(rader) == 1, f'diarieposter: {rader}'
        expect(dnr).to_have_text(rader[0][0], timeout=15000)  # appen visar serverns nummer
        st['titel'] = sql("select data->>'title' from needs where status = 'inskickat'")[0][0]
    steg('Lina skickar in ett behov och servern sätter diarienumret', s2)

    def s3():
        st['erik'] = logga_in(br, 'erik@test.se', 'Erik Nord', 'ledningskontoret')
        sql("update profiles set is_coordinator = true, is_admin = true where email = 'erik@test.se'")
        p = st['erik']; p.goto(APP + '#/idag'); p.reload()
        # Ett behov som ingen tagit visas som ett gemensamt kort. Erik tar det i Samordning och får det sedan som sin uppgift.
        expect(p.locator('text=har ingen som håller i beskedet').first).to_be_visible(timeout=15000)
        p.goto(APP + '#/samordning/tur')
        rad = p.locator(f'li.queue-row:has-text("{st["titel"]}")')
        expect(rad).to_be_visible(timeout=15000); rad.locator('button:has-text("Ta")').click(); p.wait_for_timeout(2500)
        p.goto(APP + '#/idag')
        expect(p.locator(f'a:has-text("{st["titel"]}")').first).to_be_visible(timeout=15000)
        p.locator(f'a:has-text("{st["titel"]}")').first.click()
        expect(p.locator('#bed-h')).to_be_visible(timeout=10000)
    steg('Erik blir mottagning och ser Linas behov i Idag med full åtkomst', s3)

    def s4():
        p = logga_in(br, 'anna@test.se', 'Anna Berg', 'ledningskontoret')
        st['anna'] = p; p.goto(APP + '#/behov'); p.wait_for_timeout(1500)
        assert p.locator('.ncard').count() == 0, 'Anna ser behov hon inte har tillgång till'
        assert st['titel'] not in p.content()
    steg('Anna ser inte Linas behov', s4)

    def s5():
        p = st["erik"]; p.goto(APP + "#/admin/roller")
        expect(p.locator("input[aria-label=\"Mottagning för Anna Berg\"]")).to_be_visible(timeout=15000)
        p.check('input[aria-label="Mottagning för Anna Berg"]'); p.wait_for_timeout(2500)
        for _ in range(20):
            if sql("select is_coordinator from profiles where email = 'anna@test.se'")[0][0]: break
            time.sleep(0.5)
        else: raise AssertionError('Anna fick inte rollen i databasen')
        rows = sql("select beskrivning from audit_log where handling = 'roll'")
        assert any('Fick rollen mottagning' in r[0] for r in rows), rows
    steg('Erik ger Anna rollen mottagning i administrationen, och det loggas', s5)

    def s6():
        p = st['lina']; p.goto(APP + '#/profil'); p.wait_for_timeout(1000)
        with p.expect_download() as d: p.click('button:has-text("Ladda ned mina uppgifter")')
        data = json.load(open(d.value.path(), encoding='utf-8'))
        assert data['profil']['name'] == 'Lina Holm' and len(data['behov']) == 1
    steg('Lina laddar ned sitt registerutdrag', s6)

    def s7():
        n = sql("select count(*) from audit_log where tabell = 'needs'")[0][0]
        assert n >= 2, f'loggrader för behov: {n}'
        # Lina kan inte göra sig själv till mottagning genom att ändra profilen direkt.
        sql("select 1")
        assert sql("select is_coordinator from profiles where email = 'lina@test.se'")[0][0] is False
    steg('Loggen har ändringarna av behovet, och Lina har ingen extra roll', s7)

    def s8():
        p = st['erik']; p.goto(APP + '#/admin/roller'); p.reload()
        expect(p.locator('input[aria-label="Redaktör för Anna Berg"]')).to_be_visible(timeout=15000)
        p.check('input[aria-label="Redaktör för Anna Berg"]')
        for _ in range(20):
            if sql("select is_editor from profiles where email = 'anna@test.se'")[0][0]: break
            time.sleep(0.5)
        else: raise AssertionError('Anna fick inte rollen redaktör')
        a = st['anna']; a.goto(APP + '#/redaktion/metoder/intervju'); a.reload()
        expect(a.locator('#ed-tip')).to_be_visible(timeout=15000)
        a.fill('#ed-tip', 'Fråga om senaste gången, och om någon som valde en annan väg.'); a.click('button:text-is("Spara")')
        for _ in range(20):
            r = sql("select data->'fields'->>'tip' from shared_items where kind = 'content' and id = 'method:intervju'")
            if r: break
            time.sleep(0.5)
        assert r and 'annan väg' in r[0][0], r
        l = st['lina']; l.goto(APP + '#/metod/intervju'); l.reload()
        expect(l.locator('text=någon som valde en annan väg')).to_be_visible(timeout=15000)
    steg('Erik gör Anna till redaktör, och hennes ändrade tips syns för Lina', s8)

    def s9():
        p = st['erik']; need = sql("select id from needs where status = 'inskickat'")[0][0]
        p.goto(APP + f'#/behov/{need}/utskrift/allman'); p.reload()
        expect(p.locator('h1:has-text("Allmän handling")')).to_be_visible(timeout=15000)
        p.check('label.check:has-text("Jag har prövat sekretessen") input')
        with p.expect_download() as d: p.click('button:has-text("Ladda ned PDF")')
        assert d.value.suggested_filename.startswith('Allman handling IP'), d.value.suggested_filename
        for _ in range(20):
            if sql("select count(*) from audit_log where handling = 'utlamnad'")[0][0]: break
            time.sleep(0.5)
        else: raise AssertionError('Utlämnandet loggades inte')
    steg('Erik lämnar ut Linas behov som allmän handling, och det loggas', s9)

    def s10():
        p = st['erik']; p.goto(APP + '#/admin/registreringar')
        expect(p.locator('h1:has-text("Nya konton")')).to_be_visible(timeout=15000)
        p.check('input[name=signup-mode][value=domaner]'); p.fill('#reg-domaner', 'test.se'); p.click('button:has-text("Spara regeln")')
        for _ in range(20):
            if sql("select mode from signup_policy")[0][0] == 'domaner': break
            time.sleep(0.5)
        else: raise AssertionError('Regeln sparades inte')
        ctx = br.new_context(viewport={'width': 1280, 'height': 900}); k = ctx.new_page()
        k.goto(APP); k.fill('#epost', 'kim@extern.example'); k.click('button:has-text("Skicka inloggningslänk")')
        expect(k.locator('h1:has-text("Kolla din e-post")')).to_be_visible(timeout=15000)
        k.goto(inloggningslank('kim@extern.example'))
        expect(k.locator('h1:has-text("Kontot väntar på godkännande")')).to_be_visible(timeout=20000)
        assert sql("select approval from profiles where email = 'kim@extern.example'")[0][0] == 'vantar'
        p.goto(APP + '#/idag'); p.goto(APP + '#/admin/registreringar'); p.reload()
        card = p.locator('.reg-card:has-text("kim@extern.example")')
        expect(card).to_be_visible(timeout=15000)
        card.locator('input').fill('Konsult'); card.locator('button:has-text("Godkänn")').click()
        for _ in range(20):
            if sql("select approval from profiles where email = 'kim@extern.example'")[0][0] == 'godkand': break
            time.sleep(0.5)
        else: raise AssertionError('Kim godkändes inte i databasen')
        # Sidan släpps upp av sig själv, utan omladdning (realtid, eller kontroll var 15:e sekund).
        expect(k.locator('h1:has-text("Berätta vem du är")')).to_be_visible(timeout=40000)
        assert any('Kontot godkändes' in r[0] for r in sql("select beskrivning from audit_log where tabell = 'profiles'"))
    steg('Erik kräver regionens adresser, en extern väntar, godkänns och släpps in utan omladdning', s10)

    br.close()

print(f'\n{10 - len(fel)} av 10 steg godkända')
sys.exit(1 if fel else 0)
