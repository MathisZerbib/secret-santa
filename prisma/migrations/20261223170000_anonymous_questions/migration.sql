CREATE TABLE "Question" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "askerId" TEXT,
    "targetId" TEXT NOT NULL,
    "text" VARCHAR(300) NOT NULL,
    "answer" VARCHAR(600),
    "answeredAt" TIMESTAMP(3),
    "seenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Question_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Question_eventId_idx" ON "Question"("eventId");
CREATE INDEX "Question_askerId_idx" ON "Question"("askerId");
CREATE INDEX "Question_targetId_idx" ON "Question"("targetId");

ALTER TABLE "Question" ADD CONSTRAINT "Question_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Question" ADD CONSTRAINT "Question_askerId_fkey" FOREIGN KEY ("askerId") REFERENCES "Participant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Question" ADD CONSTRAINT "Question_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "Participant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
