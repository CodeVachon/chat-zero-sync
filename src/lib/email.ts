import nodemailer from "nodemailer";

interface SendInviteEmailOptions {
    to: string;
    inviteUrl: string;
    invitedByName: string;
}

function isSmtpConfigured(): boolean {
    return !!(
        process.env.SMTP_HOST &&
        process.env.SMTP_PORT &&
        process.env.SMTP_USER &&
        process.env.SMTP_PASS &&
        process.env.SMTP_FROM
    );
}

export async function sendInviteEmail({
    to,
    inviteUrl,
    invitedByName
}: SendInviteEmailOptions): Promise<void> {
    if (!isSmtpConfigured()) {
        console.log(
            `[email] SMTP not configured — invite URL for ${to}: ${inviteUrl} (invited by ${invitedByName})`
        );
        return;
    }

    const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
        }
    });

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>You've been invited to Chat Zero Sync</title>
</head>
<body style="font-family: sans-serif; background: #f4f4f5; margin: 0; padding: 40px 0;">
  <div style="max-width: 480px; margin: 0 auto; background: #ffffff; border-radius: 8px; padding: 40px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
    <h1 style="font-size: 22px; font-weight: 600; color: #111827; margin: 0 0 8px;">
      You've been invited!
    </h1>
    <p style="color: #6b7280; font-size: 15px; margin: 0 0 24px;">
      <strong style="color: #111827;">${invitedByName}</strong> has invited you to join
      <strong style="color: #111827;">Chat Zero Sync</strong>.
    </p>
    <a href="${inviteUrl}"
       style="display: inline-block; background: #06b6d4; color: #ffffff; text-decoration: none;
              font-size: 15px; font-weight: 600; padding: 12px 24px; border-radius: 6px;">
      Accept Invitation
    </a>
    <p style="color: #9ca3af; font-size: 13px; margin: 24px 0 0;">
      This link expires in 7 days. If you did not expect this invitation, you can safely ignore it.
    </p>
    <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;" />
    <p style="color: #9ca3af; font-size: 12px; margin: 0;">
      Or copy this link into your browser:<br />
      <span style="color: #06b6d4; word-break: break-all;">${inviteUrl}</span>
    </p>
  </div>
</body>
</html>
`.trim();

    await transporter.sendMail({
        from: process.env.SMTP_FROM,
        to,
        subject: `${invitedByName} invited you to Chat Zero Sync`,
        html
    });
}
