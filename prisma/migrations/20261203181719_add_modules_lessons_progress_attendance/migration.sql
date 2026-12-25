-- CreateTable
CREATE TABLE `course_modules` (
    `module_id` INTEGER NOT NULL AUTO_INCREMENT,
    `course_id` INTEGER NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `level` ENUM('beginner', 'intermediate', 'advanced') NOT NULL DEFAULT 'beginner',
    `order` INTEGER NOT NULL DEFAULT 1,
    `quiz_after_every_n_lessons` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `course_modules_course_id_order_idx`(`course_id`, `order`),
    PRIMARY KEY (`module_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `course_lessons` (
    `lesson_id` INTEGER NOT NULL AUTO_INCREMENT,
    `module_id` INTEGER NOT NULL,
    `course_id` INTEGER NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `content_type` ENUM('text', 'video', 'file') NOT NULL DEFAULT 'text',
    `text_content` TEXT NULL,
    `video_provider` ENUM('none', 'youtube', 'cloudflare_stream') NOT NULL DEFAULT 'none',
    `video_url` VARCHAR(500) NULL,
    `cloudflare_video_uid` VARCHAR(128) NULL,
    `attachment_url` VARCHAR(500) NULL,
    `attachment_name` VARCHAR(255) NULL,
    `duration_minutes` INTEGER NULL,
    `is_free_preview` BOOLEAN NOT NULL DEFAULT false,
    `level_type` ENUM('basic', 'advanced') NOT NULL DEFAULT 'basic',
    `order` INTEGER NOT NULL DEFAULT 1,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `course_lessons_module_id_order_idx`(`module_id`, `order`),
    INDEX `course_lessons_course_id_idx`(`course_id`),
    PRIMARY KEY (`lesson_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lesson_progress` (
    `progress_id` INTEGER NOT NULL AUTO_INCREMENT,
    `enrollment_id` INTEGER NOT NULL,
    `lesson_id` INTEGER NOT NULL,
    `student_id` INTEGER NOT NULL,
    `completed` BOOLEAN NOT NULL DEFAULT false,
    `progress_percent` INTEGER NOT NULL DEFAULT 0,
    `watched_seconds` INTEGER NOT NULL DEFAULT 0,
    `last_accessed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `completed_at` DATETIME(3) NULL,

    INDEX `lesson_progress_student_id_idx`(`student_id`),
    INDEX `lesson_progress_lesson_id_idx`(`lesson_id`),
    UNIQUE INDEX `lesson_progress_enrollment_id_lesson_id_key`(`enrollment_id`, `lesson_id`),
    PRIMARY KEY (`progress_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `student_attempts` (
    `attempt_id` INTEGER NOT NULL AUTO_INCREMENT,
    `enrollment_id` INTEGER NOT NULL,
    `course_id` INTEGER NOT NULL,
    `student_id` INTEGER NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `score` DECIMAL(5, 2) NOT NULL,
    `max_score` DECIMAL(5, 2) NOT NULL DEFAULT 100.00,
    `passed` BOOLEAN NOT NULL DEFAULT false,
    `attempted_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `student_attempts_enrollment_id_idx`(`enrollment_id`),
    INDEX `student_attempts_course_id_student_id_idx`(`course_id`, `student_id`),
    PRIMARY KEY (`attempt_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `attendance_records` (
    `attendance_id` INTEGER NOT NULL AUTO_INCREMENT,
    `enrollment_id` INTEGER NOT NULL,
    `course_id` INTEGER NOT NULL,
    `student_id` INTEGER NOT NULL,
    `session_title` VARCHAR(200) NOT NULL,
    `session_date` DATETIME(3) NOT NULL,
    `status` ENUM('present', 'absent', 'late', 'excused') NOT NULL DEFAULT 'present',
    `notes` VARCHAR(255) NULL,
    `recorded_by` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `attendance_records_enrollment_id_idx`(`enrollment_id`),
    INDEX `attendance_records_course_id_session_date_idx`(`course_id`, `session_date`),
    PRIMARY KEY (`attendance_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `course_modules` ADD CONSTRAINT `course_modules_course_id_fkey` FOREIGN KEY (`course_id`) REFERENCES `courses`(`course_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_lessons` ADD CONSTRAINT `course_lessons_module_id_fkey` FOREIGN KEY (`module_id`) REFERENCES `course_modules`(`module_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_lessons` ADD CONSTRAINT `course_lessons_course_id_fkey` FOREIGN KEY (`course_id`) REFERENCES `courses`(`course_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lesson_progress` ADD CONSTRAINT `lesson_progress_enrollment_id_fkey` FOREIGN KEY (`enrollment_id`) REFERENCES `enrollments`(`enrollment_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lesson_progress` ADD CONSTRAINT `lesson_progress_lesson_id_fkey` FOREIGN KEY (`lesson_id`) REFERENCES `course_lessons`(`lesson_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `student_attempts` ADD CONSTRAINT `student_attempts_enrollment_id_fkey` FOREIGN KEY (`enrollment_id`) REFERENCES `enrollments`(`enrollment_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `student_attempts` ADD CONSTRAINT `student_attempts_course_id_fkey` FOREIGN KEY (`course_id`) REFERENCES `courses`(`course_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance_records` ADD CONSTRAINT `attendance_records_enrollment_id_fkey` FOREIGN KEY (`enrollment_id`) REFERENCES `enrollments`(`enrollment_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance_records` ADD CONSTRAINT `attendance_records_course_id_fkey` FOREIGN KEY (`course_id`) REFERENCES `courses`(`course_id`) ON DELETE CASCADE ON UPDATE CASCADE;
