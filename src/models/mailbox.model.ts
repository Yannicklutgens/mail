import type {UUID} from "./user.model.ts";

export interface Mailbox {
  email: string;
  username: string;
  domain: string;
}

export interface UserMailbox {
  email: string;
  id: UUID;
  // imap host for mailboxes on another server, undefined for our own server
  server?: string;
  // display name in the From header (the local part of the address when not set)
  username?: string;
  // plain text, added below new messages in the compose window
  signature?: string;
  folders: Folder[]
}

export interface ServerEndpoint {
  host: string;
  port: number;
  // true = SSL/TLS (993 / 465), false = STARTTLS
  secure: boolean;
}

export interface MailServerConfig {
  username?: string;
  imap: ServerEndpoint;
  smtp: ServerEndpoint;
}

export type AutoconfigResult =
  | {type: "local"}
  | {type: "external", server: MailServerConfig}

export interface Folder {
  path: string,
  name: string,
  specialUse: string | undefined,
  parentPath: string,
  selectable: boolean,
  messages: number,
  unseen: number
}

// counts are loaded separately from the folder list, they're slow on servers like Gmail
export interface FolderStatus {
  path: string,
  messages: number,
  unseen: number
}
// folder key of the in-app starred view, for mailboxes without a \Flagged folder (Gmail has its own)
export const STARRED = "starred"
