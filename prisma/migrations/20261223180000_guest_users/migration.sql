-- Personne qui joue avec son seul lien personnel, sans compte.
ALTER TABLE "User" ADD COLUMN "guest" BOOLEAN NOT NULL DEFAULT false;
