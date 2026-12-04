ALTER TABLE "Branch" ADD COLUMN "isMain" BOOLEAN NOT NULL DEFAULT false;

WITH ranked AS (
  SELECT
    "id",
    "organizationId",
    ROW_NUMBER() OVER (
      PARTITION BY "organizationId"
      ORDER BY
        CASE
          WHEN UPPER(BTRIM("code")) = 'MAIN' THEN 0
          WHEN LOWER(BTRIM("name")) LIKE '%main%' THEN 1
          ELSE 2
        END,
        "createdAt" ASC,
        "id" ASC
    ) AS rn
  FROM "Branch"
  WHERE "deletedAt" IS NULL
    AND (
      UPPER(BTRIM("code")) = 'MAIN'
      OR LOWER(BTRIM("name")) LIKE '%main%'
    )
)
UPDATE "Branch" AS b
SET "isMain" = true
FROM ranked
WHERE b."id" = ranked."id"
  AND ranked.rn = 1;

CREATE UNIQUE INDEX "Department_organizationId_code_key"
ON "Department" ("organizationId", "code")
WHERE "deletedAt" IS NULL;

CREATE UNIQUE INDEX "Branch_organizationId_isMain_key"
ON "Branch" ("organizationId")
WHERE "isMain" = true AND "deletedAt" IS NULL;
