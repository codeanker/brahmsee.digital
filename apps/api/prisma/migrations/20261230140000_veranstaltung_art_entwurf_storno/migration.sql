-- CreateEnum
CREATE TYPE "VeranstaltungArt" AS ENUM ('KINDER_FAMILIEN', 'JUGEND', 'CREW', 'LEHRGANG', 'VERBAND', 'SONSTIGE');

-- CreateEnum
CREATE TYPE "StornoBezug" AS ENUM ('BEGINN', 'MELDESCHLUSS');

-- CreateEnum
CREATE TYPE "StornoEinheit" AS ENUM ('PROZENT', 'BETRAG');

-- AlterTable
ALTER TABLE "Veranstaltung" ADD COLUMN     "art" "VeranstaltungArt" NOT NULL DEFAULT 'SONSTIGE',
ADD COLUMN     "entwurf" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "stornoBegruendung" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "stornoBezug" "StornoBezug" NOT NULL DEFAULT 'BEGINN',
ADD COLUMN     "stornoEinheit" "StornoEinheit" NOT NULL DEFAULT 'PROZENT',
ADD COLUMN     "stornoErsatzpersonFrei" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "stornoNachBeginn" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "stornoTshirtVoll" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "StornoStufe" (
    "id" TEXT NOT NULL,
    "tage" INTEGER NOT NULL,
    "wert" INTEGER NOT NULL,
    "veranstaltungId" TEXT NOT NULL,

    CONSTRAINT "StornoStufe_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StornoStufe_veranstaltungId_tage_key" ON "StornoStufe"("veranstaltungId", "tage");

-- AddForeignKey
ALTER TABLE "StornoStufe" ADD CONSTRAINT "StornoStufe_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;
