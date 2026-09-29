import {Router, Request, Response} from "express";
import {createDomain, createMailbox, getDomains, getMailboxes} from "../../services/mailboxService";
import {getConnection} from "../../db/database";
import {mailserver} from "../../mailserver/api";

export const MailboxesHandler = Router()

// GET: /users -> return all mail accounts
// POST: /users -> create mail account
// DELETE: /users?email -> delete one account
// PUT: /users?email -> update account password (only updatable thing)
// POST: /login -> test login credentials
// POST: /domains -> returns dkim record for new domain

MailboxesHandler.get("/", async (req: Request, res: Response) => {
  const mailboxes = await getMailboxes()
  if(mailboxes === null) return res.status(500).json({message: "Internal server error"})
  return res.status(200).json({mailboxes})
})

MailboxesHandler.post("/", async (req: Request, res: Response) => {

  const {username, password, domain} = req.body;

  if(!username || !password || !domain) {
    return res.status(500).json({message: "Username, password or domain cannot be empty"})
  }

  if(username.trim() === "" || password.trim() === "" || domain.trim() === "") {
    return res.status(500).json({message: "Username, password or domain cannot be empty"})
  }

  if(await createMailbox(username, password, domain)) {
    return res.status(200).json({message: "User has been created"})
  } else {
    return res.status(500).json({message: "Internal server error"})

  }
})

MailboxesHandler.post("/domains", async (req: Request, res: Response) => {

  const {domain} = req.body;

  if(!domain) {
    return res.status(500).json({message: "Username, password or domain cannot be empty"})
  }

  if(domain.trim() === "") {
    return res.status(500).json({message: "Username, password or domain cannot be empty"})
  }

  const dkim = await createDomain(domain)

  if(dkim !== null) {
    return res.status(200).json({dkim})
  } else {
    return res.status(500).json({message: "Internal server error"})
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