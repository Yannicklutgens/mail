import {Router, Request, Response} from "express";
import {createRegistration} from "../../services/authService";
import {sendSystemMail} from "../../services/mail/systemMailService";
import {env} from "../../config/env";

export const UsersHandler = Router()

UsersHandler.post("/", async (req: Request, res: Response) => {
  const {username, email, role} = req.body;
  if(!username || !email) {
    return res.status(500).json({message: "Username or email cannot be empty"})
  }
  const registration = await createRegistration(username, email, role)

  if(registration !== null) {
    try {
      await sendSystemMail(email, "registrationRequest", {link: env.appUrl + "/registration/" + registration.id.padStart(8)})
    } catch (error) {
      console.log(error)
      return res.status(500).json({message: "Internal server error"})
    }
  }
  return res.json({message: res.locals.user})
})