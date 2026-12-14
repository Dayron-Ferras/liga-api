import nodemailer from 'nodemailer'
import { env } from '../config/env.js'
import { HttpError } from './httpError.js'

let transporte
const obtener = () => {
  transporte ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    ...(env.SMTP_USER && { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } }),
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000
  })
  return transporte
}

// Envía un correo con un adjunto. Si el servidor SMTP no responde, devuelve un 502 claro (sin detalles internos).
export async function enviarCorreo ({ para, asunto, texto, adjunto }) {
  try {
    const info = await obtener().sendMail({
      from: env.SMTP_FROM,
      to: para,
      subject: asunto,
      text: texto,
      attachments: adjunto ? [{ filename: adjunto.nombre, content: adjunto.contenido, contentType: 'application/pdf' }] : []
    })
    return { id: info.messageId }
  } catch (e) {
    console.error('Error al enviar correo:', e.code ?? e.message)
    throw new HttpError(502, 'MAIL_UNAVAILABLE', 'No se pudo enviar el correo: el servidor de correo no está disponible')
  }
}
