-- Liste d'envies partagée par un lien, et réservation par un proche sans compte.
ALTER TABLE "User" ADD COLUMN "listCode" TEXT;
CREATE UNIQUE INDEX "User_listCode_key" ON "User"("listCode");
ALTER TABLE "WishlistItem" ADD COLUMN "takenKey" VARCHAR(64);
