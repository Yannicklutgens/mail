import {api} from "../api/client.ts";
import type {User} from "../models/user.model.ts";

export async function login(username: string, password: string) {
  if(username.trim() === "" || password.trim() === "") {
    return false;
  }

  const res = await api.post("/auth/login", {username, password})

  const json: {user: User,refresh_token: string, access_token: string, message: any} = await res.json()
  console.log(json)
  console.log(res);

  const test = await api.post("/auth/me", {refresh_token: json.refresh_token})
  console.log(await test.json())

  if(res.status === 200) {
    return true;
  } else {
    throw new Error(json.message);
  }

}