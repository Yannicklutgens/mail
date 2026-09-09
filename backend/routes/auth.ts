import { Router, Request, Response } from "express";
import { authService } from "../services/authService";

export const AuthRouter = Router();

AuthRouter.get("/me", (req: Request, res: Response) => {
    res.json({ success: true });
});

AuthRouter.post("/login", async (req: Request, res: Response) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(500).json({
            message: "Username or password cannot be empty",
        });
    }

    try {
        if (await authService.login(username, password)) {
            //TODO: REFRESH/ACCESS TOKEN
            return res.status(200).json({ message: "success" });
        } else {
            return res.status(401).json({ message: "Username or password incorrect" });
        }
    } catch (err) {
        console.error(err);
        return res.status(500).json({ message: "Internal server error" });
    }
});

AuthRouter.post("/register", async (req: Request, res: Response) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(500).json({
            message: "Username or password cannot be empty",
        });
    }

    if(await authService.createUser(username, password)) {
        // TODO: RETURN ACCESS/REFRESH TOKEN
        res.status(200).json({
            "message": "success"
        })
    }
});