import {Router, Request, Response} from "express";
import {getDashboard} from "../../services/dashboardService";

export const DashboardHandler = Router()

// GET: / -> overview stats for the admin dashboard; sections that fail to load are null
DashboardHandler.get("/", async (req: Request, res: Response) => {
  return res.status(200).json(await getDashboard())
})
