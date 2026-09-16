import {UUID} from "node:crypto";
import {Role} from "./user.model";

export interface Registration {
  username: string;
  email: string;
  role: Role
  id: UUID;
  created_at: Date;
  expires_at: Date;
  used_at: Date | null;
}