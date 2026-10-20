import nodemailer from 'nodemailer'
import { getEmailConfig } from '../config/env.js'

function transporter() {
  const config = getEmailConfig()
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.password },
  })
}

export async function sendOtpEmail(
  to: string,
  purpose: 'email_verification' | 'password_reset',
  code: string,
) {
  const config = getEmailConfig()
  const verification = purpose === 'email_verification'
  await transporter().sendMail({
    from: config.from,
    to,
    subject: verification ? 'Verify your Pennywise email' : 'Reset your Pennywise password',
    text: verification
      ? `Your Pennywise verification code is ${code}. It expires in 10 minutes.`
      : `Your Pennywise password reset code is ${code}. It expires in 10 minutes.`,
  })
}
