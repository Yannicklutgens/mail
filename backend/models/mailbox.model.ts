import {UUID} from "node:crypto";

export interface DomainRecord {
  id: UUID;
  domain: string;
}

export interface Mailbox {
  email: string;
  username: string;
  domain: string;
}