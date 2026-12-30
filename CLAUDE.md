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
- Gespeichertes HTML nur über `SanitizedHtml` ausgeben, nie mit `v-html`.
- Oberfläche auf Deutsch, mit dunkler Ansicht, Formulare mit Beschriftung und per Tastatur bedienbar.
- Tests nicht überspringen, abschwächen oder mit Wartezeiten beruhigen. Regeln nicht abschalten.
- E-Mails gehen in Entwicklung und Tests nie nach draußen.
