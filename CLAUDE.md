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
- Tabellen und Spalten heißen in der Datenbank englisch. Neue Modelle und Felder bekommen gleich englische Namen, die älteren deutschen Namen im Code ordnet Prisma mit `@map` und `@@map` zu. SQL in `$queryRaw` nimmt die Namen der Datenbank.
- Geldbeträge sind ganze Cent.
- Neue Bedienelemente mit shadcn-vue auf Reka UI, passend zu Tailwind 3 mit `important: true`. Texteditor ist TipTap.
- Vorhandene Bausteine verwenden: `PageHeader`, `RouteTabs`, `DataTable`, `VeranstaltungCard`, `CircularProgress`.
- Ab 1536 px stehen mehr Inhalte nebeneinander, Schrift, Felder, Knöpfe und Menü bleiben so groß wie bei 1440 px. Die Werte stehen zentral in `src/assets/breiten.scss`, `BaseLayout` und `Sheet`, nicht auf einzelnen Seiten.
  - Detailseiten und Formulare haben immer zwei Spalten, nie drei: `xl:grid-cols-detail`. Bis 1535 px ist die rechte 300 px breit, darüber gilt 2 zu 1. Tabellen und Pläne mit schmaler rechter Spalte nehmen `xl:grid-cols-seitenspalte`. Seiten mit Vorschau einer E-Mail nehmen `xl:grid-cols-vorschau`, die Seite „Aussehen“ `xl:grid-cols-gestaltung`.
  - Drawer immer mit `FormSheet` oder `Sheet`. Bis 1535 px liegt er mit 520 px über der Seite, darüber steht er mit 440 px neben dem Inhalt. Routen von Detailseiten und Formularen bekommen `meta: { detailseite: true }`, dort liegt er immer über der Seite. Der Fokus beginnt im ersten Eingabefeld, das macht `Sheet`.
  - Formulare: links Felder, Tabellen und Texte, rechts oben die Karte mit den Schaltern der ganzen Seite, darunter Vorschau oder Rechenbeispiel, ganz unten „Löschen“. Ein Schalter bleibt beim Feld, wenn er nur dieses betrifft oder rechts eine große Vorschau steht.
  - Felder sind so breit wie ihr Inhalt. Die Feldkomponenten setzen das selbst, abweichend mit `breite="datum|zeitraum|zahl|betrag|auswahl|kurz|lang|voll"`, nie mit einer Breite auf der Seite. Kurze Felder stehen zusammen in `felder-zeile`, `ganze-zeile` nimmt darin die volle Breite. Der kleine Text unter Feld oder Schalter kommt aus `hinweis`.
  - Wiederholte Zeilen im Formular haben ab 1536 px eine Kopfzeile, die Beschriftung am Feld bleibt für Screenreader.
- Login und zweiter Faktor stehen in `LoginLayout`: 377 px breit, Höhen und Abstände 8, 13, 21, 34, 55 und 89 px. Die Höhe der Felder und Knöpfe (34 px, unter 640 px 55 px) setzt das Layout, der Hauptknopf bekommt `gross`. Registrierung und Passwort zurücksetzen nehmen `KontoSeite`.
- Smartphone (unter 768 px): Zahlentabellen mit `MengenTabelle`, Zellen mit `nur-breit` fehlen dort, `nur-schmal` stehen nur dort. Formulare in Schritten bekommen die Klasse `schritt-seite` mit `SchrittKopf` und `SchrittFuss`, ihre Route `meta: { ohneLeiste: true }`.
- In der Verwaltung scrollt nur `main`, auf öffentlichen Seiten das Fenster. Kein `scrollbar-gutter` und kein `100vw`, sonst bleibt rechts ein Streifen frei.
- Filter, auf die andere Seiten verlinken, stehen in der Adresse: `v-model:filters` an `DataTable`, Vorbild `Verpflegung/Unvertraeglichkeiten.vue`.
- Gespeichertes HTML nur über `SanitizedHtml` ausgeben, nie mit `v-html`.
- Oberfläche auf Deutsch, mit dunkler Ansicht, Formulare mit Beschriftung und per Tastatur bedienbar.
- Tests nicht überspringen, abschwächen oder mit Wartezeiten beruhigen. Regeln nicht abschalten.
- E-Mails gehen in Entwicklung und Tests nie nach draußen.
- Login der Verwaltung mit Passwort: Das Passwort liefert nur einen Ausweis, erst der zweite Faktor das Token (`services/authentication/zweiterFaktor.ts`). Jedes Token braucht `sitzung`, sie hochzuzählen beendet alle Sitzungen. Verwaltungskonten aus `createTestAccount` haben schon eine App, den Code liefert `appCode`.
