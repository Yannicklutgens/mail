import {Router, Request, Response} from "express";
import {getUserFromUsername} from "../../services/authService";
import {createRegistration} from "../../services/registrationService";
import {sendSystemMail} from "../../services/mail/systemMailService";
import {env} from "../../config/env";
import {deleteUser, getUserFromID, getUsers, updateUser} from "../../services/userService";
import {Role, User} from "../../models/user.model";
import {isUUID} from "../../utils/uuid";
import {isValidEmail} from "../../utils/validation";

export const UsersHandler = Router()

UsersHandler.post("/", async (req: Request, res: Response) => {
  let {email, role} = req.body;
  if(!email) {
    return res.status(500).json({message: "Username or email cannot be empty"})
  }

  if(typeof email !== "string" || !isValidEmail(email.toLowerCase())) {
    return res.status(500).json({message: "Invalid email"})
  }

  email = email.toLowerCase()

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

UsersHandler.get("/:id", async (req: Request, res: Response) => {
  const {id} = req.params;
  if(!id || typeof id !== "string" || !isUUID(id)) {
    return res.status(500).json({message: "Invalid userid"})
  }

  const dbUser = await getUserFromID(id)
  if(dbUser === null) {
    return res.status(404).json({message: "No user with that id"})
  } else {
    const user: User = {
      username: dbUser.username,
      id: dbUser.id,
      role: dbUser.role,
      created_at: dbUser.created_at
    }
    res.status(200).json(user)
  }
})

UsersHandler.patch("/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  if(typeof id !== "string" || !isUUID(id)) {
    return res.status(500).json({message: "Invalid user id"})
  }

  if(id === res.locals.user.id) {
    return res.status(500).json({message: "You cannot change your own user"})
  }

  const { username, role } = req.body;

  if(!username || !role) {
    return res.status(400).json({message: "Username or role cannot be empty"})
  }

  if((typeof username !== "string" || username.trim() === "")) {
    return res.status(500).json({message: "Username cannot be empty"})
  }
  if(!Object.values(Role).includes(role)) {
    return res.status(400).json({message: "Invalid role"})
  }

  const dbUser = await getUserFromID(id)
  if(dbUser === null) {
    return res.status(404).json({message: "User not found"})
  }

  const existingUsername = await getUserFromUsername(username);
  if(existingUsername !== null && dbUser.username !== username) {
    return res.status(500).json({message: "Username is already taken"})
  }

  const updated: User = {
    id: dbUser.id,
    username,
    role,
    created_at: dbUser.created_at
  }

  if(!await updateUser(updated)) {
    return res.status(500).json({message: "Internal server error"})
  }

  return res.status(200).json({user: updated})
})

UsersHandler.delete("/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  if(typeof id !== "string" || !isUUID(id)) {
    return res.status(500).json({message: "Invalid user id"})
  }

  if(id === res.locals.user.id) {
    return res.status(500).json({message: "You cannot delete your own user"})
  }

  const dbUser = await getUserFromID(id)
  if(dbUser === null) {
    return res.status(404).json({message: "User not found"})
  }

  if(!await deleteUser(id)) {
    return res.status(500).json({message: "Internal server error"})
  } else {
    return res.status(200).send()
  }
})