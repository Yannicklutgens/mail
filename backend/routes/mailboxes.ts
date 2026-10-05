import {Router, Request, Response} from "express";
import {requireAuth} from "../middleware/requireAuth";
import {requireRole} from "../middleware/requireRole";
import {Role} from "../models/user.model";
import {isValidEmail} from "../utils/validation";
import {loginMailbox, logoutMailbox} from "../services/mailboxService";

export const MailboxesRouter = Router();

MailboxesRouter.use(requireAuth, requireRole(Role.USER))


MailboxesRouter.post("/login", async (req: Request, res: Response) => {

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

  if(await loginMailbox(email, password, res.locals.user.id)) {
    return res.status(200).json({message: "Login success"})
  } else {
    return res.status(500).json({message: "Failed to login"})
  }
})

MailboxesRouter.post("/logout", async (req: Request, res: Response) => {
  let {email} = req.body;

  if(!email) {
    return res.status(500).json({message: "Username, password cannot be empty"})
  }

  if(email.trim() === "") {
    return res.status(500).json({message: "Username, password cannot be empty"})
  }

  email = email.toLowerCase()

  if(!isValidEmail(email)) {
    return res.status(500).json({message: "Invalid email"})
  }

  if(await logoutMailbox(email)) {
    return res.status(200).json({message: "Login success"})
  } else {
    return res.status(500).json({message: "Failed to login"})
  }
})

MailboxesRouter.get("/:id/inbox", async (req: Request, res: Response) => {
  let {id} = req.params;

})