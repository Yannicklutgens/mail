import type {User} from "../user.model.ts";

export interface LoginSuccess {
  user: User,
  access_token: string;
  // Android app only (X-Client: native), the web gets it as an httpOnly cookie
  refresh_token?: string;
}

export interface LoginError {
  message: string;
}