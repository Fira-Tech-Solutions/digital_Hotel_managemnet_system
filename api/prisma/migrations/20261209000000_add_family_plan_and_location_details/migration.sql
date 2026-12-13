-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "discountAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "familyPlanCode" TEXT,
ADD COLUMN     "familyPlanId" TEXT,
ADD COLUMN     "floor" INTEGER,
ADD COLUMN     "locationName" TEXT,
ADD COLUMN     "locationType" TEXT;

-- AlterTable
ALTER TABLE "Table" ADD COLUMN     "area" TEXT,
ADD COLUMN     "capacity" INTEGER,
ADD COLUMN     "floor" INTEGER,
ADD COLUMN     "locationType" "LocationType" NOT NULL DEFAULT 'RESTAURANT_TABLE',
ADD COLUMN     "zone" TEXT DEFAULT 'MAIN DINING';

-- CreateTable
CREATE TABLE "FamilyPlan" (
    "id" TEXT NOT NULL,
    "hotelId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "familyName" TEXT NOT NULL,
    "contactPhone" TEXT,
    "contactEmail" TEXT,
    "packageName" TEXT NOT NULL DEFAULT 'Family Stay Package',
    "stayDays" INTEGER NOT NULL DEFAULT 1,
    "discountPercent" DECIMAL(5,2) NOT NULL DEFAULT 10,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "expiresAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FamilyPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FamilyPlan_code_key" ON "FamilyPlan"("code");

-- CreateIndex
CREATE INDEX "FamilyPlan_hotelId_idx" ON "FamilyPlan"("hotelId");

-- CreateIndex
CREATE INDEX "FamilyPlan_code_idx" ON "FamilyPlan"("code");

-- AddForeignKey
ALTER TABLE "FamilyPlan" ADD CONSTRAINT "FamilyPlan_hotelId_fkey" FOREIGN KEY ("hotelId") REFERENCES "Hotel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_familyPlanId_fkey" FOREIGN KEY ("familyPlanId") REFERENCES "FamilyPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
