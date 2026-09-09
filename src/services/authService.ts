export async function login(username: string, password: string) {
  if(username.trim() === "" || password.trim() === "") {
    return false;
  }
  const res = await fetch("http://localhost:3000/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({username, password})
  });

  // const json = await res.json()
  //
  console.log(res);
  // console.log(json);

  if(res.status === 200) {
    return true;
  } else {
    throw new Error("Username or password incorrect")
  }

}