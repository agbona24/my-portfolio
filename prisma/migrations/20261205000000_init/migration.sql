-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `role` ENUM('OWNER', 'EDITOR', 'VIEWER') NOT NULL DEFAULT 'VIEWER',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `lastLoginAt` DATETIME(3) NULL,

    UNIQUE INDEX `User_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Website` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `domain` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `audience` TEXT NOT NULL,
    `targetCountries` JSON NOT NULL,
    `primaryKeywords` JSON NOT NULL,
    `secondaryKeywords` JSON NOT NULL,
    `contentCategories` JSON NOT NULL,
    `brandVoice` TEXT NOT NULL,
    `authorName` VARCHAR(191) NOT NULL,
    `authorBio` TEXT NOT NULL,
    `ctaLabel` VARCHAR(191) NULL,
    `ctaUrl` VARCHAR(191) NULL,
    `autonomyMode` ENUM('MANUAL', 'SEMI_AUTONOMOUS', 'FULL_AUTONOMOUS') NOT NULL DEFAULT 'MANUAL',
    `autoPublishCategories` JSON NOT NULL,
    `articlesPerDay` INTEGER NOT NULL DEFAULT 0,
    `publishTarget` ENUM('NONE', 'GITHUB_NEXTJS', 'WORDPRESS', 'CUSTOM_API') NOT NULL DEFAULT 'NONE',
    `publishConfig` JSON NOT NULL,
    `status` ENUM('DRAFT', 'ACTIVE', 'PAUSED') NOT NULL DEFAULT 'DRAFT',
    `domainVerified` BOOLEAN NOT NULL DEFAULT false,
    `gscProperty` VARCHAR(191) NULL,
    `ga4PropertyId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Website_domain_key`(`domain`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Integration` (
    `id` VARCHAR(191) NOT NULL,
    `provider` VARCHAR(191) NOT NULL,
    `websiteId` VARCHAR(191) NULL,
    `credentials` TEXT NULL,
    `config` JSON NOT NULL,
    `status` ENUM('NOT_CONFIGURED', 'CONNECTED', 'ERROR') NOT NULL DEFAULT 'NOT_CONFIGURED',
    `lastTestedAt` DATETIME(3) NULL,
    `lastSuccessAt` DATETIME(3) NULL,
    `lastSyncAt` DATETIME(3) NULL,
    `lastError` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Integration_provider_websiteId_idx`(`provider`, `websiteId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `KnowledgeEntry` (
    `id` VARCHAR(191) NOT NULL,
    `section` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `body` TEXT NOT NULL,
    `kind` ENUM('FACT', 'OPINION', 'APPROVED_CLAIM', 'RESTRICTED', 'WRITING_STYLE', 'REFERENCE') NOT NULL DEFAULT 'FACT',
    `verified` BOOLEAN NOT NULL DEFAULT false,
    `tags` JSON NOT NULL,
    `sourceFile` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `KnowledgeEntry_section_idx`(`section`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Topic` (
    `id` VARCHAR(191) NOT NULL,
    `websiteId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `primaryKeyword` VARCHAR(191) NOT NULL,
    `secondaryKeywords` JSON NOT NULL,
    `intent` VARCHAR(191) NOT NULL,
    `format` VARCHAR(191) NOT NULL,
    `cluster` VARCHAR(191) NULL,
    `category` VARCHAR(191) NULL,
    `demandEstimate` INTEGER NULL,
    `demandSource` VARCHAR(191) NOT NULL,
    `difficulty` INTEGER NULL,
    `relevanceScore` INTEGER NOT NULL,
    `businessScore` INTEGER NOT NULL,
    `competitionScore` INTEGER NOT NULL,
    `opportunityScore` INTEGER NOT NULL,
    `priority` VARCHAR(191) NOT NULL,
    `rationale` TEXT NOT NULL,
    `sources` JSON NOT NULL,
    `status` ENUM('SUGGESTED', 'APPROVED', 'REJECTED', 'USED') NOT NULL DEFAULT 'SUGGESTED',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Topic_websiteId_status_opportunityScore_idx`(`websiteId`, `status`, `opportunityScore`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Article` (
    `id` VARCHAR(191) NOT NULL,
    `websiteId` VARCHAR(191) NOT NULL,
    `topicId` VARCHAR(191) NULL,
    `title` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `seoTitle` VARCHAR(191) NULL,
    `metaDescription` TEXT NULL,
    `excerpt` TEXT NULL,
    `category` VARCHAR(191) NULL,
    `targetKeyword` VARCHAR(191) NULL,
    `intent` VARCHAR(191) NULL,
    `cluster` VARCHAR(191) NULL,
    `content` LONGTEXT NULL,
    `faqs` JSON NULL,
    `claims` JSON NULL,
    `schemaJson` JSON NULL,
    `internalLinks` JSON NULL,
    `researchNotes` LONGTEXT NULL,
    `seoScore` INTEGER NULL,
    `qualityScore` INTEGER NULL,
    `gateReport` JSON NULL,
    `status` ENUM('RESEARCHING', 'DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'SCHEDULED', 'PUBLISHING', 'PUBLISHED', 'FAILED', 'REJECTED') NOT NULL DEFAULT 'RESEARCHING',
    `wordCount` INTEGER NOT NULL DEFAULT 0,
    `author` VARCHAR(191) NULL,
    `scheduledFor` DATETIME(3) NULL,
    `publishedAt` DATETIME(3) NULL,
    `publishedUrl` VARCHAR(191) NULL,
    `externalId` VARCHAR(191) NULL,
    `idempotencyKey` VARCHAR(191) NOT NULL,
    `slotKey` VARCHAR(191) NULL,
    `lastError` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Article_idempotencyKey_key`(`idempotencyKey`),
    UNIQUE INDEX `Article_slotKey_key`(`slotKey`),
    INDEX `Article_status_idx`(`status`),
    UNIQUE INDEX `Article_websiteId_slug_key`(`websiteId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ArticleRevision` (
    `id` VARCHAR(191) NOT NULL,
    `articleId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `content` LONGTEXT NOT NULL,
    `note` VARCHAR(191) NULL,
    `createdBy` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ResearchSource` (
    `id` VARCHAR(191) NOT NULL,
    `articleId` VARCHAR(191) NOT NULL,
    `url` VARCHAR(1024) NOT NULL,
    `title` VARCHAR(512) NULL,
    `excerpt` TEXT NULL,
    `retrievedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Job` (
    `id` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `payload` JSON NOT NULL,
    `status` ENUM('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'QUEUED',
    `priority` INTEGER NOT NULL DEFAULT 0,
    `runAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `maxAttempts` INTEGER NOT NULL DEFAULT 3,
    `lockedAt` DATETIME(3) NULL,
    `lockedBy` VARCHAR(191) NULL,
    `lastError` TEXT NULL,
    `result` JSON NULL,
    `idempotencyKey` VARCHAR(191) NULL,
    `websiteId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finishedAt` DATETIME(3) NULL,

    UNIQUE INDEX `Job_idempotencyKey_key`(`idempotencyKey`),
    INDEX `Job_status_runAt_priority_idx`(`status`, `runAt`, `priority`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AgentRun` (
    `id` VARCHAR(191) NOT NULL,
    `agent` VARCHAR(191) NOT NULL,
    `jobId` VARCHAR(191) NULL,
    `websiteId` VARCHAR(191) NULL,
    `status` ENUM('RUNNING', 'SUCCEEDED', 'FAILED', 'SKIPPED') NOT NULL DEFAULT 'RUNNING',
    `summary` TEXT NULL,
    `input` JSON NULL,
    `output` JSON NULL,
    `error` TEXT NULL,
    `inputTokens` INTEGER NOT NULL DEFAULT 0,
    `outputTokens` INTEGER NOT NULL DEFAULT 0,
    `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finishedAt` DATETIME(3) NULL,

    INDEX `AgentRun_agent_startedAt_idx`(`agent`, `startedAt`),
    INDEX `AgentRun_startedAt_idx`(`startedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AgentLog` (
    `id` VARCHAR(191) NOT NULL,
    `runId` VARCHAR(191) NULL,
    `agent` VARCHAR(191) NOT NULL,
    `level` VARCHAR(191) NOT NULL DEFAULT 'info',
    `message` TEXT NOT NULL,
    `websiteId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AgentLog_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Setting` (
    `key` VARCHAR(191) NOT NULL,
    `value` JSON NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditIssue` (
    `id` VARCHAR(191) NOT NULL,
    `websiteId` VARCHAR(191) NOT NULL,
    `auditRunId` VARCHAR(191) NOT NULL,
    `url` VARCHAR(1024) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `severity` VARCHAR(191) NOT NULL,
    `detail` TEXT NOT NULL,
    `proposedFix` TEXT NULL,
    `destructive` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('OPEN', 'FIXED', 'IGNORED') NOT NULL DEFAULT 'OPEN',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AuditIssue_websiteId_status_idx`(`websiteId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AnalyticsDaily` (
    `id` VARCHAR(191) NOT NULL,
    `websiteId` VARCHAR(191) NOT NULL,
    `date` DATE NOT NULL,
    `source` VARCHAR(191) NOT NULL,
    `dimension` VARCHAR(191) NOT NULL,
    `key` VARCHAR(1024) NOT NULL,
    `keyHash` CHAR(40) NOT NULL,
    `clicks` INTEGER NULL,
    `impressions` INTEGER NULL,
    `ctr` DOUBLE NULL,
    `position` DOUBLE NULL,
    `sessions` INTEGER NULL,
    `users` INTEGER NULL,
    `conversions` INTEGER NULL,

    INDEX `AnalyticsDaily_websiteId_source_date_idx`(`websiteId`, `source`, `date`),
    UNIQUE INDEX `AnalyticsDaily_websiteId_date_source_dimension_keyHash_key`(`websiteId`, `date`, `source`, `dimension`, `keyHash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `KeywordRank` (
    `id` VARCHAR(191) NOT NULL,
    `websiteId` VARCHAR(191) NOT NULL,
    `keyword` VARCHAR(512) NOT NULL,
    `keywordHash` CHAR(40) NOT NULL,
    `country` VARCHAR(191) NOT NULL DEFAULT 'all',
    `date` DATE NOT NULL,
    `position` DOUBLE NULL,
    `clicks` INTEGER NULL,
    `impressions` INTEGER NULL,
    `url` VARCHAR(1024) NULL,
    `source` VARCHAR(191) NOT NULL,

    INDEX `KeywordRank_websiteId_date_idx`(`websiteId`, `date`),
    UNIQUE INDEX `KeywordRank_websiteId_keywordHash_country_date_source_key`(`websiteId`, `keywordHash`, `country`, `date`, `source`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Lead` (
    `id` VARCHAR(191) NOT NULL,
    `websiteId` VARCHAR(191) NULL,
    `articleId` VARCHAR(191) NULL,
    `name` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `type` VARCHAR(191) NOT NULL DEFAULT 'contact',
    `message` TEXT NULL,
    `landingPage` VARCHAR(1024) NULL,
    `referrer` VARCHAR(1024) NULL,
    `source` VARCHAR(191) NOT NULL,
    `utm` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Lead_websiteId_createdAt_idx`(`websiteId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DistributionItem` (
    `id` VARCHAR(191) NOT NULL,
    `articleId` VARCHAR(191) NOT NULL,
    `platform` VARCHAR(191) NOT NULL,
    `content` TEXT NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'draft',
    `scheduledFor` DATETIME(3) NULL,
    `publishedAt` DATETIME(3) NULL,
    `externalId` VARCHAR(191) NULL,
    `error` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditLog` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,
    `action` VARCHAR(191) NOT NULL,
    `entity` VARCHAR(191) NOT NULL,
    `entityId` VARCHAR(191) NULL,
    `detail` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AuditLog_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Integration` ADD CONSTRAINT `Integration_websiteId_fkey` FOREIGN KEY (`websiteId`) REFERENCES `Website`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Topic` ADD CONSTRAINT `Topic_websiteId_fkey` FOREIGN KEY (`websiteId`) REFERENCES `Website`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Article` ADD CONSTRAINT `Article_websiteId_fkey` FOREIGN KEY (`websiteId`) REFERENCES `Website`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Article` ADD CONSTRAINT `Article_topicId_fkey` FOREIGN KEY (`topicId`) REFERENCES `Topic`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ArticleRevision` ADD CONSTRAINT `ArticleRevision_articleId_fkey` FOREIGN KEY (`articleId`) REFERENCES `Article`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ResearchSource` ADD CONSTRAINT `ResearchSource_articleId_fkey` FOREIGN KEY (`articleId`) REFERENCES `Article`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AgentRun` ADD CONSTRAINT `AgentRun_websiteId_fkey` FOREIGN KEY (`websiteId`) REFERENCES `Website`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AgentLog` ADD CONSTRAINT `AgentLog_runId_fkey` FOREIGN KEY (`runId`) REFERENCES `AgentRun`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AgentLog` ADD CONSTRAINT `AgentLog_websiteId_fkey` FOREIGN KEY (`websiteId`) REFERENCES `Website`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditIssue` ADD CONSTRAINT `AuditIssue_websiteId_fkey` FOREIGN KEY (`websiteId`) REFERENCES `Website`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AnalyticsDaily` ADD CONSTRAINT `AnalyticsDaily_websiteId_fkey` FOREIGN KEY (`websiteId`) REFERENCES `Website`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `KeywordRank` ADD CONSTRAINT `KeywordRank_websiteId_fkey` FOREIGN KEY (`websiteId`) REFERENCES `Website`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Lead` ADD CONSTRAINT `Lead_websiteId_fkey` FOREIGN KEY (`websiteId`) REFERENCES `Website`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Lead` ADD CONSTRAINT `Lead_articleId_fkey` FOREIGN KEY (`articleId`) REFERENCES `Article`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DistributionItem` ADD CONSTRAINT `DistributionItem_articleId_fkey` FOREIGN KEY (`articleId`) REFERENCES `Article`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditLog` ADD CONSTRAINT `AuditLog_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

