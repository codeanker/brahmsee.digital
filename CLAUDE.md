# brahmsee.digital

Verwaltung der Großveranstaltungen der DLRG-Jugend Schleswig-Holstein. Monorepo mit pnpm und Turbo.

- `apps/api`: Hono, tRPC, Prisma (Postgres)
- `apps/frontend`: Vue 3, Tailwind 3, TanStack Query und Table
- `packages/*`: gemeinsamer Code

## Starten

```bash
pnpm install
pnpm -C apps/api exec prisma migrate deploy
pnpm run start:api
pnpm run start:frontend    # https://localhost:8080
```

Im DevContainer laufen Postgres, Meilisearch und Keycloak schon.

## Prüfen

Vor jedem Pull Request, Einzelheiten in `TESTING.md`:

```bash
pnpm run turbo-checks
pnpm run lint:strict
pnpm knip
pnpm test --run
pnpm test:e2e
pnpm -C apps/frontend run build
```

## Regeln

- Das Repo ist öffentlich: keine Zugangsdaten, keine echten Personendaten. Sicherheitslücken nicht in Commits, Branchnamen oder Pull Requests beschreiben.
- Nie direkt nach `development` oder `master` schreiben.
- API-Endpunkte mit `defineProtectedQueryProcedure` und `defineProtectedMutateProcedure`, Eingaben mit zod. Jede Prozedur prüft auf dem Server, ob der Account genau diese Daten sehen oder ändern darf.
- Datenbankänderungen nur als neue Prisma-Migration, ohne Datenverlust. Bestehende Migrationen nicht ändern.
- Geldbeträge sind ganze Cent.
- Neue Bedienelemente mit shadcn-vue auf Reka UI, passend zu Tailwind 3 mit `important: true`. Texteditor ist TipTap.
- Vorhandene Bausteine verwenden: `PageHeader`, `RouteTabs`, `DataTable`, `VeranstaltungCard`, `CircularProgress`.
- Große Bildschirme: Breiten und Schriftgrößen stehen zentral in `BaseLayout`, `Sidebar`, `Sheet` und `src/assets/breiten.scss`, nie auf einer einzelnen Seite.
  - Menü: 256 px, ab 1536 px 288 px mit Schrift 15 px, ab 1920 px 320 px mit Schrift 16 px.
  - Blende: Smartphone volle Breite, danach 520 px, ab 1536 px 600 px, ab 1920 px 720 px mit Schrift und Feldern wie im Menü. Immer `FormSheet` oder `Sheet` verwenden, Kopf und Knöpfe bleiben beim Scrollen stehen. Einzeilige Felder stellt die Klasse `felder` ab 1920 px zu zweit nebeneinander, in `FormSheet` ist sie schon gesetzt. Ein Feld mit Erklärung darunter bekommt am umschließenden `div` die Klasse `kurzes-feld`.
  - Rechte Spalte: `xl:grid-cols-detail` (300 px) oder `xl:grid-cols-detail-breit` (320 px), ab 1920 px sind beide 400 px breit.
  - In Menü und Blende `text-xs` bis `text-xl` statt fester Pixelwerte, sonst wächst die Schrift nicht mit.
  - Bis 1535 px gelten die Maße der Entwürfe.
- Gespeichertes HTML nur über `SanitizedHtml` ausgeben, nie mit `v-html`.
- Oberfläche auf Deutsch, mit dunkler Ansicht, Formulare mit Beschriftung und per Tastatur bedienbar.
- Tests nicht überspringen, abschwächen oder mit Wartezeiten beruhigen. Regeln nicht abschalten.
- E-Mails gehen in Entwicklung und Tests nie nach draußen.
