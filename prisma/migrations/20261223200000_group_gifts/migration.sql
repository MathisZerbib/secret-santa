-- Cadeau à plusieurs sur une liste partagée : le prix visé, et la part annoncée par chacun.
ALTER TABLE "WishlistItem" ADD COLUMN "groupGoal" INTEGER;
CREATE TABLE "GiftShare" (
    "itemId" TEXT NOT NULL,
    "key" VARCHAR(64) NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "amount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GiftShare_pkey" PRIMARY KEY ("itemId", "key")
);

ALTER TABLE "GiftShare" ADD CONSTRAINT "GiftShare_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "WishlistItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
