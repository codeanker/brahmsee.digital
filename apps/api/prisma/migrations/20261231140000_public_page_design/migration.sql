-- CreateEnum
CREATE TYPE "Seitenstil" AS ENUM ('GEZEICHNET', 'SCHLICHT');

-- CreateEnum
CREATE TYPE "Farbwelt" AS ENUM ('WALD', 'KUESTE', 'HERBST', 'ABEND', 'WINTER');

-- CreateEnum
CREATE TYPE "Zeichnung" AS ENUM ('ZELTLAGER', 'WASSER', 'HAUS', 'FEST');

-- CreateEnum
CREATE TYPE "GrundZeichnung" AS ENUM ('ZELT', 'SEE', 'RETTUNGSRING', 'LEUCHTTURM', 'LAGERFEUER', 'HAUS', 'GRUPPE', 'MUSIK', 'LERNEN', 'ESSEN', 'GEPAECK', 'BUS');

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "colorTheme" "Farbwelt",
ADD COLUMN     "illustration" "Zeichnung",
ADD COLUMN     "pageStyle" "Seitenstil";

-- AlterTable
ALTER TABLE "SubEventLandingMiscellaneous" ADD COLUMN     "illustration" "GrundZeichnung";

-- AlterTable
ALTER TABLE "SubEventLandingSettings" ADD COLUMN     "colorTheme" "Farbwelt",
ADD COLUMN     "illustration" "Zeichnung",
ADD COLUMN     "pageStyle" "Seitenstil";
