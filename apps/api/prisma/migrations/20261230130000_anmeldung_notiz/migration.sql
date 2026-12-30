-- CreateTable
CREATE TABLE "AnmeldungNotiz" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "text" TEXT NOT NULL,
    "anmeldungId" TEXT NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "AnmeldungNotiz_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AnmeldungNotiz_anmeldungId_idx" ON "AnmeldungNotiz"("anmeldungId");

-- AddForeignKey
ALTER TABLE "AnmeldungNotiz" ADD CONSTRAINT "AnmeldungNotiz_anmeldungId_fkey" FOREIGN KEY ("anmeldungId") REFERENCES "Anmeldung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnmeldungNotiz" ADD CONSTRAINT "AnmeldungNotiz_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
