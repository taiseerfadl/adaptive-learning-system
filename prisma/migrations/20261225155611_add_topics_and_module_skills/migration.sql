-- AlterTable
ALTER TABLE `skills` ADD COLUMN `category` VARCHAR(120) NULL,
    ADD COLUMN `description` TEXT NULL;

-- CreateTable
CREATE TABLE `topics` (
    `topic_id` INTEGER NOT NULL AUTO_INCREMENT,
    `instructor_id` INTEGER NOT NULL,
    `skill_id` INTEGER NULL,
    `name` VARCHAR(150) NOT NULL,
    `description` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `topics_instructor_id_idx`(`instructor_id`),
    INDEX `topics_skill_id_idx`(`skill_id`),
    UNIQUE INDEX `topics_instructor_id_name_key`(`instructor_id`, `name`),
    PRIMARY KEY (`topic_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `module_skills` (
    `module_id` INTEGER NOT NULL,
    `skill_id` INTEGER NOT NULL,

    INDEX `module_skills_skill_id_idx`(`skill_id`),
    PRIMARY KEY (`module_id`, `skill_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `course_topics` (
    `course_id` INTEGER NOT NULL,
    `topic_id` INTEGER NOT NULL,

    INDEX `course_topics_topic_id_idx`(`topic_id`),
    PRIMARY KEY (`course_id`, `topic_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `module_topics` (
    `module_id` INTEGER NOT NULL,
    `topic_id` INTEGER NOT NULL,

    INDEX `module_topics_topic_id_idx`(`topic_id`),
    PRIMARY KEY (`module_id`, `topic_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lesson_topics` (
    `lesson_id` INTEGER NOT NULL,
    `topic_id` INTEGER NOT NULL,

    INDEX `lesson_topics_topic_id_idx`(`topic_id`),
    PRIMARY KEY (`lesson_id`, `topic_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `topics` ADD CONSTRAINT `topics_instructor_id_fkey` FOREIGN KEY (`instructor_id`) REFERENCES `instructors`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `topics` ADD CONSTRAINT `topics_skill_id_fkey` FOREIGN KEY (`skill_id`) REFERENCES `skills`(`skill_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `module_skills` ADD CONSTRAINT `module_skills_module_id_fkey` FOREIGN KEY (`module_id`) REFERENCES `course_modules`(`module_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `module_skills` ADD CONSTRAINT `module_skills_skill_id_fkey` FOREIGN KEY (`skill_id`) REFERENCES `skills`(`skill_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_topics` ADD CONSTRAINT `course_topics_course_id_fkey` FOREIGN KEY (`course_id`) REFERENCES `courses`(`course_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_topics` ADD CONSTRAINT `course_topics_topic_id_fkey` FOREIGN KEY (`topic_id`) REFERENCES `topics`(`topic_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `module_topics` ADD CONSTRAINT `module_topics_module_id_fkey` FOREIGN KEY (`module_id`) REFERENCES `course_modules`(`module_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `module_topics` ADD CONSTRAINT `module_topics_topic_id_fkey` FOREIGN KEY (`topic_id`) REFERENCES `topics`(`topic_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lesson_topics` ADD CONSTRAINT `lesson_topics_lesson_id_fkey` FOREIGN KEY (`lesson_id`) REFERENCES `course_lessons`(`lesson_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lesson_topics` ADD CONSTRAINT `lesson_topics_topic_id_fkey` FOREIGN KEY (`topic_id`) REFERENCES `topics`(`topic_id`) ON DELETE CASCADE ON UPDATE CASCADE;
