ALTER TABLE "Shipment" ADD COLUMN "creationKey" TEXT;
CREATE UNIQUE INDEX "Shipment_userId_creationKey_key" ON "Shipment"("userId", "creationKey");
