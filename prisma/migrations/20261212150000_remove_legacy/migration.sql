-- DropForeignKey
ALTER TABLE "Gift" DROP CONSTRAINT "Gift_recipientId_fkey";

-- DropForeignKey
ALTER TABLE "Gift" DROP CONSTRAINT "Gift_secretSantaGroupId_fkey";

-- DropForeignKey
ALTER TABLE "Recipient" DROP CONSTRAINT "Recipient_secretSantaGroupId_fkey";

-- DropForeignKey
ALTER TABLE "User" DROP CONSTRAINT "User_appManagerId_fkey";

-- DropForeignKey
ALTER TABLE "SecretSantaGroup" DROP CONSTRAINT "SecretSantaGroup_managerId_fkey";

-- DropIndex
DROP INDEX "User_stripeCustomerId_key";

-- DropIndex
DROP INDEX "User_googleId_key";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "appManagerId",
DROP COLUMN "googleId",
DROP COLUMN "isActive",
DROP COLUMN "stripeCustomerId",
DROP COLUMN "subscriptionID";

-- DropTable
DROP TABLE "Gift";

-- DropTable
DROP TABLE "Recipient";

-- DropTable
DROP TABLE "SecretSantaGroup";

-- DropTable
DROP TABLE "AppManager";

