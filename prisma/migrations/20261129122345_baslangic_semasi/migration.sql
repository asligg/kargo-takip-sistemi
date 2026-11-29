-- CreateEnum
CREATE TYPE "Role" AS ENUM ('musteri', 'sube', 'kurye', 'yonetici');

-- CreateEnum
CREATE TYPE "BranchType" AS ENUM ('sube', 'transfer');

-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('OLUSTURULDU', 'SUBEYE_TESLIM', 'TRANSFER_MERKEZINDE', 'VARIS_SUBESINDE', 'DAGITIMDA', 'TESLIM_EDILDI', 'TESLIM_EDILEMEDI', 'IADE');

-- CreateEnum
CREATE TYPE "PackageType" AS ENUM ('dosya', 'koli');

-- CreateEnum
CREATE TYPE "DeliveryOption" AS ENUM ('ADRES', 'BASKA_GUN', 'SUBEDEN', 'KOMSU', 'YESIL_GUN');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "greenPoints" INTEGER NOT NULL DEFAULT 0,
    "failedLogins" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "branchId" TEXT,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Address" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "city" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "userId" TEXT NOT NULL,

    CONSTRAINT "Address_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Branch" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "type" "BranchType" NOT NULL,
    "address" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "greenDay" INTEGER,

    CONSTRAINT "Branch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shipment" (
    "trackingNo" TEXT NOT NULL,
    "status" "ShipmentStatus" NOT NULL DEFAULT 'OLUSTURULDU',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estimatedDelivery" TEXT NOT NULL,
    "senderName" TEXT NOT NULL,
    "senderPhone" TEXT NOT NULL,
    "senderEmail" TEXT,
    "senderCity" TEXT NOT NULL,
    "senderDistrict" TEXT NOT NULL,
    "senderAddress" TEXT NOT NULL,
    "receiverName" TEXT NOT NULL,
    "receiverPhone" TEXT NOT NULL,
    "receiverEmail" TEXT,
    "receiverCity" TEXT NOT NULL,
    "receiverDistrict" TEXT NOT NULL,
    "receiverAddress" TEXT NOT NULL,
    "receiverLat" DOUBLE PRECISION,
    "receiverLng" DOUBLE PRECISION,
    "packageType" "PackageType" NOT NULL,
    "weightKg" DOUBLE PRECISION NOT NULL,
    "desi" DOUBLE PRECISION NOT NULL,
    "description" TEXT,
    "price" DOUBLE PRECISION NOT NULL,
    "greenDiscount" DOUBLE PRECISION,
    "greenAwarded" INTEGER,
    "customerId" TEXT,
    "courierId" TEXT,
    "originBranchId" TEXT NOT NULL,
    "destBranchId" TEXT NOT NULL,

    CONSTRAINT "Shipment_pkey" PRIMARY KEY ("trackingNo")
);

-- CreateTable
CREATE TABLE "StatusEvent" (
    "id" SERIAL NOT NULL,
    "status" "ShipmentStatus" NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "trackingNo" TEXT NOT NULL,
    "branchId" TEXT,

    CONSTRAINT "StatusEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryCode" (
    "trackingNo" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeliveryCode_pkey" PRIMARY KEY ("trackingNo")
);

-- CreateTable
CREATE TABLE "DeliveryPreference" (
    "trackingNo" TEXT NOT NULL,
    "option" "DeliveryOption" NOT NULL,
    "date" TEXT,
    "neighbor" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeliveryPreference_pkey" PRIMARY KEY ("trackingNo")
);

-- CreateTable
CREATE TABLE "TariffRow" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "minDesi" DOUBLE PRECISION NOT NULL,
    "maxDesi" DOUBLE PRECISION,
    "price" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "TariffRow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" SERIAL NOT NULL,
    "to" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "trackingNo" TEXT,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Rating" (
    "trackingNo" TEXT NOT NULL,
    "delivery" INTEGER NOT NULL,
    "courier" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Rating_pkey" PRIMARY KEY ("trackingNo")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "Address_userId_idx" ON "Address"("userId");

-- CreateIndex
CREATE INDEX "Shipment_customerId_idx" ON "Shipment"("customerId");

-- CreateIndex
CREATE INDEX "Shipment_courierId_idx" ON "Shipment"("courierId");

-- CreateIndex
CREATE INDEX "Shipment_destBranchId_status_idx" ON "Shipment"("destBranchId", "status");

-- CreateIndex
CREATE INDEX "Shipment_receiverEmail_idx" ON "Shipment"("receiverEmail");

-- CreateIndex
CREATE INDEX "StatusEvent_trackingNo_date_idx" ON "StatusEvent"("trackingNo", "date");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Address" ADD CONSTRAINT "Address_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_courierId_fkey" FOREIGN KEY ("courierId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_originBranchId_fkey" FOREIGN KEY ("originBranchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_destBranchId_fkey" FOREIGN KEY ("destBranchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StatusEvent" ADD CONSTRAINT "StatusEvent_trackingNo_fkey" FOREIGN KEY ("trackingNo") REFERENCES "Shipment"("trackingNo") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StatusEvent" ADD CONSTRAINT "StatusEvent_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryCode" ADD CONSTRAINT "DeliveryCode_trackingNo_fkey" FOREIGN KEY ("trackingNo") REFERENCES "Shipment"("trackingNo") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryPreference" ADD CONSTRAINT "DeliveryPreference_trackingNo_fkey" FOREIGN KEY ("trackingNo") REFERENCES "Shipment"("trackingNo") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_trackingNo_fkey" FOREIGN KEY ("trackingNo") REFERENCES "Shipment"("trackingNo") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rating" ADD CONSTRAINT "Rating_trackingNo_fkey" FOREIGN KEY ("trackingNo") REFERENCES "Shipment"("trackingNo") ON DELETE CASCADE ON UPDATE CASCADE;
