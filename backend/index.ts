import express from "express";
import cors from "cors";
import * as database from "./db/database";
import { AuthRouter } from "./routes/auth";
import cookieParser from "cookie-parser";
import {AdminRouter} from "./routes/admin";
import {MailboxesRouter} from "./routes/mailboxes";

const app = express();


app.use(cors({
  origin: "http://localhost:8080",
  credentials: true
}))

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