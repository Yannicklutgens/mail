import type {User} from "../user.model.ts";

export interface LoginSuccess {
  user: User,
  access_token: string;
}

export interface LoginError {
  message: string;
}