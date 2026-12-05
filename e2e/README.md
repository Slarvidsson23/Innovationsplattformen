# Genomspelningar i webbläsare

Skripten spelar igenom demonstrationen med flera personer i en riktig webbläsare (Playwright för Python).

```bash
pip install playwright && playwright install chromium
VITE_DEMO=1 npm run build && npx vite preview --port 4174
python3 e2e/genomspelning-etapp1.py
python3 e2e/genomspelning-etapp2.py
python3 e2e/genomspelning-etapp3.py
python3 e2e/genomspelning-etapp4.py
python3 e2e/genomspelning-etapp5.py
python3 e2e/genomspelning-etapp6.py
```
