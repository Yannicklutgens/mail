import {Router, Request, Response} from "express";

export const UsersHandler = Router()

UsersHandler.post("/", (req: Request, res: Response) => {
  res.json({message: res.locals.user})
})