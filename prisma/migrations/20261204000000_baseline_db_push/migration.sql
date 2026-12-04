-- Baseline: objects that were added to the database with 'prisma db push' before migrations were used again.
-- Already applied on the existing database (marked with 'prisma migrate resolve --applied'); runs normally on a fresh database.

CREATE TYPE "SubscriptionPlan" AS ENUM ('monthly', 'annual');

CREATE TYPE "SubscriptionStatus" AS ENUM ('pending_payment', 'active', 'expired', 'cancelled');

CREATE TYPE "PaymentMethod" AS ENUM ('wish_money', 'omt', 'cash_delivery', 'credit_card');

CREATE TYPE "AuditAction" AS ENUM ('VENDOR_APPROVED', 'VENDOR_REJECTED', 'VENDOR_SUSPENDED', 'VENDOR_REACTIVATED', 'PRODUCT_SUSPENDED', 'PRODUCT_UNSUSPENDED', 'ORDER_STATUS_CHANGED', 'USER_ROLE_CHANGED', 'SUBSCRIPTION_APPROVED', 'SUBSCRIPTION_REJECTED', 'SUBSCRIPTION_CANCELLED', 'SETTINGS_UPDATED', 'ADMIN_LOGIN');

ALTER TABLE "User" ADD COLUMN "googleId" TEXT;

ALTER TABLE "User" ADD COLUMN "facebookId" TEXT;

ALTER TABLE "User" ADD COLUMN "isVerified" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "User" ADD COLUMN "emailVerificationToken" TEXT;

ALTER TABLE "User" ADD COLUMN "emailVerificationExpiry" TIMESTAMP(3);

ALTER TABLE "Vendor" ADD COLUMN "whatsapp" TEXT;

ALTER TABLE "Vendor" ADD COLUMN "instagram" TEXT;

ALTER TABLE "Vendor" ADD COLUMN "facebook" TEXT;

ALTER TABLE "Vendor" ADD COLUMN "tiktok" TEXT;

ALTER TABLE "Vendor" ADD COLUMN "youtube" TEXT;

CREATE TABLE "VendorSubscription" (
    "id" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "plan" "SubscriptionPlan" NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'pending_payment',
    "paymentMethod" "PaymentMethod",
    "amount" DOUBLE PRECISION NOT NULL,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "paymentProof" TEXT,
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VendorSubscription_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" "AuditAction" NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "targetName" TEXT NOT NULL,
    "details" JSONB,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SiteSettings" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "siteName" TEXT NOT NULL DEFAULT 'SouQna',
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "commissionRate" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "autoApproveVendors" BOOLEAN NOT NULL DEFAULT false,
    "maintenanceMode" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteSettings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");

CREATE UNIQUE INDEX "User_facebookId_key" ON "User"("facebookId");

CREATE INDEX "VendorSubscription_vendorId_status_idx" ON "VendorSubscription"("vendorId", "status");

CREATE INDEX "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");

CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");

CREATE INDEX "AuditLog_targetType_targetId_idx" ON "AuditLog"("targetType", "targetId");

ALTER TABLE "VendorSubscription" ADD CONSTRAINT "VendorSubscription_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
