
export interface User {
  id: UUID;
  username: string;
  role: Role;
}

export const Role = {
  USER: 'USER',
  ADMIN: 'ADMIN',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

type UUID = `${string}-${string}-${string}-${string}-${string}`;