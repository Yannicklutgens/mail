import {UUID} from "node:crypto";
import {Folder} from "./folder.model";

export interface DomainRecord {
  id: UUID;
  domain: string;
}

export interface Mailbox {
  email: string;
  username: string;
  domain: string;
}

export interface UserMailbox {
  id: UUID,
  email: string;
  // imap host for mailboxes on another server, undefined for the server from .env
  server?: string;
  // display name in the From header, the local part of the address when not set
  username?: string;
  // plain text, added below new messages in the compose window
  signature?: string;
  folders: Folder[]
}

export interface ServerEndpoint {
  host: string;
  port: number;
  // true = TLS from the start (993 / 465), false = STARTTLS
  secure: boolean;
}

// Settings for a mailbox that isn't on the server from .env
export interface MailServerConfig {
  username?: string;
  imap: ServerEndpoint;
  smtp: ServerEndpoint;
}

export interface MailboxRecord {
  id: UUID;
  user_id: UUID;
  email: string;
  // display name, not the login (that's always the email address)
  username: string | null;
  signature: string | null;
  password_cipher: string;
  imap_host: string | null;
  imap_port: number | null;
  imap_secure: number | null;
  smtp_host: string | null;
  smtp_port: number | null;
  smtp_secure: number | null;
  createdAt: Date;
  updatedAt: Date;
}