import {api} from "../api/client.ts";

export async function login(username: string, password: string) {
  if(username.trim() === "" || password.trim() === "") {
    return false;
  }

  const res = await api.post("/auth/login", {username, password})

  const json = await res.json()
  console.log(json)
  console.log(res);

  if(res.status === 200) {
    return true;
  } else {
    throw new Error(json.message);
  }

}