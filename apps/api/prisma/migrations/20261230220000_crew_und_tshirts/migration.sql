-- CreateEnum
CREATE TYPE "TshirtBuchungArt" AS ENUM ('BESTELLUNG', 'AUSGABE', 'VERKAUF', 'ZAEHLUNG');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "CustomFieldType" ADD VALUE 'BASIC_MULTI_SELECT';
ALTER TYPE "CustomFieldType" ADD VALUE 'BASIC_DATE';

-- AlterTable
ALTER TABLE "Anmeldung" ADD COLUMN     "abreise" DATE,
ADD COLUMN     "ankunft" TEXT,
ADD COLUMN     "anreise" DATE,
ADD COLUMN     "bett" INTEGER,
ADD COLUMN     "crewAufgabeId" TEXT,
ADD COLUMN     "tshirtBestellt" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "tshirtGroesseId" TEXT,
ADD COLUMN     "unterkunftWunsch" TEXT;

-- AlterTable
ALTER TABLE "CustomField" ADD COLUMN     "crewSpalte" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Mahlzeit" ADD COLUMN     "nurCrew" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Veranstaltung" ADD COLUMN     "aufbauBeginn" DATE;

-- CreateTable
CREATE TABLE "CrewAufgabe" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "beschreibung" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "veranstaltungId" TEXT NOT NULL,

    CONSTRAINT "CrewAufgabe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TshirtAngebot" (
    "veranstaltungId" TEXT NOT NULL,
    "aktiv" BOOLEAN NOT NULL DEFAULT false,
    "bezeichnung" TEXT NOT NULL,
    "bestellschluss" DATE,
    "text" TEXT,
    "preisVorbestellt" INTEGER NOT NULL DEFAULT 0,
    "preisVorOrt" INTEGER NOT NULL DEFAULT 0,
    "crewKostenlos" BOOLEAN NOT NULL DEFAULT true,
    "imBeitragEnthalten" BOOLEAN NOT NULL DEFAULT false,
    "druckerei" TEXT,
    "lieferungBis" DATE,
    "motivId" TEXT,

    CONSTRAINT "TshirtAngebot_pkey" PRIMARY KEY ("veranstaltungId")
);

-- CreateTable
CREATE TABLE "TshirtGroesse" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kinder" BOOLEAN NOT NULL DEFAULT false,
    "aktiv" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "reserve" INTEGER NOT NULL DEFAULT 0,
    "veranstaltungId" TEXT NOT NULL,

    CONSTRAINT "TshirtGroesse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TshirtBuchung" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "art" "TshirtBuchungArt" NOT NULL,
    "datum" DATE NOT NULL,
    "druckerei" TEXT,
    "geliefertAm" DATE,
    "betrag" INTEGER,
    "veranstaltungId" TEXT NOT NULL,
    "unterveranstaltungId" TEXT,
    "createdById" TEXT,

    CONSTRAINT "TshirtBuchung_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TshirtPosten" (
    "id" TEXT NOT NULL,
    "menge" INTEGER NOT NULL,
    "buchungId" TEXT NOT NULL,
    "groesseId" TEXT NOT NULL,

    CONSTRAINT "TshirtPosten_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CrewAufgabe_veranstaltungId_idx" ON "CrewAufgabe"("veranstaltungId");

-- CreateIndex
CREATE UNIQUE INDEX "TshirtAngebot_motivId_key" ON "TshirtAngebot"("motivId");

-- CreateIndex
CREATE UNIQUE INDEX "TshirtGroesse_veranstaltungId_name_key" ON "TshirtGroesse"("veranstaltungId", "name");

-- CreateIndex
CREATE INDEX "TshirtBuchung_veranstaltungId_idx" ON "TshirtBuchung"("veranstaltungId");

-- CreateIndex
CREATE INDEX "TshirtBuchung_unterveranstaltungId_idx" ON "TshirtBuchung"("unterveranstaltungId");

-- CreateIndex
CREATE UNIQUE INDEX "TshirtPosten_buchungId_groesseId_key" ON "TshirtPosten"("buchungId", "groesseId");

-- AddForeignKey
ALTER TABLE "Anmeldung" ADD CONSTRAINT "Anmeldung_crewAufgabeId_fkey" FOREIGN KEY ("crewAufgabeId") REFERENCES "CrewAufgabe"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Anmeldung" ADD CONSTRAINT "Anmeldung_tshirtGroesseId_fkey" FOREIGN KEY ("tshirtGroesseId") REFERENCES "TshirtGroesse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrewAufgabe" ADD CONSTRAINT "CrewAufgabe_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TshirtAngebot" ADD CONSTRAINT "TshirtAngebot_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TshirtAngebot" ADD CONSTRAINT "TshirtAngebot_motivId_fkey" FOREIGN KEY ("motivId") REFERENCES "File"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TshirtGroesse" ADD CONSTRAINT "TshirtGroesse_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "TshirtAngebot"("veranstaltungId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TshirtBuchung" ADD CONSTRAINT "TshirtBuchung_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "TshirtAngebot"("veranstaltungId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TshirtBuchung" ADD CONSTRAINT "TshirtBuchung_unterveranstaltungId_fkey" FOREIGN KEY ("unterveranstaltungId") REFERENCES "Unterveranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TshirtBuchung" ADD CONSTRAINT "TshirtBuchung_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TshirtPosten" ADD CONSTRAINT "TshirtPosten_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "TshirtBuchung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TshirtPosten" ADD CONSTRAINT "TshirtPosten_groesseId_fkey" FOREIGN KEY ("groesseId") REFERENCES "TshirtGroesse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

