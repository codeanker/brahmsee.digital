# Tests

## Alle Prüfungen

Diese Befehle laufen auch in der CI, siehe `.github/workflows/code-checks.yml`.

```bash
pnpm run turbo-checks              # Typen und ESLint
pnpm run lint:strict               # ESLint, jede Warnung zählt als Fehler
pnpm knip                          # ungenutzte Dateien, Exporte und Abhängigkeiten
pnpm test --run                    # Unit-Tests
pnpm test:e2e                      # E2E-Tests im Browser
pnpm -C apps/frontend run build    # Build
```

## Unit-Tests

Die Tests laufen mit Vitest und liegen als `*.test.ts` neben dem Code, den sie prüfen.

```bash
pnpm test                          # beobachtet Änderungen
pnpm test --run belegung           # nur Dateien mit "belegung" im Namen
```

## E2E-Tests

Die Tests laufen mit `@playwright/test` und liegen in `apps/frontend/tests`.

Vor dem ersten Lauf Chromium installieren:

```bash
pnpm -C apps/frontend exec playwright install --with-deps chromium
```

Playwright unterstützt Debian 11 auf ARM nicht. Betroffen ist der DevContainer auf einem Mac mit Apple-Chip. Dort hilft der Build für Debian 12:

```bash
PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=debian12-arm64 pnpm -C apps/frontend exec playwright install chromium-headless-shell
sudo apt-get install -y libnss3 libnspr4 libgbm1 libatk1.0-0 libatk-bridge2.0-0 libdbus-1-3 libxcomposite1 \
  libxdamage1 libxfixes3 libxrandr2 libxkbcommon0 libasound2 libatspi2.0-0
```

API und Frontend startet Playwright selbst, auf den Ports 3131 und 8181. Getestet wird der fertige Build, `E2E_DEV=1` nimmt stattdessen den Entwicklungsserver. Die Entwicklungsserver dürfen weiterlaufen. Nur Postgres muss erreichbar sein.

```bash
pnpm test:e2e                                  # alles
pnpm test:e2e verwaltung                       # nur Dateien mit "verwaltung" im Namen
pnpm test:e2e --project=smartphone             # nur Smartphone
pnpm -C apps/frontend exec playwright show-trace <trace.zip>
```

### Datenbank

Jeder Lauf legt eine neue Datenbank `brahmsee_e2e_…` an, füllt sie mit erfundenen Daten und entfernt sie am Ende. Der Server kommt aus `DATABASE_URL`, ohne Angabe gilt der aus dem DevContainer. Die Entwicklungsdatenbank bleibt unberührt.

Die Testdaten stehen in `apps/api/src/util/test.ts`, die Accounts je Rolle in `testAccounts.ts`.

### Neue Tests

- `*.e2e.ts` läuft am Desktop, `*.mobil.e2e.ts` in Smartphone-Größe.
- `test.use({ storageState: sessionFor('gliederung') })` startet mit einer gespeicherten Anmeldung.
- Zu jedem Bereich gehört ein Fall, in dem das Recht fehlt.
- Service Worker sind gesperrt, damit jede Seite frisch lädt. Nur `offline.mobil.e2e.ts` schaltet ihn ein und prüft das Ticket ohne Netz.
- Tests werden nicht übersprungen und nicht mit festen Wartezeiten beruhigt.
