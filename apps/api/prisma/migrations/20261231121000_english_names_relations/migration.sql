-- Die Schlüssel der beiden Verknüpfungstabellen heißen wie die Tabellen
ALTER TABLE "_RegistrationToMeal" RENAME CONSTRAINT "_AnmeldungToMahlzeit_A_fkey" TO "_RegistrationToMeal_A_fkey";
ALTER TABLE "_RegistrationToMeal" RENAME CONSTRAINT "_AnmeldungToMahlzeit_B_fkey" TO "_RegistrationToMeal_B_fkey";
ALTER TABLE "_FaqToSubEvent" RENAME CONSTRAINT "_FaqToUnterveranstaltung_A_fkey" TO "_FaqToSubEvent_A_fkey";
ALTER TABLE "_FaqToSubEvent" RENAME CONSTRAINT "_FaqToUnterveranstaltung_B_fkey" TO "_FaqToSubEvent_B_fkey";
