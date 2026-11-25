-- username is the display name now (the login is always the email address), signature is added in compose
ALTER TABLE `mailbox`
    ADD COLUMN `signature` text NULL DEFAULT NULL AFTER `username`;
