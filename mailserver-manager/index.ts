import express from "express";
import { Router, Request, Response } from "express";
import {requireAuth} from "./middleware/requireAuth";
import {createUser, deleteUser, getUsers, registerDomain, testAuth, updateUser} from "./services/mailService";
import {restartContainer} from "./docker";
import {isValidDomain, isValidEmail, isValidUsername} from "./utils/validation";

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

  let {username, password, domain} = req.body;

  if(!username || !password ||!domain) {
    return res.status(500).json({message: "Username, password or domain cannot be empty."})
  }

  if(username.trim() === "" || password.trim() === "" || domain.trim() === "") {
    return res.status(500).json({message: "Username, password or domain cannot be empty."})
  }

  username = username.toLowerCase()
  domain = domain.toLowerCase()

  if(!isValidUsername(username)) {
    return res.status(500).json({message: "Invalid username"})
  }

  if(!isValidDomain(domain)) {
    return res.status(500).json({message: "Invalid domain"})
  }

  if(!isValidEmail(username + "@" + domain)) {
    return res.status(500).json({message: "Invalid email"})
  }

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

  const lowerEmail = email.toLowerCase()

  if(!isValidEmail(lowerEmail)) {
    return res.status(500).json({message: "Invalid email"})
  }

  if(await deleteUser(lowerEmail)) {
    return res.status(200).json({message: "User has been deleted"});
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

app.put("/users", async (req: Request, res: Response) => {
  const {email} = req.query;
  const {password} = req.body;

  if(!email) {
    return res.status(500).json({message: "Email cannot be empty"})
  }

  if(!password) {
    return res.status(500).json({message: "Password cannot be empty"})
  }

  if(typeof email !== "string") {
    return res.status(500).json({message: "Invalid email"})
  }

  const lowerEmail = email.toLowerCase()

  if(!isValidEmail(lowerEmail)) {
    return res.status(500).json({message: "Invalid email"})
  }

  if(await updateUser(lowerEmail, password)) {
    return res.status(200).json({message: "User has been updated"});
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

app.post("/login", async (req: Request, res: Response) => {
  let {email, password} = req.body;

  if(!email || !password) {
    return res.status(500).json({message: "Username or password cannot be empty."})
  }

  if(email.trim() === "" || password.trim() === "") {
    return res.status(500).json({message: "Username or password cannot be empty."})
  }

  email = email.toLowerCase()

  if(!isValidEmail(email)) {
    return res.status(500).json({message: "Invalid email"})
  }

  if(await testAuth(email, password)) {
    return res.status(200).json({message: "Login success"})
  } else {
    return res.status(500).json({message: "Failed to login"})
  }
})

app.post("/domains", async (req: Request, res: Response) => {
  let {domain} = req.body;
  if(!domain) {
    return res.status(500).json({message: "Domain cannot be empty"})
  }

  if(typeof domain !== "string" || !isValidDomain(domain.toLowerCase())) {
    return res.status(500).json({message: "Invalid domain"})
  }

  domain = domain.toLowerCase()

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