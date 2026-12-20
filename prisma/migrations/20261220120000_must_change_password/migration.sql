-- An admin-set (temporary) password must be replaced at the next sign-in.
ALTER TABLE "users" ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
