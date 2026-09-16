import { Request, Response, NextFunction } from "express";
import { Role } from "../models/user.model";

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!res.locals.user) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    if (!roles.includes(res.locals.user.role)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    next();
  };
}