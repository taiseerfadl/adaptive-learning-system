-- AlterTable
ALTER TABLE `course_lessons` ADD COLUMN `topic` VARCHAR(200) NULL;

-- CreateTable
CREATE TABLE `skills` (
    `skill_id` INTEGER NOT NULL AUTO_INCREMENT,
    `instructor_id` INTEGER NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `level` ENUM('beginner', 'intermediate', 'advanced') NOT NULL DEFAULT 'intermediate',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `skills_instructor_id_idx`(`instructor_id`),
    UNIQUE INDEX `skills_instructor_id_name_key`(`instructor_id`, `name`),
    PRIMARY KEY (`skill_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `course_skills` (
    `course_id` INTEGER NOT NULL,
    `skill_id` INTEGER NOT NULL,

    INDEX `course_skills_skill_id_idx`(`skill_id`),
    PRIMARY KEY (`course_id`, `skill_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lesson_skills` (
    `lesson_id` INTEGER NOT NULL,
    `skill_id` INTEGER NOT NULL,

    INDEX `lesson_skills_skill_id_idx`(`skill_id`),
    PRIMARY KEY (`lesson_id`, `skill_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `skills` ADD CONSTRAINT `skills_instructor_id_fkey` FOREIGN KEY (`instructor_id`) REFERENCES `instructors`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_skills` ADD CONSTRAINT `course_skills_course_id_fkey` FOREIGN KEY (`course_id`) REFERENCES `courses`(`course_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_skills` ADD CONSTRAINT `course_skills_skill_id_fkey` FOREIGN KEY (`skill_id`) REFERENCES `skills`(`skill_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lesson_skills` ADD CONSTRAINT `lesson_skills_lesson_id_fkey` FOREIGN KEY (`lesson_id`) REFERENCES `course_lessons`(`lesson_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lesson_skills` ADD CONSTRAINT `lesson_skills_skill_id_fkey` FOREIGN KEY (`skill_id`) REFERENCES `skills`(`skill_id`) ON DELETE CASCADE ON UPDATE CASCADE;
