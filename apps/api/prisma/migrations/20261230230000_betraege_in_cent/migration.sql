-- Teilnahmebeiträge standen in ganzen Euro und stehen danach in Cent.
-- Ein Wert über 500 könnte schon ein Betrag in Cent sein. Dann bricht die Migration ab, bevor sie etwas ändert.
DO $$
DECLARE
  auffaellig INTEGER;
BEGIN
  LOCK TABLE "Veranstaltung", "Unterveranstaltung" IN SHARE ROW EXCLUSIVE MODE;

  SELECT count(*) INTO auffaellig
  FROM (
    SELECT "teilnahmegebuehr" FROM "Veranstaltung"
    UNION ALL
    SELECT "teilnahmegebuehr" FROM "Unterveranstaltung"
  ) AS beitraege
  WHERE "teilnahmegebuehr" > 500;

  IF auffaellig > 0 THEN
    RAISE EXCEPTION 'Umstellung auf Cent abgebrochen: % Beiträge liegen über 500 und könnten schon in Cent stehen.', auffaellig;
  END IF;

  UPDATE "Veranstaltung" SET "teilnahmegebuehr" = "teilnahmegebuehr" * 100;
  UPDATE "Unterveranstaltung" SET "teilnahmegebuehr" = "teilnahmegebuehr" * 100;
END $$;
