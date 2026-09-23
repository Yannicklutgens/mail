import {NextFunction, Response, Request} from "express";
import {env} from "../config/env";

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Missing api key" });
  }

  if(header.slice(7) !== env.apiKey) {
    return res.status(403).json({message: "Invalid api key"})
  }

  next();

}
