-- Bestehende Seiten bleiben erreichbar, neue sind erst nach dem Veröffentlichen zu sehen
ALTER TABLE "Unterveranstaltung" ADD COLUMN "veroeffentlicht" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Unterveranstaltung" ALTER COLUMN "veroeffentlicht" SET DEFAULT false;
ALTER TABLE "Unterveranstaltung" ADD COLUMN "kontaktTelefon" TEXT;

-- Eigene Reihenfolge, am Anfang so, wie die Seite bisher aussah
ALTER TABLE "UnterveranstaltungLandingImages" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;
UPDATE "UnterveranstaltungLandingImages" AS bild SET "position" = nummer.position
FROM (
  SELECT id, row_number() OVER (PARTITION BY "unterveranstaltungLandingSettingsId" ORDER BY id) - 1 AS position
  FROM "UnterveranstaltungLandingImages"
) AS nummer
WHERE bild.id = nummer.id;

ALTER TABLE "UnterveranstaltungLandingMiscellaneous" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;
UPDATE "UnterveranstaltungLandingMiscellaneous" AS grund SET "position" = nummer.position
FROM (
  SELECT id, row_number() OVER (PARTITION BY "unterveranstaltungLandingSettingsId" ORDER BY id) - 1 AS position
  FROM "UnterveranstaltungLandingMiscellaneous"
) AS nummer
WHERE grund.id = nummer.id;

ALTER TABLE "faqs" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;
UPDATE "faqs" AS frage SET "position" = nummer.position
FROM (
  SELECT f.id, row_number() OVER (PARTITION BY k."unterveranstaltungId" ORDER BY k.name, f.id) - 1 AS position
  FROM "faqs" AS f JOIN "faq_categories" AS k ON k.id = f."categoryId"
) AS nummer
WHERE frage.id = nummer.id;
