-- CreateEnum
CREATE TYPE "RaumArt" AS ENUM ('ZIMMER', 'HUETTE', 'EINZELHUETTE', 'ZELT');

-- CreateEnum
CREATE TYPE "ZeltZustand" AS ENUM ('EINSATZBEREIT', 'DEFEKT');

-- AlterTable
ALTER TABLE "Anmeldung" ADD COLUMN     "schlafraumId" TEXT;

-- AlterTable
ALTER TABLE "Unterveranstaltung" ADD COLUMN     "essensortId" TEXT;

-- AlterTable
ALTER TABLE "Veranstaltung" ADD COLUMN     "essensplanungWarnen" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "Essensort" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "plaetze" INTEGER NOT NULL,
    "verantwortlich" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "veranstaltungId" TEXT NOT NULL,

    CONSTRAINT "Essensort_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Essensschicht" (
    "id" TEXT NOT NULL,
    "type" "MahlzeitType" NOT NULL,
    "von" TEXT NOT NULL,
    "bis" TEXT NOT NULL,
    "veranstaltungId" TEXT NOT NULL,

    CONSTRAINT "Essensschicht_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Essenszuordnung" (
    "id" TEXT NOT NULL,
    "type" "MahlzeitType" NOT NULL,
    "datum" DATE,
    "unterveranstaltungId" TEXT NOT NULL,
    "schichtId" TEXT,

    CONSTRAINT "Essenszuordnung_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Unterkunft" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "zusatz" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "veranstaltungId" TEXT NOT NULL,

    CONSTRAINT "Unterkunft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Schlafraum" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "art" "RaumArt" NOT NULL,
    "plaetze" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "reserviertFuer" TEXT,
    "bemerkung" TEXT,
    "unterkunftId" TEXT NOT NULL,
    "zeltbestandId" TEXT,

    CONSTRAINT "Schlafraum_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Belegung" (
    "id" TEXT NOT NULL,
    "weiblich" INTEGER NOT NULL DEFAULT 0,
    "maennlich" INTEGER NOT NULL DEFAULT 0,
    "divers" INTEGER NOT NULL DEFAULT 0,
    "schlafraumId" TEXT NOT NULL,
    "unterveranstaltungId" TEXT NOT NULL,

    CONSTRAINT "Belegung_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Zelttyp" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "plaetze" INTEGER NOT NULL,
    "flaeche" DOUBLE PRECISION NOT NULL,
    "gewicht" INTEGER NOT NULL,

    CONSTRAINT "Zelttyp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Zeltbestand" (
    "id" TEXT NOT NULL,
    "gliederungId" TEXT,
    "zelttypId" TEXT NOT NULL,
    "anzahl" INTEGER NOT NULL,
    "baujahr" INTEGER,
    "zustand" "ZeltZustand" NOT NULL DEFAULT 'EINSATZBEREIT',
    "mangel" TEXT,
    "lagerort" TEXT,
    "ansprechperson" TEXT,
    "bemerkung" TEXT,

    CONSTRAINT "Zeltbestand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Zelteinsatz" (
    "id" TEXT NOT NULL,
    "anzahl" INTEGER NOT NULL,
    "veranstaltungId" TEXT NOT NULL,
    "zeltbestandId" TEXT NOT NULL,

    CONSTRAINT "Zelteinsatz_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Essensort_veranstaltungId_idx" ON "Essensort"("veranstaltungId");

-- CreateIndex
CREATE INDEX "Essensschicht_veranstaltungId_idx" ON "Essensschicht"("veranstaltungId");

-- CreateIndex
CREATE INDEX "Essenszuordnung_unterveranstaltungId_idx" ON "Essenszuordnung"("unterveranstaltungId");

-- CreateIndex
CREATE INDEX "Unterkunft_veranstaltungId_idx" ON "Unterkunft"("veranstaltungId");

-- CreateIndex
CREATE INDEX "Schlafraum_unterkunftId_idx" ON "Schlafraum"("unterkunftId");

-- CreateIndex
CREATE INDEX "Belegung_unterveranstaltungId_idx" ON "Belegung"("unterveranstaltungId");

-- CreateIndex
CREATE UNIQUE INDEX "Belegung_schlafraumId_unterveranstaltungId_key" ON "Belegung"("schlafraumId", "unterveranstaltungId");

-- CreateIndex
CREATE UNIQUE INDEX "Zelttyp_name_key" ON "Zelttyp"("name");

-- CreateIndex
CREATE INDEX "Zeltbestand_gliederungId_idx" ON "Zeltbestand"("gliederungId");

-- CreateIndex
CREATE UNIQUE INDEX "Zelteinsatz_veranstaltungId_zeltbestandId_key" ON "Zelteinsatz"("veranstaltungId", "zeltbestandId");

-- AddForeignKey
ALTER TABLE "Anmeldung" ADD CONSTRAINT "Anmeldung_schlafraumId_fkey" FOREIGN KEY ("schlafraumId") REFERENCES "Schlafraum"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Essensort" ADD CONSTRAINT "Essensort_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Essensschicht" ADD CONSTRAINT "Essensschicht_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Essenszuordnung" ADD CONSTRAINT "Essenszuordnung_unterveranstaltungId_fkey" FOREIGN KEY ("unterveranstaltungId") REFERENCES "Unterveranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Essenszuordnung" ADD CONSTRAINT "Essenszuordnung_schichtId_fkey" FOREIGN KEY ("schichtId") REFERENCES "Essensschicht"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Unterkunft" ADD CONSTRAINT "Unterkunft_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Schlafraum" ADD CONSTRAINT "Schlafraum_unterkunftId_fkey" FOREIGN KEY ("unterkunftId") REFERENCES "Unterkunft"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Schlafraum" ADD CONSTRAINT "Schlafraum_zeltbestandId_fkey" FOREIGN KEY ("zeltbestandId") REFERENCES "Zeltbestand"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Belegung" ADD CONSTRAINT "Belegung_schlafraumId_fkey" FOREIGN KEY ("schlafraumId") REFERENCES "Schlafraum"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Belegung" ADD CONSTRAINT "Belegung_unterveranstaltungId_fkey" FOREIGN KEY ("unterveranstaltungId") REFERENCES "Unterveranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Unterveranstaltung" ADD CONSTRAINT "Unterveranstaltung_essensortId_fkey" FOREIGN KEY ("essensortId") REFERENCES "Essensort"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Zeltbestand" ADD CONSTRAINT "Zeltbestand_gliederungId_fkey" FOREIGN KEY ("gliederungId") REFERENCES "Gliederung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Zeltbestand" ADD CONSTRAINT "Zeltbestand_zelttypId_fkey" FOREIGN KEY ("zelttypId") REFERENCES "Zelttyp"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Zelteinsatz" ADD CONSTRAINT "Zelteinsatz_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Zelteinsatz" ADD CONSTRAINT "Zelteinsatz_zeltbestandId_fkey" FOREIGN KEY ("zeltbestandId") REFERENCES "Zeltbestand"("id") ON DELETE CASCADE ON UPDATE CASCADE;

