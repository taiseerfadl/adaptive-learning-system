-- Sync database schema with prisma/schema.prisma without dropping data or relations

-- AlterTable: users
ALTER TABLE `users`
  MODIFY COLUMN `name` VARCHAR(100) NULL,
  MODIFY COLUMN `email` VARCHAR(100) NULL,
  MODIFY COLUMN `phone_number` VARCHAR(20) NULL;

-- AlterTable: students
ALTER TABLE `students`
  MODIFY COLUMN `major` VARCHAR(100) NULL,
  MODIFY COLUMN `academic_level` VARCHAR(50) NULL;

-- AlterTable: instructors
ALTER TABLE `instructors`
  MODIFY COLUMN `instructor_type` ENUM('Independent', 'Institutional') NULL DEFAULT 'Independent';

-- AlterTable: institutions
ALTER TABLE `institutions`
  MODIFY COLUMN `commercial_registry_no` VARCHAR(50) NULL,
  ADD COLUMN `subscription_plan` VARCHAR(50) NULL DEFAULT 'monthly';
