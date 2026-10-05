import {templates} from "./templates";
import {env} from "../../config/env";
import { createTransport } from "nodemailer"

export type MailType = keyof typeof templates;
export type MailData<T extends MailType> = Parameters<(typeof templates)[T]>[0];

export async function sendSystemMail<T extends MailType>(to: string, type: T, data: MailData<T>) {
  const { subject, text, html } = templates[type](data as any);

  const transporter = createTransport({
    host: env.mail.smtp.host,
    port: env.mail.smtp.port,
    secure: false,
    auth: {
      user: env.mail.noreply.mail,
      pass: env.mail.noreply.password,
    },
  });

  await transporter.sendMail({
    from: {
      name: env.mail.noreply.username,
      address: env.mail.noreply.mail
    }, to, subject, text, html });
}
