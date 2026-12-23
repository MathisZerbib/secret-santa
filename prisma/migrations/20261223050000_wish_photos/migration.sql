ALTER TABLE "WishlistItem" ADD COLUMN "photos" JSONB;

CREATE TABLE "WishPhoto" (
    "itemId" TEXT NOT NULL,
    "type" VARCHAR(20) NOT NULL,
    "data" BYTEA NOT NULL,
    CONSTRAINT "WishPhoto_pkey" PRIMARY KEY ("itemId")
);
ALTER TABLE "WishPhoto" ADD CONSTRAINT "WishPhoto_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "WishlistItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
