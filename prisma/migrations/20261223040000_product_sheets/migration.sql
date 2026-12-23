ALTER TABLE "WishlistItem" ADD COLUMN "offers" JSONB;

CREATE TABLE "ProductSearch" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "query" VARCHAR(300) NOT NULL,
    "result" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductSearch_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ProductSearch_query_createdAt_idx" ON "ProductSearch"("query", "createdAt");
CREATE INDEX "ProductSearch_userId_createdAt_idx" ON "ProductSearch"("userId", "createdAt");
ALTER TABLE "ProductSearch" ADD CONSTRAINT "ProductSearch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
