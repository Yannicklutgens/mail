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
  folders: Folder[]
}

export interface MailboxRecord {
  id: UUID;
  user_id: UUID;
  email: string;
  password_cipher: string;
  createdAt: Date;
  updatedAt: Date;
}