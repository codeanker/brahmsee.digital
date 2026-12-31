-- AlterTable
ALTER TABLE "Event" ADD COLUMN "requestPhoto" BOOLEAN NOT NULL DEFAULT false;

-- Für bestehende Veranstaltungen ändert sich nichts, sie fragen weiter nach dem Foto
UPDATE "Event" SET "requestPhoto" = true;
