import express from "express";
import cors from "cors";
import * as database from "./db/database";
import { AuthRouter } from "./routes/auth";
import cookieParser from "cookie-parser";
import {AdminRouter} from "./routes/admin";
import {MailboxesRouter} from "./routes/mailboxes";
import {env} from "./config/env";

const app = express();


app.use(cors({
  origin: env.corsOrigins,
  credentials: true
}))

// nginx forwards /api/... unchanged (so encoded folder paths like [Gmail]%2FDrafts survive), drop the prefix here
app.use((req, _res, next) => {
  if(req.url === "/api" || req.url.startsWith("/api/") || req.url.startsWith("/api?")) {
    req.url = req.url.slice(4) || "/";
  }
  next();
});

app.use(express.json());
app.use(cookieParser())

app.use("/auth", AuthRouter);
app.use("/admin", AdminRouter)
app.use("/mailboxes", MailboxesRouter)

app.listen(3000, "0.0.0.0", async () => {
  try {
    await database.runSetupIfNeeded().then(() => {
      console.log("Database connection started");
    });
  } catch (e) {
    throw e;
  }
  console.log("listening on localhost:3000");
});