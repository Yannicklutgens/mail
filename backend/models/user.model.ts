import {UUID} from "node:crypto";

export interface UserRecord {
  id: UUID;
  username: string;
  password_hash: string;
  role: Role;
  email: string;
  created_at: Date;
  updated_at: Date;
}

export interface User {
  id: UUID;
  username: string;
  role: Role;
  created_at: Date;
}

export enum Role {
  USER = 'user',
  ADMIN = 'admin'
}
