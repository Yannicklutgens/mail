import {Router, Request, Response} from "express";
import {createRegistration} from "../../services/authService";
import {sendSystemMail} from "../../services/mail/systemMailService";
import {env} from "../../config/env";
import {getUsers} from "../../services/userService";

export const UsersHandler = Router()

UsersHandler.post("/", async (req: Request, res: Response) => {
  const {email, role} = req.body;
  if(!email) {
    return res.status(500).json({message: "Username or email cannot be empty"})
  }

  const registration_token = await createRegistration(email, role)

  if(registration_token !== null) {
    try {
      await sendSystemMail(email, "registrationRequest", {link: env.appUrl + "/register/" + registration_token})
      return res.status(200).json({message: "success"})
    } catch (error) {
      console.log(error)
      return res.status(500).json({message: "Internal server error"})
    }
  } else {
    return res.status(500).json({message: "Internal server error"})
  }
})

UsersHandler.get("/", async (req: Request, res: Response) => {
  const users = await getUsers()
  if(users === null) {
    return res.status(500).json({message: "Internal server error"})
  } else {
    res.status(200).json({users})
  }
})