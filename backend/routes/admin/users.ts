import {Router, Request, Response} from "express";
import {getUserFromUsername} from "../../services/authService";
import {createRegistration} from "../../services/registrationService";
import {sendSystemMail} from "../../services/mail/systemMailService";
import {env} from "../../config/env";
import {deleteUser, getUserFromID, getUsers, updateUser} from "../../services/userService";
import {Role, User} from "../../models/user.model";
import {validateRequest} from "../../utils/validation";
import {UUID} from "node:crypto";

export const UsersHandler = Router()

interface InviteUserInput { email: string; role?: Role }
UsersHandler.post("/", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<InviteUserInput>({
    email: "email",
    role: (v: any) => v === undefined || Object.values(Role).includes(v)
  }, req.body);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});
  const {email, role} = data;

  const registration_token = await createRegistration(email, role ?? Role.USER)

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
  const {data, error} = validateRequest<{id: UUID}>({id: "uuid"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});

  const dbUser = await getUserFromID(data.id)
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

interface UpdateUserInput { id: UUID; username: string; role: Role }
UsersHandler.patch("/:id", async (req: Request, res: Response) => {
  const {data, error} = validateRequest<UpdateUserInput>({
    id: "uuid",
    username: "string",
    role: (v: any) => Object.values(Role).includes(v)
  }, {...req.body, ...req.params});
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});
  const {id, username, role} = data;

  if(id === res.locals.user.id) {
    return res.status(500).json({message: "You cannot change your own user"})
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
  const {data, error} = validateRequest<{id: UUID}>({id: "uuid"}, req.params);
  if(error !== undefined) return res.status(400).json({message: `Invalid ${error}`});
  const {id} = data;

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