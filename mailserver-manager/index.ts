import express from "express";
import { Router, Request, Response } from "express";
import {requireAuth} from "./middleware/requireAuth";
import {createUser, deleteDomain, deleteUser, getUsers, readDkim, registerDomain, testAuth, updateUser} from "./services/mailService";
import {restartContainer} from "./docker";
import {getMailserverStatus, getStorage} from "./services/statusService";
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
// GET: /domains/dkim?domain -> returns dkim record for existing domain
// DELETE: /domains?domain -> removes dkim keys for domain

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

// Stricter than isValidDomain: the value ends up in file paths (rm -rf) and a sed regex
const STRICT_DOMAIN_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;

function readDomainQuery(req: Request): string | null {
  const {domain} = req.query;
  if(typeof domain !== "string") return null
  const lower = domain.toLowerCase()
  return isValidDomain(lower) && STRICT_DOMAIN_RE.test(lower) ? lower : null
}

app.get("/domains/dkim", async (req: Request, res: Response) => {
  const domain = readDomainQuery(req)
  if(domain === null) {
    return res.status(400).json({message: "Invalid domain"})
  }

  try {
    return res.status(200).json({dkim: await readDkim(domain)})
  } catch (e) {
    console.error("[GET /domains/dkim]", e)
    return res.status(404).json({message: "DKIM record not found"})
  }
})

app.delete("/domains", async (req: Request, res: Response) => {
  const domain = readDomainQuery(req)
  if(domain === null) {
    return res.status(400).json({message: "Invalid domain"})
  }

  if(await deleteDomain(domain)) {
    return res.status(200).json({message: "Domain has been deleted"})
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

app.get("/status", async (req: Request, res: Response) => {
  try {
    return res.status(200).json(await getMailserverStatus())
  } catch (e) {
    console.error("[GET /status]", e)
    return res.status(500).json({message: "Internal server error"})
  }
})

app.get("/storage", async (req: Request, res: Response) => {
  try {
    return res.status(200).json(await getStorage())
  } catch (e) {
    console.error("[GET /storage]", e)
    return res.status(500).json({message: "Internal server error"})
  }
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