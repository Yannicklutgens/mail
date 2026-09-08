export interface User {
  id: number;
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