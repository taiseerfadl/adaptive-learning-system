-- CreateTable
CREATE TABLE `courses` (
    `course_id` INTEGER NOT NULL AUTO_INCREMENT,
    `instructor_id` INTEGER NOT NULL,
    `institution_id` INTEGER NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NOT NULL,
    `category` VARCHAR(100) NOT NULL,
    `thumbnail_url` VARCHAR(255) NULL,
    `status` ENUM('draft', 'published', 'paused') NOT NULL DEFAULT 'draft',
    `pricing_type` ENUM('free', 'paid') NOT NULL DEFAULT 'free',
    `price` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `currency` ENUM('YER', 'SAR', 'USD') NULL,
    `discount_price` DECIMAL(10, 2) NULL,
    `discount_starts_at` DATETIME(3) NULL,
    `discount_ends_at` DATETIME(3) NULL,
    `is_free_offer` BOOLEAN NOT NULL DEFAULT false,
    `free_offer_starts_at` DATETIME(3) NULL,
    `free_offer_ends_at` DATETIME(3) NULL,
    `enrollment_open` BOOLEAN NOT NULL DEFAULT true,
    `max_students` INTEGER NULL,
    `enrollment_starts_at` DATETIME(3) NULL,
    `enrollment_ends_at` DATETIME(3) NULL,
    `enrollment_mode` ENUM('auto', 'manual') NOT NULL DEFAULT 'auto',
    `deleted_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `courses_instructor_id_idx`(`instructor_id`),
    INDEX `courses_institution_id_idx`(`institution_id`),
    INDEX `courses_status_idx`(`status`),
    INDEX `courses_deleted_at_idx`(`deleted_at`),
    PRIMARY KEY (`course_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `enrollments` (
    `enrollment_id` INTEGER NOT NULL AUTO_INCREMENT,
    `course_id` INTEGER NOT NULL,
    `student_id` INTEGER NOT NULL,
    `status` ENUM('pending', 'approved', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending',
    `payment_verified` BOOLEAN NOT NULL DEFAULT false,
    `enrolled_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reviewed_at` DATETIME(3) NULL,
    `reviewed_by` INTEGER NULL,

    INDEX `enrollments_course_id_status_idx`(`course_id`, `status`),
    INDEX `enrollments_student_id_idx`(`student_id`),
    INDEX `enrollments_reviewed_by_idx`(`reviewed_by`),
    UNIQUE INDEX `enrollments_course_id_student_id_key`(`course_id`, `student_id`),
    PRIMARY KEY (`enrollment_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `courses` ADD CONSTRAINT `courses_instructor_id_fkey` FOREIGN KEY (`instructor_id`) REFERENCES `instructors`(`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `courses` ADD CONSTRAINT `courses_institution_id_fkey` FOREIGN KEY (`institution_id`) REFERENCES `institutions`(`user_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `enrollments` ADD CONSTRAINT `enrollments_course_id_fkey` FOREIGN KEY (`course_id`) REFERENCES `courses`(`course_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `enrollments` ADD CONSTRAINT `enrollments_student_id_fkey` FOREIGN KEY (`student_id`) REFERENCES `students`(`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `enrollments` ADD CONSTRAINT `enrollments_reviewed_by_fkey` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`user_id`) ON DELETE SET NULL ON UPDATE CASCADE;
