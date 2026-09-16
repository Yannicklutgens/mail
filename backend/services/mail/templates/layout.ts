import { env } from "../../../config/env";

const APP_NAME = "Mail";

export function escapeHtml(value: string): string {
  return value
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");
}

export function button(label: string, href: string): string {
  return `
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 24px 0;">
      <tr>
        <td style="border-radius: 6px; background: #2563eb;">
          <a href="${escapeHtml(href)}"
             style="display: inline-block; padding: 12px 24px; font-size: 15px; font-weight: 600;
                    color: #ffffff; text-decoration: none; border-radius: 6px;">
            ${escapeHtml(label)}
          </a>
        </td>
      </tr>
    </table>`;
}

interface LayoutOptions {
  preheader?: string; // preview text shown next to the subject in the inbox
}

export function layout(content: string, { preheader = "" }: LayoutOptions = {}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>${APP_NAME}</title>
</head>
<body style="margin: 0; padding: 0; background: #f4f4f5;">
  <!-- hidden preheader -->
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">
    ${escapeHtml(preheader)}
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background: #f4f4f5;">
    <tr>
      <td align="center" style="padding: 32px 16px;">

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
               style="max-width: 600px; background: #ffffff; border-radius: 8px;
                      font-family: -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
                      color: #18181b; font-size: 15px; line-height: 1.6;">
          <!-- header -->
          <tr>
            <td style="padding: 24px 32px; border-bottom: 1px solid #e4e4e7;">
              <img style="height:50px; width: 50px;" alt="logo" src="https://media.jannes64.nl/logos/jannes.svg">
              <strong style="font-size: 18px;">${APP_NAME}</strong>
            </td>
          </tr>

          <!-- content -->
          <tr>
            <td style="padding: 32px;">
              ${content}
            </td>
          </tr>

          <!-- footer -->
          <tr>
            <td style="padding: 20px 32px; border-top: 1px solid #e4e4e7; font-size: 12px; color: #71717a;">
              This is an automated message. Replies to this address are not monitored.<br>
              <a href="http://localhost:8080" style="color: #71717a;">https://localhost:8080</a>
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>
</body>
</html>`;
}