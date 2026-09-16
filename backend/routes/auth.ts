import { Router, Request, Response } from "express";
import { authService } from "../services/authService";
import {
    generateAccessToken,
    generateRefreshToken,
    invalidateRefreshToken,
    verifyRefreshToken
} from "../services/tokenService";
import { User } from "../models/user.model";

export const AuthRouter = Router();

AuthRouter.post("/me", async (req: Request, res: Response) => {
    const { refresh_token } = req.cookies;
    if(refresh_token !== null) {
        const verified_row = await verifyRefreshToken(refresh_token)
        if(verified_row !== null) {
            const user: User = {
                id: verified_row.user.id,
                username: verified_row.user.username,
                role: verified_row.user.role
            }
            res.cookie("refresh_token", verified_row.token_new, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax",
                path: "/",
                maxAge: 30 * 24 * 60 * 60 * 1000,
            })
            return res.status(200).json({user, access_token: verified_row.token_new})
        } else {
            res.clearCookie("refresh_token", {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax",
                path: "/",
            });
            return res.status(401).json({message: "Refresh token is invalid"})
        }

    }
    return res.status(500).json({ message: "Internal server error" });
});

AuthRouter.post("/login", async (req: Request, res: Response) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(500).json({
            message: "Username or password cannot be empty",
        });
    }

    try {
        const dbUser = await authService.login(username,password);
        if (dbUser !== null) {
            const refresh_token = generateRefreshToken(dbUser)
            const access_token = generateAccessToken(dbUser);

            const user: User = {
                id: dbUser.id,
                username: dbUser.username,
                role: dbUser.role
            }

            res.cookie("refresh_token", refresh_token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax",
                path: "/",
                maxAge: 30 * 24 * 60 * 60 * 1000,
            })

            return res.status(200).json({ user, access_token });
        } else {
            return res.status(401).json({ message: "Username or password incorrect" });
        }
    } catch (err) {
        console.error(err);
        return res.status(500).json({ message: "Internal server error" });
    }
});

AuthRouter.post("/logout", async (req: Request, res: Response) => {
    const { refresh_token } = req.cookies;
    if(refresh_token === null) {
        return res.status(500)
    }
    if(await invalidateRefreshToken(refresh_token)) {
        res.clearCookie("refresh_token", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
        });
        return res.status(200).json({message: "success"})
    } else {
        res.clearCookie("refresh_token", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
        });
        return res.status(500).json({message: "Internal server error"})
    }
})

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