
export interface User {
  id: UUID;
  username: string;
  role: Role;
  created_at: Date;
}

export const Role = {
  USER: 'user',
  ADMIN: 'admin',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export type UUID = `${string}-${string}-${string}-${string}-${string}`;