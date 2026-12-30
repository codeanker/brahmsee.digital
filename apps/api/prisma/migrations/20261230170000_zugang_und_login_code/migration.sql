-- CreateEnum
CREATE TYPE "AccountZugang" AS ENUM ('TEILNEHMEND', 'VERWALTUNG');

-- AlterTable
ALTER TABLE "Account" ADD COLUMN "zugang" "AccountZugang" NOT NULL DEFAULT 'VERWALTUNG';
ALTER TABLE "Account" ADD COLUMN "passwordResetExpiresAt" TIMESTAMP(3);

-- Bestehende Accounts einordnen: Wer keine Rolle in der Verwaltung hat, nimmt teil.
-- Ausgenommen sind Personen, die sich über das ISC angemeldet haben und keine eigene Anmeldung besitzen.
UPDATE "Account" SET "zugang" = 'TEILNEHMEND'
WHERE "role" = 'USER'
  AND ("dlrgOauthId" IS NULL OR EXISTS (SELECT 1 FROM "Anmeldung" WHERE "Anmeldung"."accountId" = "Account"."id"));

-- Eine Rolle in der Verwaltung gibt es nur mit dem Login der Verwaltung
ALTER TABLE "Account" ADD CONSTRAINT "Account_zugang_role_check" CHECK ("role" = 'USER' OR "zugang" = 'VERWALTUNG');

-- CreateTable
CREATE TABLE "LoginCode" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accountId" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "versuche" INTEGER NOT NULL DEFAULT 0,
    "usedAt" TIMESTAMP(3),

    CONSTRAINT "LoginCode_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LoginCode_accountId_createdAt_idx" ON "LoginCode"("accountId", "createdAt");

-- AddForeignKey
ALTER TABLE "LoginCode" ADD CONSTRAINT "LoginCode_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
