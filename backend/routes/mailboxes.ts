import {Router, Request, Response} from "express";
import {requireAuth} from "../middleware/requireAuth";
import {requireRole} from "../middleware/requireRole";
import {Role} from "../models/user.model";
import {isValidEmail} from "../utils/validation";
import {
  getAllMessages,
  getFolders,
  getMailboxes, getMessage,
  getMessages,
  loginMailbox,
  logoutMailbox
} from "../services/mailboxUserService";
import {UserMailbox} from "../models/mailbox.model";
import {Message} from "../models/message.model";

export const MailboxesRouter = Router();

MailboxesRouter.use(requireAuth, requireRole(Role.USER))


MailboxesRouter.post("/login", async (req: Request, res: Response) => {

  let {email, password} = req.body;

  if(!email || !password) {
    return res.status(500).json({message: "Email or password cannot be empty"})
  }

  if(email.trim() === "" || password.trim() === "") {
    return res.status(500).json({message: "Email or password cannot be empty"})
  }

  email = email.toLowerCase()

  if(!isValidEmail(email)) {
    return res.status(500).json({message: "Invalid email"})
  }

  if(await loginMailbox(email, password, res.locals.user.id)) {
    return res.status(200).json({message: "Login success"})
  } else {
    return res.status(500).json({message: "Failed to login"})
  }
})

MailboxesRouter.post("/logout", async (req: Request, res: Response) => {
  let {email} = req.body;

  if(!email) {
    return res.status(500).json({message: "Email cannot be empty"})
  }

  if(email.trim() === "") {
    return res.status(500).json({message: "Email cannot be empty"})
  }

  email = email.toLowerCase()

  if(!isValidEmail(email)) {
    return res.status(500).json({message: "Invalid email"})
  }

  if(await logoutMailbox(email, res.locals.user.id)) {
    return res.status(200).json({message: "Logout success"})
  } else {
    return res.status(500).json({message: "Failed to logout"})
  }
})

MailboxesRouter.get("/:mailboxid/:folder", async (req: Request, res: Response) => {
  const {mailboxid, folder} = req.params;

  if(!mailboxid || !folder) {
    return res.status(500).json({message: "Mailbox id or folder cannot be empty"});
  }

  if(typeof mailboxid !== "string" || typeof folder !== "string") {
    return res.status(500).json({message: "Invalid mailbox id or folder"});
  }

  if(mailboxid.trim() === "" || folder.trim() === "") {
    return res.status(500).json({message: "Mailbox id or folder cannot be empty"});
  }

  const messages = await getMessages(mailboxid, res.locals.user.id, folder)

  if(messages !== null) {
    return res.status(200).json(messages)

  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

MailboxesRouter.get("/:mailboxid/:folder/:message", async (req: Request, res: Response) => {
  const {mailboxid, folder, message} = req.params;

  if(!mailboxid || !folder || !message) {
    return res.status(500).json({message: "Mailbox id, folder or message cannot be empty"});
  }

  if(typeof mailboxid !== "string" || typeof folder !== "string" || typeof message !== "string") {
    return res.status(500).json({message: "Invalid mailbox id or folder"});
  }

  if(isNaN(parseInt(message))) {
    return res.status(500).json({message: "Invalid message"})
  }

  const messageID = parseInt(message)

  if(mailboxid.trim() === "" || folder.trim() === "") {
    return res.status(500).json({message: "Mailbox id or folder cannot be empty"});
  }

  const messageDetail = await getMessage(res.locals.user.id, mailboxid, folder, messageID)

  if(messageDetail !== null) {
    return res.status(200).json(messageDetail)

  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

MailboxesRouter.get("/:mailboxid", async (req: Request, res: Response) => {
  const {mailboxid} = req.params;


  if(!mailboxid) {
    return res.status(500).json({message: "Mailbox id cannot be empty"});
  }

  if(typeof mailboxid !== "string") {
    return res.status(500).json({message: "Invalid mailbox id"});
  }

  if(mailboxid.trim() === "") {
    return res.status(500).json({message: "Mailbox id cannot be empty"});
  }

  if(mailboxid === "all") {
    const messages = await getAllMessages(res.locals.user.id)
    if(!messages) {
      return res.status(500).json({message: "Internal server error"})
    } else {
      return res.status(200).json(messages)
    }
  }

  const folders = await getFolders(res.locals.user.id, mailboxid)

  if(!folders) {
    return res.status(500).json({message: "Internal server error"})
  } else {
    return res.status(200).json(folders)
  }
})

MailboxesRouter.get("/", async (req: Request, res: Response) => {
  const mailboxes = await getMailboxes(res.locals.user.id)

  if(!mailboxes) {
    return res.status(500).json({message: "Internal server error"})
  } else {
    const userMailboxes: UserMailbox[] = []
    mailboxes.map(mailbox => userMailboxes.push({
      email: mailbox.email,
      id: mailbox.id
    }))
    return res.status(200).json(userMailboxes)
  }
})