-- CreateEnum
CREATE TYPE "FaktorArt" AS ENUM ('APP', 'PASSKEY');

-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "faktorVersuche" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "faktorVersucheAb" TIMESTAMP(3),
ADD COLUMN     "passkeyAufgabe" TEXT,
ADD COLUMN     "sitzung" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "ZweiterFaktor" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accountId" TEXT NOT NULL,
    "art" "FaktorArt" NOT NULL,
    "geheimnis" TEXT,
    "letzterSchritt" INTEGER NOT NULL DEFAULT 0,
    "credentialId" TEXT,
    "publicKey" BYTEA,
    "zaehler" BIGINT NOT NULL DEFAULT 0,
    "transports" TEXT[],

    CONSTRAINT "ZweiterFaktor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Wiederherstellungscode" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accountId" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3),

    CONSTRAINT "Wiederherstellungscode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GemerktesGeraet" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accountId" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GemerktesGeraet_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ZweiterFaktor_credentialId_key" ON "ZweiterFaktor"("credentialId");

-- CreateIndex
CREATE UNIQUE INDEX "ZweiterFaktor_accountId_art_key" ON "ZweiterFaktor"("accountId", "art");

-- CreateIndex
CREATE INDEX "Wiederherstellungscode_accountId_idx" ON "Wiederherstellungscode"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "GemerktesGeraet_hash_key" ON "GemerktesGeraet"("hash");

-- CreateIndex
CREATE INDEX "GemerktesGeraet_accountId_idx" ON "GemerktesGeraet"("accountId");

-- AddForeignKey
ALTER TABLE "ZweiterFaktor" ADD CONSTRAINT "ZweiterFaktor_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Wiederherstellungscode" ADD CONSTRAINT "Wiederherstellungscode_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GemerktesGeraet" ADD CONSTRAINT "GemerktesGeraet_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

