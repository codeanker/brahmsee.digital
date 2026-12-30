-- AlterTable
ALTER TABLE "File" ADD COLUMN     "size" INTEGER,
ADD COLUMN     "uploadedById" TEXT;

-- AddForeignKey
ALTER TABLE "File" ADD CONSTRAINT "File_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
