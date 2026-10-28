import {Router, Request, Response} from "express";
import {requireAuth} from "../middleware/requireAuth";
import {requireRole} from "../middleware/requireRole";
import {Role} from "../models/user.model";
import {validateRequest} from "../utils/validation";
import {
  bulkUpdateMessages,
  getAllMessages,
  getFolders,
  getMailboxes,
  getMessages,
  loginMailbox,
  logoutMailbox,
} from "../services/mailboxUserService";
import {UserMailbox} from "../models/mailbox.model";
import {isUUID} from "../utils/uuid";
import {MessagesHandler} from "./messages";

export const MailboxesRouter = Router();

MailboxesRouter.use(requireAuth, requireRole(Role.USER))


MailboxesRouter.post("/login", async (req: Request, res: Response) => {

  const {data, error} = validateRequest({email: "email", password: "password"}, req.body);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  if(await loginMailbox(data.email, data.password, res.locals.user.id)) {
    return res.status(200).json({message: "Login success"})
  } else {
    return res.status(500).json({message: "Failed to login"})
  }
})

MailboxesRouter.post("/logout", async (req: Request, res: Response) => {
  const {data, error} = validateRequest({email: "email"}, req.body);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  if(await logoutMailbox(data.email, res.locals.user.id)) {
    return res.status(200).json({message: "Logout success"})
  } else {
    return res.status(500).json({message: "Failed to logout"})
  }
})

MailboxesRouter.get("/:mailboxid/:folder/messages", async (req: Request, res: Response) => {
  const {data, error} = validateRequest({mailboxid: "uuid", folder: "string"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const messages = await getMessages(data.mailboxid, res.locals.user.id, data.folder)

  if(messages !== null) {
    return res.status(200).json(messages)

  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

MailboxesRouter.use("/:mailboxid/:folder/messages/", MessagesHandler);

MailboxesRouter.get("/:mailboxid", async (req: Request, res: Response) => {
  if(req.params.mailboxid === "all") {
    const messages = await getAllMessages(res.locals.user.id)
    if(!messages) {
      return res.status(500).json({message: "Internal server error"})
    } else {
      return res.status(200).json(messages)
    }
  }

  const {data, error} = validateRequest({mailboxid: "uuid"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const folders = await getFolders(res.locals.user.id, data.mailboxid)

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

interface BatchInput { action: string, folder: string, messages: {mailbox: string, ids: number[]}[] }
const ACTIONS = ["delete", "read", "unread", "trash"]

MailboxesRouter.post("/messages/batch", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<BatchInput>({
    folder: "string",
    action: (v: any) => ACTIONS.includes(v),
    messages: isMessageGroups
  }, req.body);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  if(await bulkUpdateMessages(res.locals.user.id, data.folder, data.messages, data.action)) {
    return res.status(200).json()
  } else {
    return res.status(500).json({message: "Internal server error"})
  }

})

function isMessageGroups(v: any): boolean {
  return Array.isArray(v) && v.length > 0 && v.length <= 100 && v.every(m =>
  typeof m === "object" && m !== null &&
  typeof m.mailbox === "string" && isUUID(m.mailbox) &&
  Array.isArray(m.ids) && m.ids.length > 0 &&
  m.ids.every((n: any) => Number.isInteger(n) && n > 0)
  )
}