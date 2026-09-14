import { Router, Request, Response } from "express";
import { authService } from "../services/authService";
import {generateAccessToken, generateRefreshToken, verifyRefreshToken} from "../services/tokenService";

export const AuthRouter = Router();

AuthRouter.post("/me", async (req: Request, res: Response) => {
    const { refresh_token, access_token, userid } = req.body;
    if(refresh_token !== null) {
        return res.json(await verifyRefreshToken(refresh_token, userid))
    }
    return res.json({ success: true });
});

AuthRouter.post("/login", async (req: Request, res: Response) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(500).json({
            message: "Username or password cannot be empty",
        });
    }

    try {
        const user = await authService.login(username,password);
        if (user !== null) {
            //TODO: REFRESH/ACCESS TOKEN
            // Refresh token generation
            const refresh_token = generateRefreshToken(user)
            const access_token = generateAccessToken(user);

            return res.status(200).json({ message: "success", refresh_token, access_token });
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