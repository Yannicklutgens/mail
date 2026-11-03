import type {UUID} from "./user.model.ts";

export interface Mailbox {
  email: string;
  username: string;
  domain: string;
}

export interface UserMailbox {
  email: string;
  id: UUID;
  folders: Folder[]
}

export interface Folder {
  path: string,
  name: string,
  specialUse: string | undefined,
  parentPath: string,
  selectable: boolean,
  messages: number,
  unseen: number
}