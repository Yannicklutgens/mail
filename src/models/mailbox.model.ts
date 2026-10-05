import type {UUID} from "./user.model.ts";

export interface Mailbox {
  email: string;
  username: string;
  domain: string;
}

export interface UserMailbox {
  email: string;
  id: UUID
}