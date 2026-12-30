-- AlterTable
ALTER TABLE "Account" ADD COLUMN "lastLoginAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "AnmeldungLink" ALTER COLUMN "createdById" DROP NOT NULL;

-- DropForeignKey
ALTER TABLE "Anmeldung" DROP CONSTRAINT "Anmeldung_accountId_fkey";

-- DropForeignKey
ALTER TABLE "AnmeldungLink" DROP CONSTRAINT "AnmeldungLink_createdById_fkey";

-- AddForeignKey
ALTER TABLE "Anmeldung" ADD CONSTRAINT "Anmeldung_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnmeldungLink" ADD CONSTRAINT "AnmeldungLink_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
