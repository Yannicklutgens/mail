import {Router, Request, Response} from "express";
import {
  createDomain,
  createMailbox, deleteDomain, deleteMailbox,
  getDomainDkim,
  getDomains,
  getMailboxes,
  updateMailbox
} from "../../services/mailboxAdminService";
import {isValidEmail, validateRequest} from "../../utils/validation";

export const AdminMailboxesHandler = Router()

// GET: / -> return all mail accounts
// POST: / -> create mail account
// DELETE: ?email -> delete one account
// PUT: ?email -> update account password (only updatable thing)
// POST: /login -> test login credentials
// POST: /domains -> returns dkim record for new domain
// GET: /domains -> list onboarded domains
// GET: /domains/dkim?domain -> dkim record for a domain
// DELETE: /domains?domain -> delete domain (blocked while it has mailboxes)

AdminMailboxesHandler.get("/", async (req: Request, res: Response) => {
  const mailboxes = await getMailboxes()
  if(mailboxes === null) return res.status(500).json({message: "Internal server error"})
  return res.status(200).json({mailboxes})
})

interface CreateMailboxInput { username: string; password: string; domain: string }
AdminMailboxesHandler.post("/", async (req: Request, res: Response) => {

  const {data, error} = validateRequest<CreateMailboxInput>({username: "username", password: "password", domain: "domain"}, req.body);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});
  const {username, password, domain} = data;

  if(!isValidEmail(username + "@" + domain)) {
    return res.status(400).json({message: "Invalid email"})
  }

  if(await createMailbox(username, password, domain)) {
    return res.status(200).json({message: "Mailbox has been created"})
  } else {
    return res.status(500).json({message: "Internal server error"})

  }
})

AdminMailboxesHandler.post("/domains", async (req: Request, res: Response) => {

  const {data, error} = validateRequest({domain: "domain"}, req.body);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const dkim = await createDomain(data.domain)

  if(dkim !== null) {
    return res.status(200).json({dkim})
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

AdminMailboxesHandler.get("/domains", async (req: Request, res: Response) => {
  const domains = await getDomains()

  if(domains !== null) {
    return res.status(200).json({domains})
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

AdminMailboxesHandler.get("/domains/dkim", async (req: Request, res: Response) => {
  const {data, error} = validateRequest({domain: "domain"}, req.query);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const dkim = await getDomainDkim(data.domain)
  if(dkim !== null) {
    return res.status(200).json({dkim})
  } else {
    return res.status(404).json({message: "DKIM record not found"})
  }
})

AdminMailboxesHandler.delete("/domains", async (req: Request, res: Response) => {
  const {data, error} = validateRequest({domain: "domain"}, req.query);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const result = await deleteDomain(data.domain)
  if(result.ok) {
    return res.status(200).json({message: "Domain has been deleted"})
  } else if(result.reason === "has-mailboxes") {
    return res.status(409).json({message: `Domain still has ${result.count} mailbox${result.count === 1 ? "" : "es"}`})
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

AdminMailboxesHandler.put("/", async (req: Request, res: Response) => {
  const {data, error} = validateRequest({email: "email", password: "password"}, {...req.query, ...req.body});
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  if(await updateMailbox(data.email, data.password)) {
    return res.status(200).json({message: "Mailbox has been updated"});
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

AdminMailboxesHandler.delete("/", async (req: Request, res: Response) => {
  const {data, error} = validateRequest({email: "email"}, req.query);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  if(await deleteMailbox(data.email)) {
    return res.status(200).json({message: "Mailbox has been deleted"});
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})