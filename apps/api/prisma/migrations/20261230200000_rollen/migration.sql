-- CreateEnum
CREATE TYPE "RolleGeltung" AS ENUM ('VERANSTALTUNG', 'GLIEDERUNG', 'PLATTFORM');

-- CreateTable
CREATE TABLE "Rolle" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "name" TEXT NOT NULL,
    "beschreibung" TEXT NOT NULL DEFAULT '',
    "geltung" "RolleGeltung" NOT NULL,
    "rechte" TEXT[],
    "position" INTEGER NOT NULL DEFAULT 100,
    "geaendertAm" TIMESTAMP(3),
    "geaendertVonId" TEXT,

    CONSTRAINT "Rolle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Rollenvergabe" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accountId" TEXT NOT NULL,
    "rolleId" TEXT NOT NULL,
    "veranstaltungId" TEXT,
    "von" DATE,
    "bis" DATE,
    "vergebenVonId" TEXT,

    CONSTRAINT "Rollenvergabe_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Rolle_name_key" ON "Rolle"("name");

-- CreateIndex
CREATE INDEX "Rollenvergabe_veranstaltungId_idx" ON "Rollenvergabe"("veranstaltungId");

-- CreateIndex
CREATE UNIQUE INDEX "Rollenvergabe_accountId_rolleId_veranstaltungId_key" ON "Rollenvergabe"("accountId", "rolleId", "veranstaltungId");

-- Rollen zum Start. Danach lassen sie sich in der Anwendung ändern.
INSERT INTO "Rolle" ("id", "name", "beschreibung", "geltung", "position", "rechte") VALUES
  ('01980000-0000-7000-8000-000000000001', 'Veranstaltungsleitung', 'Alles in der Veranstaltung', 'VERANSTALTUNG', 10, ARRAY[
    'anmeldungen.ansehen',
    'anmeldungen.bearbeiten',
    'crew.ansehen',
    'crew.bearbeiten',
    'gesundheit.ansehen',
    'gesundheit.bearbeiten',
    'ausschreibungen.ansehen',
    'ausschreibungen.bearbeiten',
    'programm.ansehen',
    'programm.bearbeiten',
    'unterbringung.ansehen',
    'unterbringung.bearbeiten',
    'verpflegung.ansehen',
    'verpflegung.bearbeiten',
    'tshirts.ansehen',
    'tshirts.bearbeiten',
    'anwesenheit.ansehen',
    'anwesenheit.bearbeiten',
    'emails.ansehen',
    'emails.bearbeiten',
    'finanzen.ansehen',
    'finanzen.bearbeiten',
    'kiosk.ansehen',
    'kiosk.bearbeiten',
    'exporte.ansehen',
    'exporte.bearbeiten',
    'einstellungen.ansehen',
    'einstellungen.bearbeiten',
    'personen.ansehen',
    'stammdaten.ansehen',
    'anmeldungen.entscheiden',
    'anmeldungen.abmelden',
    'emails.senden',
    'emails.vorlagen',
    'finanzen.freigeben',
    'finanzen.saetze',
    'finanzen.festschreiben',
    'finanzen.kalkulation',
    'exporte.adressen'
  ]),
  ('01980000-0000-7000-8000-000000000002', 'Anmeldebüro', 'Anmeldungen prüfen, bestätigen und abmelden', 'VERANSTALTUNG', 20, ARRAY[
    'anmeldungen.ansehen',
    'anmeldungen.bearbeiten',
    'crew.ansehen',
    'crew.bearbeiten',
    'gesundheit.ansehen',
    'gesundheit.bearbeiten',
    'ausschreibungen.ansehen',
    'programm.ansehen',
    'unterbringung.ansehen',
    'verpflegung.ansehen',
    'tshirts.ansehen',
    'tshirts.bearbeiten',
    'anwesenheit.ansehen',
    'emails.ansehen',
    'emails.bearbeiten',
    'exporte.ansehen',
    'exporte.bearbeiten',
    'einstellungen.ansehen',
    'personen.ansehen',
    'stammdaten.ansehen',
    'anmeldungen.entscheiden',
    'anmeldungen.abmelden',
    'emails.senden',
    'exporte.adressen'
  ]),
  ('01980000-0000-7000-8000-000000000003', 'Finanzen', 'Kalkulation, Belege, Kasse und Abrechnung', 'VERANSTALTUNG', 30, ARRAY[
    'anmeldungen.ansehen',
    'crew.ansehen',
    'ausschreibungen.ansehen',
    'programm.ansehen',
    'unterbringung.ansehen',
    'verpflegung.ansehen',
    'tshirts.ansehen',
    'finanzen.ansehen',
    'finanzen.bearbeiten',
    'kiosk.ansehen',
    'kiosk.bearbeiten',
    'exporte.ansehen',
    'stammdaten.ansehen',
    'anmeldungen.abmelden',
    'finanzen.freigeben',
    'finanzen.festschreiben',
    'exporte.adressen'
  ]),
  ('01980000-0000-7000-8000-000000000004', 'Unterbringung', 'Zimmer und Zelte verteilen', 'VERANSTALTUNG', 40, ARRAY[
    'anmeldungen.ansehen',
    'crew.ansehen',
    'crew.bearbeiten',
    'unterbringung.ansehen',
    'unterbringung.bearbeiten',
    'verpflegung.ansehen',
    'exporte.ansehen'
  ]),
  ('01980000-0000-7000-8000-000000000005', 'Küche', 'Essensplanung und Auswertung, ohne Kontaktdaten', 'VERANSTALTUNG', 50, ARRAY[
    'programm.ansehen',
    'verpflegung.ansehen',
    'verpflegung.bearbeiten',
    'exporte.ansehen'
  ]),
  ('01980000-0000-7000-8000-000000000006', 'Kiosk', 'Verkauf und Kassenabschluss', 'VERANSTALTUNG', 60, ARRAY[
    'programm.ansehen',
    'tshirts.ansehen',
    'kiosk.ansehen',
    'kiosk.bearbeiten'
  ]),
  ('01980000-0000-7000-8000-000000000007', 'Sanitätsdienst', 'Gesundheitsangaben und Notfallkontakte lesen', 'VERANSTALTUNG', 70, ARRAY[
    'anmeldungen.ansehen',
    'crew.ansehen',
    'gesundheit.ansehen',
    'programm.ansehen',
    'unterbringung.ansehen',
    'anwesenheit.ansehen',
    'anwesenheit.bearbeiten',
    'exporte.ansehen',
    'exporte.adressen'
  ]),
  ('01980000-0000-7000-8000-000000000008', 'Vor Ort', 'Anwesenheit abhaken', 'VERANSTALTUNG', 80, ARRAY[
    'anmeldungen.ansehen',
    'crew.ansehen',
    'programm.ansehen',
    'unterbringung.ansehen',
    'anwesenheit.ansehen',
    'anwesenheit.bearbeiten'
  ]),
  ('01980000-0000-7000-8000-000000000009', 'Gliederung Admin', 'Eigene Veranstaltung und Anmeldungen der Gliederung', 'GLIEDERUNG', 90, ARRAY[
    'anmeldungen.ansehen',
    'anmeldungen.bearbeiten',
    'gesundheit.ansehen',
    'gesundheit.bearbeiten',
    'ausschreibungen.ansehen',
    'ausschreibungen.bearbeiten',
    'programm.ansehen',
    'unterbringung.ansehen',
    'verpflegung.ansehen',
    'tshirts.ansehen',
    'anwesenheit.ansehen',
    'anwesenheit.bearbeiten',
    'emails.ansehen',
    'emails.bearbeiten',
    'exporte.ansehen',
    'einstellungen.ansehen',
    'einstellungen.bearbeiten',
    'personen.ansehen',
    'personen.bearbeiten',
    'anmeldungen.entscheiden',
    'anmeldungen.abmelden',
    'emails.senden',
    'exporte.adressen'
  ]),
  ('01980000-0000-7000-8000-000000000010', 'Betreuung', 'Anmeldungen der Gliederung lesen, Anwesenheit abhaken', 'GLIEDERUNG', 100, ARRAY[
    'anmeldungen.ansehen',
    'gesundheit.ansehen',
    'programm.ansehen',
    'unterbringung.ansehen',
    'verpflegung.ansehen',
    'anwesenheit.ansehen',
    'anwesenheit.bearbeiten'
  ]);

-- Wer eine Gliederung verwaltet, bekommt „Gliederung Admin“ und behält damit die bisherigen Rechte
-- AlterTable
ALTER TABLE "GliederungToAccount" ADD COLUMN     "bis" DATE,
ADD COLUMN     "rolleId" TEXT NOT NULL DEFAULT '01980000-0000-7000-8000-000000000009',
ADD COLUMN     "von" DATE;

-- AddForeignKey
ALTER TABLE "GliederungToAccount" ADD CONSTRAINT "GliederungToAccount_rolleId_fkey" FOREIGN KEY ("rolleId") REFERENCES "Rolle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rolle" ADD CONSTRAINT "Rolle_geaendertVonId_fkey" FOREIGN KEY ("geaendertVonId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rollenvergabe" ADD CONSTRAINT "Rollenvergabe_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rollenvergabe" ADD CONSTRAINT "Rollenvergabe_rolleId_fkey" FOREIGN KEY ("rolleId") REFERENCES "Rolle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rollenvergabe" ADD CONSTRAINT "Rollenvergabe_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rollenvergabe" ADD CONSTRAINT "Rollenvergabe_vergebenVonId_fkey" FOREIGN KEY ("vergebenVonId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
