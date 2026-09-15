import type {User} from "../user.model.ts";

export interface LoginSuccess {
  user: User,
  refresh_token: string;
  access_token: string;
}

export interface LoginError {
  message: string;
}