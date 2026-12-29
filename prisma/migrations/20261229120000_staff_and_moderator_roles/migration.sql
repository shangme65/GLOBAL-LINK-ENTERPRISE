-- Replace OPERATIONS and SUPPORT with STAFF, and add MODERATOR.
-- The cast goes through text so it works whichever old values the enum has.
CREATE TYPE "UserRole_new" AS ENUM ('USER', 'STAFF', 'MODERATOR', 'ADMIN');

ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;

ALTER TABLE "User" ALTER COLUMN "role" TYPE "UserRole_new" USING (
  CASE "role"::text
    WHEN 'OPERATIONS' THEN 'STAFF'
    WHEN 'SUPPORT' THEN 'STAFF'
    ELSE "role"::text
  END
)::"UserRole_new";

DROP TYPE "UserRole";
ALTER TYPE "UserRole_new" RENAME TO "UserRole";

ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'USER';
