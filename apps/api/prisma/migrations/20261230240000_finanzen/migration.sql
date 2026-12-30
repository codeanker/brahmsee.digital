-- CreateEnum
CREATE TYPE "PostenZweck" AS ENUM ('TEILNAHMEBEITRAEGE', 'TSHIRTS', 'TSHIRT_VERKAUF', 'KIOSK', 'REISEKOSTEN', 'KASSENDIFFERENZEN');

-- CreateEnum
CREATE TYPE "BuchungRichtung" AS ENUM ('AUSGABE', 'EINNAHME');

-- CreateEnum
CREATE TYPE "Zahlweg" AS ENUM ('BANK', 'KASSE', 'AUSGELEGT');

-- CreateEnum
CREATE TYPE "BuchungStand" AS ENUM ('ZU_PRUEFEN', 'GEBUCHT', 'ABGELEHNT');

-- CreateEnum
CREATE TYPE "LaufStand" AS ENUM ('ENTWURF', 'FESTGESCHRIEBEN');

-- CreateEnum
CREATE TYPE "Rechnungsempfaenger" AS ENUM ('GLIEDERUNG', 'PERSON');

-- CreateEnum
CREATE TYPE "LaufAenderung" AS ENUM ('ANMELDUNG', 'NACHMELDUNG', 'ABMELDUNG', 'KORREKTUR');

-- CreateEnum
CREATE TYPE "ReisekostenStrecke" AS ENUM ('SCHNELLSTE', 'KUERZESTE');

-- CreateEnum
CREATE TYPE "ReisekostenFrist" AS ENUM ('FOLGEMONAT', 'VIER_WOCHEN', 'KEINE');

-- CreateEnum
CREATE TYPE "ReisekostenArt" AS ENUM ('AUTO', 'BAHN');

-- CreateEnum
CREATE TYPE "ReisekostenStand" AS ENUM ('ENTWURF', 'EINGEREICHT', 'ZURUECKGEGEBEN', 'FREIGEGEBEN', 'ABGELEHNT');

-- AlterTable
ALTER TABLE "Anmeldung" ADD COLUMN     "abgemeldetAm" DATE,
ADD COLUMN     "abmeldegrund" TEXT,
ADD COLUMN     "abweichungBegruendung" TEXT,
ADD COLUMN     "beitragAbweichend" INTEGER,
ADD COLUMN     "stornoAbweichend" INTEGER;

-- AlterTable
ALTER TABLE "TshirtBuchung" ADD COLUMN     "finanzbuchungId" TEXT;

-- CreateTable
CREATE TABLE "Finanzplan" (
    "veranstaltungId" TEXT NOT NULL,
    "zahlende" INTEGER NOT NULL DEFAULT 0,
    "helfende" INTEGER NOT NULL DEFAULT 0,
    "naechte" INTEGER NOT NULL DEFAULT 0,
    "beitrag" INTEGER NOT NULL DEFAULT 0,
    "zuschuss" INTEGER NOT NULL DEFAULT 0,
    "uebernommenAm" TIMESTAMP(3),
    "kassenanfang" INTEGER NOT NULL DEFAULT 0,
    "kassenanfangAm" DATE,
    "kasseVerantwortlich" TEXT,
    "kioskWechselgeld" INTEGER NOT NULL DEFAULT 0,
    "kontoInhaber" TEXT,
    "kontoIban" TEXT,

    CONSTRAINT "Finanzplan_pkey" PRIMARY KEY ("veranstaltungId")
);

-- CreateTable
CREATE TABLE "Kalkulationsschlafplatz" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "personen" INTEGER NOT NULL,
    "preisProNacht" INTEGER NOT NULL,
    "zahlend" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "veranstaltungId" TEXT NOT NULL,
    "postenId" TEXT,

    CONSTRAINT "Kalkulationsschlafplatz_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Finanzbereich" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "veranstaltungId" TEXT NOT NULL,

    CONSTRAINT "Finanzbereich_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Finanzposten" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "zweck" "PostenZweck",
    "kalkAusgaben" INTEGER NOT NULL DEFAULT 0,
    "kalkEinnahmen" INTEGER NOT NULL DEFAULT 0,
    "planAusgaben" INTEGER NOT NULL DEFAULT 0,
    "planEinnahmen" INTEGER NOT NULL DEFAULT 0,
    "bereichId" TEXT NOT NULL,
    "veranstaltungId" TEXT NOT NULL,

    CONSTRAINT "Finanzposten_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Finanzbuchung" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "datum" DATE NOT NULL,
    "betreff" TEXT NOT NULL,
    "gegenueber" TEXT NOT NULL DEFAULT '',
    "richtung" "BuchungRichtung" NOT NULL,
    "betrag" INTEGER NOT NULL,
    "umsatzsteuer" INTEGER,
    "zahlweg" "Zahlweg" NOT NULL,
    "stand" "BuchungStand" NOT NULL DEFAULT 'GEBUCHT',
    "ablehnungsgrund" TEXT,
    "kassennummer" INTEGER,
    "veranstaltungId" TEXT NOT NULL,
    "postenId" TEXT,
    "personId" TEXT,
    "iban" TEXT,
    "kontoinhaber" TEXT,
    "createdById" TEXT,
    "geprueftVonId" TEXT,
    "geprueftAm" TIMESTAMP(3),
    "auszahlungId" TEXT,
    "gegenbuchungZuId" TEXT,

    CONSTRAINT "Finanzbuchung_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Beleg" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notiz" TEXT,
    "betrag" INTEGER,
    "dateiId" TEXT NOT NULL,
    "vonId" TEXT,
    "veranstaltungId" TEXT,
    "buchungId" TEXT,

    CONSTRAINT "Beleg_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Kassenzaehlung" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "datum" DATE NOT NULL,
    "stueck" JSONB NOT NULL,
    "gezaehlt" INTEGER NOT NULL,
    "soll" INTEGER NOT NULL,
    "gezaehltVon" TEXT NOT NULL,
    "geprueftVon" TEXT NOT NULL,
    "veranstaltungId" TEXT NOT NULL,
    "createdById" TEXT,
    "buchungId" TEXT,

    CONSTRAINT "Kassenzaehlung_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Kioskartikel" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "einkauf" INTEGER NOT NULL,
    "preis" INTEGER NOT NULL,
    "gekauft" INTEGER NOT NULL DEFAULT 0,
    "rest" INTEGER,
    "position" INTEGER NOT NULL DEFAULT 0,
    "veranstaltungId" TEXT NOT NULL,

    CONSTRAINT "Kioskartikel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Kioskabschluss" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "datum" DATE NOT NULL,
    "stueck" JSONB NOT NULL,
    "gezaehlt" INTEGER NOT NULL,
    "ausKasse" INTEGER NOT NULL,
    "wechselgeld" INTEGER NOT NULL,
    "einnahmen" INTEGER NOT NULL,
    "gezaehltMit" TEXT NOT NULL,
    "veranstaltungId" TEXT NOT NULL,
    "createdById" TEXT,
    "buchungId" TEXT,

    CONSTRAINT "Kioskabschluss_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Abrechnungslauf" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nummer" INTEGER NOT NULL,
    "stand" "LaufStand" NOT NULL DEFAULT 'ENTWURF',
    "empfaenger" "Rechnungsempfaenger" NOT NULL DEFAULT 'GLIEDERUNG',
    "rechnungsdatum" DATE NOT NULL,
    "zahlungsziel" INTEGER NOT NULL DEFAULT 14,
    "buchhaltungskonto" TEXT,
    "kostenstelle" TEXT,
    "veranstaltungId" TEXT NOT NULL,
    "createdById" TEXT,
    "festgeschriebenAm" TIMESTAMP(3),
    "festgeschriebenVonId" TEXT,
    "exportiertAm" TIMESTAMP(3),

    CONSTRAINT "Abrechnungslauf_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Laufposition" (
    "id" TEXT NOT NULL,
    "laufId" TEXT NOT NULL,
    "anmeldungId" TEXT,
    "person" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "mitgliedsnummer" TEXT,
    "gliederungId" TEXT,
    "gliederungName" TEXT NOT NULL,
    "gliederungEdv" TEXT NOT NULL,
    "gliederungEmail" TEXT,
    "art" "LaufAenderung" NOT NULL,
    "datum" DATE NOT NULL,
    "regel" TEXT NOT NULL,
    "beitrag" INTEGER NOT NULL,
    "storno" INTEGER NOT NULL,
    "tshirt" INTEGER NOT NULL,
    "tshirtStueck" INTEGER NOT NULL,
    "abweichend" BOOLEAN NOT NULL DEFAULT false,
    "begruendung" TEXT,

    CONSTRAINT "Laufposition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Auszahlung" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ausfuehrenAm" DATE NOT NULL,
    "verwendungszweck" TEXT NOT NULL,
    "kontoInhaber" TEXT NOT NULL,
    "kontoIban" TEXT NOT NULL,
    "veranstaltungId" TEXT NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "Auszahlung_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bankverbindung" (
    "accountId" TEXT NOT NULL,
    "inhaber" TEXT NOT NULL,
    "iban" TEXT NOT NULL,

    CONSTRAINT "Bankverbindung_pkey" PRIMARY KEY ("accountId")
);

-- CreateTable
CREATE TABLE "Reisekostensatz" (
    "id" TEXT NOT NULL,
    "gueltigAb" DATE NOT NULL,
    "beispiel" BOOLEAN NOT NULL DEFAULT false,
    "jeHinUndRueck" BOOLEAN NOT NULL DEFAULT true,
    "festerBetrag" BOOLEAN NOT NULL DEFAULT false,
    "materialJeKm" INTEGER NOT NULL,
    "strecke" "ReisekostenStrecke" NOT NULL DEFAULT 'SCHNELLSTE',
    "abweichungErlaubt" BOOLEAN NOT NULL DEFAULT true,
    "startVorschlagen" BOOLEAN NOT NULL DEFAULT true,
    "belegPflicht" BOOLEAN NOT NULL DEFAULT true,
    "frist" "ReisekostenFrist" NOT NULL DEFAULT 'FOLGEMONAT',
    "mitfahrendeAbfragen" BOOLEAN NOT NULL DEFAULT true,
    "geaendertAm" TIMESTAMP(3),
    "geaendertVonId" TEXT,

    CONSTRAINT "Reisekostensatz_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReisekostenStufe" (
    "id" TEXT NOT NULL,
    "bis" INTEGER,
    "betrag" INTEGER NOT NULL,
    "satzId" TEXT NOT NULL,

    CONSTRAINT "ReisekostenStufe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reisekostenfreigabe" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "anmeldungId" TEXT NOT NULL,
    "erlaubt" BOOLEAN NOT NULL DEFAULT true,
    "material" BOOLEAN NOT NULL DEFAULT false,
    "transportiert" TEXT,
    "hinfahrtAm" DATE,
    "rueckfahrtAm" DATE,
    "weitereFahrten" BOOLEAN NOT NULL DEFAULT false,
    "nachricht" TEXT,
    "abgabeBis" DATE,
    "gesendetAm" TIMESTAMP(3),
    "vonId" TEXT,

    CONSTRAINT "Reisekostenfreigabe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReisekostenTermin" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "datum" DATE NOT NULL,
    "freigabeId" TEXT NOT NULL,

    CONSTRAINT "ReisekostenTermin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reisekostenabrechnung" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "freigabeId" TEXT NOT NULL,
    "art" "ReisekostenArt" NOT NULL DEFAULT 'AUTO',
    "stand" "ReisekostenStand" NOT NULL DEFAULT 'ENTWURF',
    "material" BOOLEAN NOT NULL DEFAULT false,
    "betrag" INTEGER NOT NULL DEFAULT 0,
    "eingereichtAm" TIMESTAMP(3),
    "nachricht" TEXT,
    "geprueftAm" TIMESTAMP(3),
    "geprueftVonId" TEXT,
    "buchungId" TEXT,

    CONSTRAINT "Reisekostenabrechnung_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reisefahrt" (
    "id" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "abrechnungId" TEXT NOT NULL,
    "hinAm" DATE,
    "hinZweck" TEXT,
    "rueckAm" DATE,
    "rueckZweck" TEXT,
    "orte" JSONB NOT NULL,
    "kmBerechnet" INTEGER,
    "minuten" INTEGER,
    "verlauf" JSONB,
    "km" INTEGER,
    "abweichung" TEXT,
    "mitfahrende" TEXT,
    "rechnung" JSONB NOT NULL DEFAULT '[]',
    "betrag" INTEGER NOT NULL DEFAULT 0,
    "belegId" TEXT,

    CONSTRAINT "Reisefahrt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Kalkulationsschlafplatz_postenId_key" ON "Kalkulationsschlafplatz"("postenId");

-- CreateIndex
CREATE INDEX "Kalkulationsschlafplatz_veranstaltungId_idx" ON "Kalkulationsschlafplatz"("veranstaltungId");

-- CreateIndex
CREATE UNIQUE INDEX "Finanzbereich_veranstaltungId_name_key" ON "Finanzbereich"("veranstaltungId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Finanzposten_bereichId_name_key" ON "Finanzposten"("bereichId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Finanzposten_veranstaltungId_zweck_key" ON "Finanzposten"("veranstaltungId", "zweck");

-- CreateIndex
CREATE UNIQUE INDEX "Finanzbuchung_gegenbuchungZuId_key" ON "Finanzbuchung"("gegenbuchungZuId");

-- CreateIndex
CREATE INDEX "Finanzbuchung_veranstaltungId_datum_idx" ON "Finanzbuchung"("veranstaltungId", "datum");

-- CreateIndex
CREATE INDEX "Finanzbuchung_postenId_idx" ON "Finanzbuchung"("postenId");

-- CreateIndex
CREATE INDEX "Finanzbuchung_personId_idx" ON "Finanzbuchung"("personId");

-- CreateIndex
CREATE UNIQUE INDEX "Finanzbuchung_veranstaltungId_kassennummer_key" ON "Finanzbuchung"("veranstaltungId", "kassennummer");

-- CreateIndex
CREATE UNIQUE INDEX "Beleg_dateiId_key" ON "Beleg"("dateiId");

-- CreateIndex
CREATE INDEX "Beleg_veranstaltungId_idx" ON "Beleg"("veranstaltungId");

-- CreateIndex
CREATE INDEX "Beleg_buchungId_idx" ON "Beleg"("buchungId");

-- CreateIndex
CREATE INDEX "Beleg_vonId_idx" ON "Beleg"("vonId");

-- CreateIndex
CREATE UNIQUE INDEX "Kassenzaehlung_buchungId_key" ON "Kassenzaehlung"("buchungId");

-- CreateIndex
CREATE INDEX "Kassenzaehlung_veranstaltungId_idx" ON "Kassenzaehlung"("veranstaltungId");

-- CreateIndex
CREATE UNIQUE INDEX "Kioskartikel_veranstaltungId_name_key" ON "Kioskartikel"("veranstaltungId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Kioskabschluss_buchungId_key" ON "Kioskabschluss"("buchungId");

-- CreateIndex
CREATE INDEX "Kioskabschluss_veranstaltungId_datum_idx" ON "Kioskabschluss"("veranstaltungId", "datum");

-- CreateIndex
CREATE UNIQUE INDEX "Abrechnungslauf_veranstaltungId_nummer_key" ON "Abrechnungslauf"("veranstaltungId", "nummer");

-- CreateIndex
CREATE INDEX "Laufposition_laufId_idx" ON "Laufposition"("laufId");

-- CreateIndex
CREATE INDEX "Laufposition_anmeldungId_idx" ON "Laufposition"("anmeldungId");

-- CreateIndex
CREATE INDEX "Auszahlung_veranstaltungId_idx" ON "Auszahlung"("veranstaltungId");

-- CreateIndex
CREATE UNIQUE INDEX "Reisekostensatz_gueltigAb_key" ON "Reisekostensatz"("gueltigAb");

-- CreateIndex
CREATE INDEX "ReisekostenStufe_satzId_idx" ON "ReisekostenStufe"("satzId");

-- CreateIndex
CREATE UNIQUE INDEX "Reisekostenfreigabe_anmeldungId_key" ON "Reisekostenfreigabe"("anmeldungId");

-- CreateIndex
CREATE INDEX "ReisekostenTermin_freigabeId_idx" ON "ReisekostenTermin"("freigabeId");

-- CreateIndex
CREATE UNIQUE INDEX "Reisekostenabrechnung_buchungId_key" ON "Reisekostenabrechnung"("buchungId");

-- CreateIndex
CREATE INDEX "Reisekostenabrechnung_freigabeId_idx" ON "Reisekostenabrechnung"("freigabeId");

-- CreateIndex
CREATE UNIQUE INDEX "Reisefahrt_belegId_key" ON "Reisefahrt"("belegId");

-- CreateIndex
CREATE INDEX "Reisefahrt_abrechnungId_idx" ON "Reisefahrt"("abrechnungId");

-- CreateIndex
CREATE UNIQUE INDEX "TshirtBuchung_finanzbuchungId_key" ON "TshirtBuchung"("finanzbuchungId");

-- AddForeignKey
ALTER TABLE "Finanzplan" ADD CONSTRAINT "Finanzplan_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kalkulationsschlafplatz" ADD CONSTRAINT "Kalkulationsschlafplatz_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Finanzplan"("veranstaltungId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kalkulationsschlafplatz" ADD CONSTRAINT "Kalkulationsschlafplatz_postenId_fkey" FOREIGN KEY ("postenId") REFERENCES "Finanzposten"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finanzbereich" ADD CONSTRAINT "Finanzbereich_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finanzposten" ADD CONSTRAINT "Finanzposten_bereichId_fkey" FOREIGN KEY ("bereichId") REFERENCES "Finanzbereich"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finanzposten" ADD CONSTRAINT "Finanzposten_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finanzbuchung" ADD CONSTRAINT "Finanzbuchung_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finanzbuchung" ADD CONSTRAINT "Finanzbuchung_postenId_fkey" FOREIGN KEY ("postenId") REFERENCES "Finanzposten"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finanzbuchung" ADD CONSTRAINT "Finanzbuchung_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finanzbuchung" ADD CONSTRAINT "Finanzbuchung_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finanzbuchung" ADD CONSTRAINT "Finanzbuchung_geprueftVonId_fkey" FOREIGN KEY ("geprueftVonId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finanzbuchung" ADD CONSTRAINT "Finanzbuchung_auszahlungId_fkey" FOREIGN KEY ("auszahlungId") REFERENCES "Auszahlung"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finanzbuchung" ADD CONSTRAINT "Finanzbuchung_gegenbuchungZuId_fkey" FOREIGN KEY ("gegenbuchungZuId") REFERENCES "Finanzbuchung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Beleg" ADD CONSTRAINT "Beleg_dateiId_fkey" FOREIGN KEY ("dateiId") REFERENCES "File"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Beleg" ADD CONSTRAINT "Beleg_vonId_fkey" FOREIGN KEY ("vonId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Beleg" ADD CONSTRAINT "Beleg_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Beleg" ADD CONSTRAINT "Beleg_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Finanzbuchung"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kassenzaehlung" ADD CONSTRAINT "Kassenzaehlung_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kassenzaehlung" ADD CONSTRAINT "Kassenzaehlung_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kassenzaehlung" ADD CONSTRAINT "Kassenzaehlung_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Finanzbuchung"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kioskartikel" ADD CONSTRAINT "Kioskartikel_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kioskabschluss" ADD CONSTRAINT "Kioskabschluss_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kioskabschluss" ADD CONSTRAINT "Kioskabschluss_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kioskabschluss" ADD CONSTRAINT "Kioskabschluss_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Finanzbuchung"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Abrechnungslauf" ADD CONSTRAINT "Abrechnungslauf_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Abrechnungslauf" ADD CONSTRAINT "Abrechnungslauf_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Abrechnungslauf" ADD CONSTRAINT "Abrechnungslauf_festgeschriebenVonId_fkey" FOREIGN KEY ("festgeschriebenVonId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Laufposition" ADD CONSTRAINT "Laufposition_laufId_fkey" FOREIGN KEY ("laufId") REFERENCES "Abrechnungslauf"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Laufposition" ADD CONSTRAINT "Laufposition_anmeldungId_fkey" FOREIGN KEY ("anmeldungId") REFERENCES "Anmeldung"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Laufposition" ADD CONSTRAINT "Laufposition_gliederungId_fkey" FOREIGN KEY ("gliederungId") REFERENCES "Gliederung"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Auszahlung" ADD CONSTRAINT "Auszahlung_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Auszahlung" ADD CONSTRAINT "Auszahlung_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bankverbindung" ADD CONSTRAINT "Bankverbindung_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reisekostensatz" ADD CONSTRAINT "Reisekostensatz_geaendertVonId_fkey" FOREIGN KEY ("geaendertVonId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReisekostenStufe" ADD CONSTRAINT "ReisekostenStufe_satzId_fkey" FOREIGN KEY ("satzId") REFERENCES "Reisekostensatz"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reisekostenfreigabe" ADD CONSTRAINT "Reisekostenfreigabe_anmeldungId_fkey" FOREIGN KEY ("anmeldungId") REFERENCES "Anmeldung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reisekostenfreigabe" ADD CONSTRAINT "Reisekostenfreigabe_vonId_fkey" FOREIGN KEY ("vonId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReisekostenTermin" ADD CONSTRAINT "ReisekostenTermin_freigabeId_fkey" FOREIGN KEY ("freigabeId") REFERENCES "Reisekostenfreigabe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reisekostenabrechnung" ADD CONSTRAINT "Reisekostenabrechnung_freigabeId_fkey" FOREIGN KEY ("freigabeId") REFERENCES "Reisekostenfreigabe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reisekostenabrechnung" ADD CONSTRAINT "Reisekostenabrechnung_geprueftVonId_fkey" FOREIGN KEY ("geprueftVonId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reisekostenabrechnung" ADD CONSTRAINT "Reisekostenabrechnung_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Finanzbuchung"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reisefahrt" ADD CONSTRAINT "Reisefahrt_abrechnungId_fkey" FOREIGN KEY ("abrechnungId") REFERENCES "Reisekostenabrechnung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reisefahrt" ADD CONSTRAINT "Reisefahrt_belegId_fkey" FOREIGN KEY ("belegId") REFERENCES "Beleg"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TshirtBuchung" ADD CONSTRAINT "TshirtBuchung_finanzbuchungId_fkey" FOREIGN KEY ("finanzbuchungId") REFERENCES "Finanzbuchung"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Erste Fassung der Sätze mit Beispielwerten. Bis jemand sie prüft und speichert, steht dort ein Hinweis.
INSERT INTO "Reisekostensatz" ("id", "gueltigAb", "beispiel", "materialJeKm") VALUES
  ('01980000-0000-7000-8000-000000000101', '2020-01-01', true, 30);
INSERT INTO "ReisekostenStufe" ("id", "bis", "betrag", "satzId") VALUES
  ('01980000-0000-7000-8000-000000000111', 100, 20, '01980000-0000-7000-8000-000000000101'),
  ('01980000-0000-7000-8000-000000000112', 300, 15, '01980000-0000-7000-8000-000000000101'),
  ('01980000-0000-7000-8000-000000000113', NULL, 10, '01980000-0000-7000-8000-000000000101');
