import express from "express";
import { Router, Request, Response } from "express";
import {requireAuth} from "./middleware/requireAuth";
import {createUser, deleteUser, getUsers, registerDomain, testAuth, updateUser} from "./services/mailService";
import {restartContainer} from "./docker";

const app = express();


// app.use(cors({
//   origin: "http://localhost:8080",
//   credentials: true
// }))

app.use(express.json());

app.use(requireAuth)

// GET: /users -> return all mail accounts
// POST: /users -> create mail account
// DELETE: /users?email -> delete one account
// PUT: /users?email -> update account password (only updatable thing)
// POST: /login -> test login credentials
// POST: /domains -> returns dkim record for new domain

app.get("/users", async (req: Request, res: Response) => {
  return res.json({users: await getUsers()})
})

app.post("/users", async (req: Request, res: Response) => {

  const {username, password, domain} = req.body;

  if(!username || !password ||!domain) {
    return res.status(500).json({message: "Username, password or domain cannot be empty."})
  }

  if(username.trim() === "" || password.trim() === "" || domain.trim() === "") {
    return res.status(500).json({message: "Username, password or domain cannot be empty."})
  }
  // VALIDATE USERNAME PASSWORD AND DOMAIN ON REGEX

  try {
    if(await createUser(username + '@' + domain, password)) {
      return res.status(200).json({message: "User has been created"})
    }
    return res.status(500).json({message: "Internal server error"})
  } catch (e) {
    console.error("[POST /users]", e)
    return res.status(500).json({message: "Internal server error"})
  }
  // res.json({users: await getUsers()}) <-- becomes status 200 after account creation
})

app.delete("/users", async (req: Request, res: Response) => {
  const {email} = req.query;

  if(!email) {
    return res.status(500).json({message: "Email cannot be empty"})
  }

  if(typeof email !== "string") {
    return res.status(500).json({message: "Invalid email"})
  }

  if(await deleteUser(email)) {
    return res.status(200).json({message: "User has been deleted"});
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

app.put("/users", async (req: Request, res: Response) => {
  const {email} = req.query;
  const {password} = req.body;

  if(!email || !password) {
    return res.status(500).json({message: "Email or password cannot be empty"})
  }

  if(typeof email !== "string") {
    return res.status(500).json({message: "Invalid email"})
  }

  if(await updateUser(email, password)) {
    return res.status(200).json({message: "User has been updated"});
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

app.post("/login", async (req: Request, res: Response) => {
  const {email, password} = req.body;

  if(!email || !password) {
    return res.status(500).json({message: "Username or password cannot be empty."})
  }

  if(email.trim() === "" || password.trim() === "") {
    return res.status(500).json({message: "Username or password cannot be empty."})
  }

  return res.json(await testAuth(email, password))
})

app.post("/domains", async (req: Request, res: Response) => {
  const {domain} = req.body;
  if(!domain) {
    return res.status(500).json({message: "Domain cannot be empty"})
  }

  res.status(200).json({dkim: await registerDomain(domain)})

})

app.post("/restart", async (req: Request, res: Response) => {
  const {container} = req.body;
  if(!container) {
    return res.status(500).json({message: "Container name cannot be empty"})
  }
  if(await restartContainer(container)) {
    return res.status(200).json({message: "Container has been restarted"});
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})


app.listen(3000, "0.0.0.0", async () => {
  console.log("listening on localhost:3000");
});