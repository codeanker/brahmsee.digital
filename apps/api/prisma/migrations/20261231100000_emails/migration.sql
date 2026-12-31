-- CreateEnum
CREATE TYPE "RundmailStand" AS ENUM ('ENTWURF', 'GEPLANT', 'WIRD_GESENDET', 'GESENDET');

-- CreateEnum
CREATE TYPE "ZustellStand" AS ENUM ('WARTET', 'IN_ARBEIT', 'GESENDET', 'ZUGESTELLT', 'FEHLGESCHLAGEN');

-- CreateEnum
CREATE TYPE "MailAnlass" AS ENUM ('ANMELDUNG_EINGEGANGEN', 'ANMELDUNG_BESTAETIGT', 'ANMELDUNG_ABGELEHNT', 'ANMELDUNG_STORNIERT', 'FOTO_FEHLT', 'REISEKOSTENFORMULAR', 'REISEKOSTEN_FREIGEGEBEN', 'NEUE_ANMELDUNG');

-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "benachrichtigungen" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "Rundmail" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "veranstaltungId" TEXT NOT NULL,
    "gliederungId" TEXT,
    "stand" "RundmailStand" NOT NULL DEFAULT 'ENTWURF',
    "betreff" TEXT NOT NULL DEFAULT '',
    "vorschautext" TEXT NOT NULL DEFAULT '',
    "inhalt" JSONB NOT NULL,
    "auswahl" JSONB NOT NULL,
    "antwortAn" TEXT,
    "titelbild" TEXT NOT NULL DEFAULT 'standard',
    "programmhinweis" BOOLEAN NOT NULL DEFAULT false,
    "geplantFuer" TIMESTAMP(3),
    "gesendetAm" TIMESTAMP(3),
    "createdById" TEXT,
    "gesendetVonId" TEXT,

    CONSTRAINT "Rundmail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RundmailEmpfaenger" (
    "id" TEXT NOT NULL,
    "rundmailId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "werte" JSONB NOT NULL,
    "anmeldungIds" TEXT[],
    "gliederungIds" TEXT[],
    "stand" "ZustellStand" NOT NULL DEFAULT 'WARTET',
    "grund" TEXT,
    "standSeit" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RundmailEmpfaenger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RundmailAnhang" (
    "fileId" TEXT NOT NULL,
    "rundmailId" TEXT NOT NULL,

    CONSTRAINT "RundmailAnhang_pkey" PRIMARY KEY ("fileId")
);

-- CreateTable
CREATE TABLE "Mailvorlage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "beschreibung" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL DEFAULT 0,
    "betreff" TEXT NOT NULL DEFAULT '',
    "vorschautext" TEXT NOT NULL DEFAULT '',
    "inhalt" JSONB NOT NULL,
    "titelbild" TEXT NOT NULL DEFAULT 'standard',
    "programmhinweis" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Mailvorlage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mailaussehen" (
    "veranstaltungId" TEXT NOT NULL,
    "logoId" TEXT,
    "farbe" TEXT NOT NULL,
    "titelbild" TEXT NOT NULL,
    "fussName" TEXT NOT NULL,
    "grussformel" TEXT NOT NULL,
    "grundNennen" BOOLEAN NOT NULL,
    "gliederungName" BOOLEAN NOT NULL,
    "gliederungTitelbild" BOOLEAN NOT NULL,

    CONSTRAINT "Mailaussehen_pkey" PRIMARY KEY ("veranstaltungId")
);

-- CreateTable
CREATE TABLE "AutomatischeMail" (
    "veranstaltungId" TEXT NOT NULL,
    "anlass" "MailAnlass" NOT NULL,
    "aktiv" BOOLEAN NOT NULL,
    "betreff" TEXT,
    "inhalt" JSONB,

    CONSTRAINT "AutomatischeMail_pkey" PRIMARY KEY ("veranstaltungId","anlass")
);

-- CreateTable
CREATE TABLE "Mailbild" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fileId" TEXT NOT NULL,

    CONSTRAINT "Mailbild_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mailmerker" (
    "schluessel" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Mailmerker_pkey" PRIMARY KEY ("schluessel")
);

-- CreateIndex
CREATE INDEX "Rundmail_veranstaltungId_idx" ON "Rundmail"("veranstaltungId");

-- CreateIndex
CREATE INDEX "Rundmail_stand_geplantFuer_idx" ON "Rundmail"("stand", "geplantFuer");

-- CreateIndex
CREATE INDEX "RundmailEmpfaenger_gliederungIds_idx" ON "RundmailEmpfaenger" USING GIN ("gliederungIds");

-- CreateIndex
CREATE UNIQUE INDEX "RundmailEmpfaenger_rundmailId_email_key" ON "RundmailEmpfaenger"("rundmailId", "email");

-- CreateIndex
CREATE INDEX "RundmailAnhang_rundmailId_idx" ON "RundmailAnhang"("rundmailId");

-- CreateIndex
CREATE UNIQUE INDEX "Mailbild_fileId_key" ON "Mailbild"("fileId");

-- AddForeignKey
ALTER TABLE "Rundmail" ADD CONSTRAINT "Rundmail_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rundmail" ADD CONSTRAINT "Rundmail_gliederungId_fkey" FOREIGN KEY ("gliederungId") REFERENCES "Gliederung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rundmail" ADD CONSTRAINT "Rundmail_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rundmail" ADD CONSTRAINT "Rundmail_gesendetVonId_fkey" FOREIGN KEY ("gesendetVonId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RundmailEmpfaenger" ADD CONSTRAINT "RundmailEmpfaenger_rundmailId_fkey" FOREIGN KEY ("rundmailId") REFERENCES "Rundmail"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RundmailAnhang" ADD CONSTRAINT "RundmailAnhang_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "File"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RundmailAnhang" ADD CONSTRAINT "RundmailAnhang_rundmailId_fkey" FOREIGN KEY ("rundmailId") REFERENCES "Rundmail"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mailaussehen" ADD CONSTRAINT "Mailaussehen_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mailaussehen" ADD CONSTRAINT "Mailaussehen_logoId_fkey" FOREIGN KEY ("logoId") REFERENCES "Mailbild"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomatischeMail" ADD CONSTRAINT "AutomatischeMail_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mailbild" ADD CONSTRAINT "Mailbild_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "File"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Vorlagen für den Anfang, sie lassen sich danach ändern und löschen
INSERT INTO "Mailvorlage" ("id", "name", "beschreibung", "position", "betreff", "vorschautext", "titelbild", "programmhinweis", "inhalt") VALUES
    ('01980000-0000-7000-8000-000000000101', 'Kurz vor der Veranstaltung', 'Packliste, Anreise und Ansprechperson', 1, 'Packliste und Abfahrtszeiten', 'Das Wichtigste für die Anreise am {beginn}', 'standard', false, '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Bald geht es los"}]},{"type":"paragraph","content":[{"type":"text","text":"Moin "},{"type":"platzhalter","attrs":{"name":"vorname"}},{"type":"text","text":","}]},{"type":"paragraph","content":[{"type":"text","text":"am "},{"type":"platzhalter","attrs":{"name":"beginn"}},{"type":"text","text":" beginnt „"},{"type":"platzhalter","attrs":{"name":"veranstaltung"}},{"type":"text","text":"“. Hier steht das Wichtigste für "},{"type":"platzhalter","attrs":{"name":"kinder"}},{"type":"text","text":"."}]},{"type":"angaben","content":[{"type":"angabe","content":[{"type":"angabeName","content":[{"type":"text","text":"Beginn"}]},{"type":"angabeWert","content":[{"type":"platzhalter","attrs":{"name":"beginn"}}]}]},{"type":"angabe","content":[{"type":"angabeName","content":[{"type":"text","text":"Ende"}]},{"type":"angabeWert","content":[{"type":"platzhalter","attrs":{"name":"ende"}}]}]},{"type":"angabe","content":[{"type":"angabeName","content":[{"type":"text","text":"Ort"}]},{"type":"angabeWert","content":[{"type":"platzhalter","attrs":{"name":"ort"}}]}]}]},{"type":"paragraph","content":[{"type":"text","text":"Bitte packt Schlafsack, Badesachen und Regenjacke ein. Die ganze Packliste und die Abfahrtszeit eurer Gliederung findest du beim Ticket."}]},{"type":"schaltflaeche","attrs":{"text":"Zu den Tickets","ziel":"TICKETS","adresse":""}}]}'),
    ('01980000-0000-7000-8000-000000000102', 'Fotos fehlen noch', 'Geht an alle ohne Foto', 2, 'Es fehlt noch ein Foto', 'Bitte bis zum {meldeschluss} hochladen', 'ohne', false, '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Es fehlt noch ein Foto"}]},{"type":"paragraph","content":[{"type":"text","text":"Moin "},{"type":"platzhalter","attrs":{"name":"vorname"}},{"type":"text","text":","}]},{"type":"paragraph","content":[{"type":"text","text":"für "},{"type":"platzhalter","attrs":{"name":"fotoFehlt"}},{"type":"text","text":" fehlt noch ein Foto. Wir brauchen es für den Ausweis vor Ort."}]},{"type":"schaltflaeche","attrs":{"text":"Foto hochladen","ziel":"FOTO","adresse":""}}]}'),
    ('01980000-0000-7000-8000-000000000103', 'Elternabend', 'Datum, Ort und Themen', 3, 'Einladung zum Elternabend', '', 'ohne', false, '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Einladung zum Elternabend"}]},{"type":"paragraph","content":[{"type":"text","text":"Moin "},{"type":"platzhalter","attrs":{"name":"vorname"}},{"type":"text","text":","}]},{"type":"paragraph","content":[{"type":"text","text":"vor „"},{"type":"platzhalter","attrs":{"name":"veranstaltung"}},{"type":"text","text":"“ treffen wir uns, um eure Fragen zu klären."}]},{"type":"angaben","content":[{"type":"angabe","content":[{"type":"angabeName","content":[{"type":"text","text":"Datum"}]},{"type":"angabeWert","content":[{"type":"text","text":"Bitte eintragen"}]}]},{"type":"angabe","content":[{"type":"angabeName","content":[{"type":"text","text":"Ort"}]},{"type":"angabeWert","content":[{"type":"text","text":"Bitte eintragen"}]}]},{"type":"angabe","content":[{"type":"angabeName","content":[{"type":"text","text":"Themen"}]},{"type":"angabeWert","content":[{"type":"text","text":"Anreise, Packliste, Notfälle"}]}]}]}]}'),
    ('01980000-0000-7000-8000-000000000104', 'Programmänderung', 'Was sich ändert und ab wann', 4, 'Änderung im Programm', '', 'abend', true, '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Im Programm ändert sich etwas"}]},{"type":"paragraph","content":[{"type":"text","text":"Moin "},{"type":"platzhalter","attrs":{"name":"vorname"}},{"type":"text","text":","}]},{"type":"paragraph","content":[{"type":"text","text":"bei „"},{"type":"platzhalter","attrs":{"name":"veranstaltung"}},{"type":"text","text":"“ ändert sich Folgendes:"}]},{"type":"angaben","content":[{"type":"angabe","content":[{"type":"angabeName","content":[{"type":"text","text":"Bisher"}]},{"type":"angabeWert","content":[{"type":"text","text":"Bitte eintragen"}]}]},{"type":"angabe","content":[{"type":"angabeName","content":[{"type":"text","text":"Neu"}]},{"type":"angabeWert","content":[{"type":"text","text":"Bitte eintragen"}]}]}]},{"type":"schaltflaeche","attrs":{"text":"Programm ansehen","ziel":"PROGRAMM","adresse":""}}]}'),
    ('01980000-0000-7000-8000-000000000105', 'Danke und Rückblick', 'Nach der Veranstaltung', 5, 'Danke, dass ihr dabei wart', '', 'tipi', false, '{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Danke, dass ihr dabei wart"}]},{"type":"paragraph","content":[{"type":"text","text":"Moin "},{"type":"platzhalter","attrs":{"name":"vorname"}},{"type":"text","text":","}]},{"type":"paragraph","content":[{"type":"text","text":"„"},{"type":"platzhalter","attrs":{"name":"veranstaltung"}},{"type":"text","text":"“ ist vorbei. Wir hoffen, ihr hattet eine gute Zeit."}]}]}'),
    ('01980000-0000-7000-8000-000000000106', 'Leere E-Mail', 'Nur Kopf und Fußzeile', 6, '', '', 'ohne', false, '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Moin "},{"type":"platzhalter","attrs":{"name":"vorname"}},{"type":"text","text":","}]},{"type":"paragraph"}]}');
