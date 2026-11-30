-- AlterTable
ALTER TABLE "replyAlert" ADD COLUMN     "campaignId" INTEGER;

-- CreateTable
CREATE TABLE "crmCampaign" (
    "campaignId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "createdById" TEXT,
    "replyAlerts" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "crmCampaign_pkey" PRIMARY KEY ("campaignId")
);

-- Backfill
INSERT INTO "crmCampaign" ("campaignId", "name", "createdById", "updatedAt")
SELECT DISTINCT ON (("meta"->>'campaignId')::INTEGER)
    ("meta"->>'campaignId')::INTEGER,
    COALESCE(NULLIF("subject", ''), 'Email'),
    "createdById",
    CURRENT_TIMESTAMP
FROM "activity"
WHERE "meta"->>'provider' = 'unifers'
  AND ("meta"->>'campaignId') ~ '^[0-9]+$'
ORDER BY ("meta"->>'campaignId')::INTEGER, "createdAt"
ON CONFLICT DO NOTHING;
