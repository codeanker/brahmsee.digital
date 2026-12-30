-- CreateTable
CREATE TABLE "Anwesenheit" (
    "anmeldungId" TEXT NOT NULL,
    "daSeit" TIMESTAMP(3),
    "kommtGegen" TEXT,
    "abgehaktVonId" TEXT,

    CONSTRAINT "Anwesenheit_pkey" PRIMARY KEY ("anmeldungId")
);

-- AddForeignKey
ALTER TABLE "Anwesenheit" ADD CONSTRAINT "Anwesenheit_anmeldungId_fkey" FOREIGN KEY ("anmeldungId") REFERENCES "Anmeldung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Anwesenheit" ADD CONSTRAINT "Anwesenheit_abgehaktVonId_fkey" FOREIGN KEY ("abgehaktVonId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
