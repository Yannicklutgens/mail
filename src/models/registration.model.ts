import type {UUID} from "./user.model.ts";
import {Role} from "./user.model.ts";

export interface Registration {
  id: UUID;
  email: string;
  role: Role
  token_hash: string;
  created_at: Date;
  expires_at: Date;
  used_at: Date | null;
}