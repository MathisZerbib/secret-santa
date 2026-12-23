-- Jour J : qui m'a gâté, mon pari, mon merci et la photo du cadeau.
ALTER TABLE "Assignment"
  ADD COLUMN "guessedId" TEXT,
  ADD COLUMN "unveiledAt" TIMESTAMP(3),
  ADD COLUMN "thanks" VARCHAR(400),
  ADD COLUMN "thankedAt" TIMESTAMP(3);

CREATE TABLE "GiftPhoto" (
  "assignmentId" TEXT NOT NULL,
  "type" VARCHAR(20) NOT NULL,
  "data" BYTEA NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GiftPhoto_pkey" PRIMARY KEY ("assignmentId")
);

ALTER TABLE "GiftPhoto" ADD CONSTRAINT "GiftPhoto_assignmentId_fkey"
  FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
