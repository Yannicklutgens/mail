import {Router, Request, Response} from "express";
import {
  createDomain,
  createMailbox, deleteMailbox,
  getDomains,
  getMailboxes,
  loginMailbox,
  updateMailbox
} from "../../services/mailboxService";
import {getConnection} from "../../db/database";
import {mailserver} from "../../mailserver/api";
import {isValidDomain, isValidEmail, isValidUsername} from "../../utils/validation";

export const MailboxesHandler = Router()

// GET: / -> return all mail accounts
// POST: / -> create mail account
// DELETE: ?email -> delete one account
// PUT: ?email -> update account password (only updatable thing)
// POST: /login -> test login credentials
// POST: /domains -> returns dkim record for new domain

MailboxesHandler.get("/", async (req: Request, res: Response) => {
  const mailboxes = await getMailboxes()
  if(mailboxes === null) return res.status(500).json({message: "Internal server error"})
  return res.status(200).json({mailboxes})
})

MailboxesHandler.post("/", async (req: Request, res: Response) => {

  let {username, password, domain} = req.body;

  if(!username || !password || !domain) {
    return res.status(500).json({message: "Username, password or domain cannot be empty"})
  }

  if(username.trim() === "" || password.trim() === "" || domain.trim() === "") {
    return res.status(500).json({message: "Username, password or domain cannot be empty"})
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

  if(await createMailbox(username, password, domain)) {
    return res.status(200).json({message: "Mailbox has been created"})
  } else {
    return res.status(500).json({message: "Internal server error"})

  }
})

MailboxesHandler.post("/domains", async (req: Request, res: Response) => {

  let {domain} = req.body;

  if(!domain) {
    return res.status(500).json({message: "Username, password or domain cannot be empty"})
  }

  if(domain.trim() === "") {
    return res.status(500).json({message: "Username, password or domain cannot be empty"})
  }

  domain = domain.toLowerCase()

  if(!isValidDomain(domain)) {
    return res.status(500).json({message: "Invalid domain"})
  }

  const dkim = await createDomain(domain)

  if(dkim !== null) {
    return res.status(200).json({dkim})
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

MailboxesHandler.post("/login", async (req: Request, res: Response) => {

  let {email, password} = req.body;

  if(!email || !password) {
    return res.status(500).json({message: "Username, password cannot be empty"})
  }

  if(email.trim() === "" || password.trim() === "") {
    return res.status(500).json({message: "Username, password cannot be empty"})
  }

  email = email.toLowerCase()

  if(!isValidEmail(email)) {
    return res.status(500).json({message: "Invalid email"})
  }

  if(await loginMailbox(email, password)) {
    return res.status(200).json({message: "Login success"})
  } else {
    return res.status(500).json({message: "Failed to login"})
  }
})

MailboxesHandler.get("/domains", async (req: Request, res: Response) => {
  const domains = await getDomains()

  if(domains !== null) {
    return res.status(200).json({domains})
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

MailboxesHandler.put("/", async (req: Request, res: Response) => {
  const {email} = req.query;
  const {password} = req.body;

  if(!email || !password) {
    return res.status(500).json({message: "Email or password cannot be empty"})
  }

  if(typeof email !== "string") {
    return res.status(500).json({message: "Invalid email"})
  }

  const lowerEmail = email.toLowerCase()

  if(!isValidEmail(lowerEmail)) {
    return res.status(500).json({message: "Invalid email"})
  }

  if(await updateMailbox(lowerEmail, password)) {
    return res.status(200).json({message: "Mailbox has been updated"});
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

MailboxesHandler.delete("/", async (req: Request, res: Response) => {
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

  if(await deleteMailbox(lowerEmail)) {
    return res.status(200).json({message: "Mailbox has been deleted"});
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})