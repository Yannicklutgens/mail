import { Router, Request, Response } from "express";
import { login } from "../services/authService";
import {
    generateAccessToken,
    generateRefreshToken,
    invalidateRefreshToken,
    verifyRefreshToken
} from "../services/tokenService";
import { User } from "../models/user.model";
import { env } from "../config/env";
import { RegistrationRouter } from "./registration";
import { validateRequest } from "../utils/validation";

export const AuthRouter = Router();

AuthRouter.use("/registration", RegistrationRouter);

// The Android app runs on another origin (https://localhost), where the WebView won't send the
// httpOnly cookie. It says so with X-Client: native, gets the refresh token in the response body
// and sends it back in the body. The web keeps using the cookie only.
function isNativeClient(req: Request) {
    return req.get("X-Client") === "native";
}

function refreshTokenSource(req: Request) {
    if (req.cookies?.refresh_token) return req.cookies;
    return isNativeClient(req) ? req.body : undefined;
}

AuthRouter.post("/me", async (req: Request, res: Response) => {
    const { data, error } = validateRequest({ refresh_token: "string" }, refreshTokenSource(req));
    if (error !== undefined) return res.status(401).json({ message: "No refresh token" });

    const verified_row = await verifyRefreshToken(data.refresh_token)
    if(verified_row !== null) {
        const user: User = {
            id: verified_row.user.id,
            username: verified_row.user.username,
            role: verified_row.user.role,
            created_at: verified_row.user.created_at
        }
        res.cookie("refresh_token", verified_row.token_new, {
            httpOnly: true,
            secure: env.isProduction,
            sameSite: "lax",
            path: "/",
            maxAge: 30 * 24 * 60 * 60 * 1000,
        })
        return res.status(200).json({
            user,
            access_token: generateAccessToken(user),
            ...(isNativeClient(req) && { refresh_token: verified_row.token_new }),
        })
    } else {
        res.clearCookie("refresh_token", {
            httpOnly: true,
            secure: env.isProduction,
            sameSite: "lax",
            path: "/",
        });
        return res.status(401).json({message: "Refresh token is invalid"})
    }
});

AuthRouter.post("/login", async (req: Request, res: Response) => {
    const { data, error } = validateRequest({ username: "string", password: "password" }, req.body);
    if (error !== undefined) return res.status(400).json({ message: `Invalid ${error}` });

    try {
        const dbUser = await login(data.username, data.password);
        if (dbUser !== null) {
            const refresh_token = generateRefreshToken(dbUser)
            const access_token = generateAccessToken(dbUser);

            const user: User = {
                id: dbUser.id,
                username: dbUser.username,
                role: dbUser.role,
                created_at: dbUser.created_at
            }

            res.cookie("refresh_token", refresh_token, {
                httpOnly: true,
                secure: env.isProduction,
                sameSite: "lax",
                path: "/",
                maxAge: 30 * 24 * 60 * 60 * 1000,
            })

            return res.status(200).json({ user, access_token, ...(isNativeClient(req) && { refresh_token }) });
        } else {
            return res.status(401).json({ message: "Username or password incorrect" });
        }
    } catch (err) {
        console.error(err);
        return res.status(500).json({ message: "Internal server error" });
    }
});

AuthRouter.post("/logout", async (req: Request, res: Response) => {
    const { data, error } = validateRequest({ refresh_token: "string" }, refreshTokenSource(req));
    if (error !== undefined) return res.status(401).json({ message: "No refresh token" });

    if(await invalidateRefreshToken(data.refresh_token)) {
        res.clearCookie("refresh_token", {
            httpOnly: true,
            secure: env.isProduction,
            sameSite: "lax",
            path: "/",
        });
        return res.status(200).json({message: "success"})
    } else {
        res.clearCookie("refresh_token", {
            httpOnly: true,
            secure: env.isProduction,
            sameSite: "lax",
            path: "/",
        });
        return res.status(500).json({message: "Internal server error"})
    }
})