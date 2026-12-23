-- Carnet d'anniversaires, et anniversaire montré sur une liste partagée.
ALTER TABLE "User" ADD COLUMN "listBirthday" VARCHAR(5);

CREATE TABLE "Birthday" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "day" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER,
    "listCode" TEXT,
    "readyFor" VARCHAR(10),
    "lastReminder" VARCHAR(20),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Birthday_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Birthday_userId_idx" ON "Birthday"("userId");
CREATE INDEX "Birthday_month_day_idx" ON "Birthday"("month", "day");
ALTER TABLE "Birthday" ADD CONSTRAINT "Birthday_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
