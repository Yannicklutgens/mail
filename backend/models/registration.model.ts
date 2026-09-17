import {UUID} from "node:crypto";
import {Role} from "./user.model";

export interface Registration {
  id: UUID;
  email: string;
  role: Role
  token_hash: string;
  created_at: Date;
  expires_at: Date;
  used_at: Date | null;
}