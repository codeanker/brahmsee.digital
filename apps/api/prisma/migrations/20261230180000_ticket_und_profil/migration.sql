-- Angaben der Gliederung, die beim Ticket stehen
ALTER TABLE "Unterveranstaltung"
  ADD COLUMN "anreise" TEXT,
  ADD COLUMN "rueckreise" TEXT,
  ADD COLUMN "kontaktName" TEXT,
  ADD COLUMN "packliste" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Personen, die Teilnehmende im Profil anlegen, noch bevor es eine Anmeldung gibt
ALTER TABLE "Person" ADD COLUMN "verwaltetVonId" TEXT;
CREATE INDEX "Person_verwaltetVonId_idx" ON "Person"("verwaltetVonId");
ALTER TABLE "Person" ADD CONSTRAINT "Person_verwaltetVonId_fkey"
  FOREIGN KEY ("verwaltetVonId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Ein Code bestätigt auch eine neue E-Mail-Adresse. Er gilt dann nicht für den Login.
ALTER TABLE "LoginCode" ADD COLUMN "neueEmail" TEXT;
