# Rollflöden: för var och en av demopersonerna öppnas Idag och Gör först följs.
# Länken ska öppna rätt uppgift med rätt åtgärd, eller så ska Idag visa ett begripligt tomt läge.
# Kör mot `npx vite preview --port 4174`. Körs återkommande, efter varje ändring i Idag eller behovssidan.
import re, sys
from playwright.sync_api import sync_playwright
B='http://localhost:4174/#'
fel=[]; errs=[]
with sync_playwright() as pw:
    br=pw.chromium.launch(); p=br.new_page(viewport={'width':1280,'height':900})
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(B+'/'); p.evaluate('localStorage.clear()'); p.goto(B+'/'); p.wait_for_timeout(300)
    people=p.eval_on_selector_all('#login option', 'os => os.map(o => [o.value, o.textContent]).filter(x => x[0])')
    tomma=0
    for pid, label in people:
        p.goto(B+'/'); p.select_option('#login', pid); p.goto(B+'/idag'); p.wait_for_timeout(250)
        card=p.locator('a.first-action')
        if card.count()==0:
            if p.locator('text=Inget väntar på dig').count()==0: fel.append(f'{label}: varken uppgift eller tomt läge')
            tomma+=1; continue
        kind=p.locator('a.first-action .eyebrow').text_content().split('·',1)[-1].strip()
        title=p.locator('a.first-action .first-title').inner_text().strip()
        href=card.get_attribute('href') or ''
        card.click(); p.wait_for_timeout(700)
        if p.locator('text=Du har inte tillgång till det här behovet').count():
            fel.append(f'{label}: ingen tillgång ({kind})'); continue
        m=re.search(r'mal=([^&]+)', href)
        if m:
            el=p.locator(f'#{m.group(1)}')
            if el.count()==0: fel.append(f'{label}: målet {m.group(1)} saknas ({kind})'); continue
            if not el.first.is_visible(): fel.append(f'{label}: målet {m.group(1)} syns inte ({kind})'); continue
            focused=p.evaluate("document.activeElement && document.activeElement.id")
            if focused!=m.group(1): fel.append(f'{label}: fokus på {focused}, inte {m.group(1)} ({kind})')
            text=el.first.inner_text()
            short=title[:40]
            if kind.lower() not in ('välj hur ni går vidare','lämna besked','lämna beskedet vidare','är ni klara?','hur gick det?') and short.split('.')[0][:25] not in text:
                fel.append(f'{label}: målet visar inte uppgiften ”{short}” ({kind})')
            # Det ska gå att agera där: någon knapp, något fält eller en länk i målet.
            if el.first.locator('button, input, textarea, select, a').count()==0: fel.append(f'{label}: ingen åtgärd vid målet ({kind})')
    print(len(people),'personer,',tomma,'med tomt läge')
    br.close()
print('\n'.join(fel) if fel else 'Alla Gör först öppnar rätt uppgift.')
print('FEL', errs)
sys.exit(1 if fel or errs else 0)
