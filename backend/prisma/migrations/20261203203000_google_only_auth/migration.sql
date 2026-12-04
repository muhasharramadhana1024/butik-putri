-- Drop obsolete PasswordResetToken table and passwordHash column for Google-only authentication
DROP TABLE IF EXISTS `PasswordResetToken`;

ALTER TABLE `User`
  DROP COLUMN `passwordHash`,
  MODIFY COLUMN `emailVerified` BOOLEAN NOT NULL DEFAULT true;
