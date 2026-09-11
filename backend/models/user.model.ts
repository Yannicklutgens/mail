import {UUID} from "node:crypto";

export interface User {
  id: UUID;
  username: string;
  password_hash: string;
  role: Role;
  created_at: Date;
  updated_at: Date;
}

export enum Role {
  USER,
  ADMIN
}