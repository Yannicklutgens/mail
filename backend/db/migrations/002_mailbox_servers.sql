-- Mailboxes on other mail servers. NULL means "use the server from .env".
ALTER TABLE `mailbox`
    ADD COLUMN `username` varchar(255) NULL DEFAULT NULL AFTER `email`,
    ADD COLUMN `imap_host` varchar(255) NULL DEFAULT NULL AFTER `password_cipher`,
    ADD COLUMN `imap_port` smallint unsigned NULL DEFAULT NULL AFTER `imap_host`,
    ADD COLUMN `imap_secure` tinyint(1) NULL DEFAULT NULL AFTER `imap_port`,
    ADD COLUMN `smtp_host` varchar(255) NULL DEFAULT NULL AFTER `imap_secure`,
    ADD COLUMN `smtp_port` smallint unsigned NULL DEFAULT NULL AFTER `smtp_host`,
    ADD COLUMN `smtp_secure` tinyint(1) NULL DEFAULT NULL AFTER `smtp_port`;
