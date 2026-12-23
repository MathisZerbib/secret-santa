-- L'occasion d'un groupe donne son ambiance. Les groupes existants fêtent Noël.
CREATE TYPE "Occasion" AS ENUM ('NOEL', 'ANNIVERSAIRE', 'DEPART', 'COLLEGUES', 'FETE');
ALTER TABLE "Event" ADD COLUMN "occasion" "Occasion" NOT NULL DEFAULT 'NOEL';
