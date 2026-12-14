// Servidor de correo LOCAL de pruebas (alternativa sencilla a MailHog, sin internet ni instalaciones extra).
// Recibe los correos que envía la API por SMTP y los muestra en una página web.
//   Arranque:  npm run mail      →  SMTP en localhost:1025   |   bandeja en http://localhost:8025
// Solo escucha en 127.0.0.1 (tu propia PC) y guarda los correos en memoria: se pierden al cerrarlo.
import 'dotenv/config'
import http from 'node:http'
import { SMTPServer } from 'smtp-server'
import { simpleParser } from 'mailparser'

const SMTP_PORT = Number(process.env.SMTP_PORT ?? 1025)
const WEB_PORT = Number(process.env.MAIL_WEB_PORT ?? 8025)
const correos = []

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const direcciones = (campo) => esc(campo?.text ?? '')

const smtp = new SMTPServer({
  authOptional: true,
  disabledCommands: ['STARTTLS'],
  size: 15 * 1024 * 1024,
  onAuth (auth, session, cb) { cb(null, { user: auth.username }) },
  onData (stream, session, cb) {
    simpleParser(stream).then((m) => {
      correos.unshift({
        id: correos.length + 1,
        fecha: new Date(),
        de: direcciones(m.from),
        para: direcciones(m.to),
        asunto: esc(m.subject),
        texto: esc(m.text),
        adjuntos: m.attachments.map((a) => ({ nombre: a.filename, tipo: a.contentType, contenido: a.content }))
      })
      cb()
    }).catch(cb)
  }
})
smtp.on('error', (e) => console.error('SMTP:', e.message))
smtp.listen(SMTP_PORT, '127.0.0.1', () => console.log(`Servidor SMTP local escuchando en localhost:${SMTP_PORT}`))

const pagina = (cuerpo) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Bandeja de pruebas</title><style>body{font-family:system-ui,sans-serif;max-width:860px;margin:24px auto;padding:0 16px;color:#111827}
h1{color:#14532d}a{color:#166534}.c{border:1px solid #d1d5db;border-radius:8px;padding:12px 16px;margin:10px 0}.s{color:#6b7280;font-size:.85rem}
pre{white-space:pre-wrap;background:#f0fdf4;padding:10px;border-radius:6px}</style></head><body><h1>Bandeja de correos de prueba</h1>${cuerpo}</body></html>`

http.createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'")
  const adj = req.url.match(/^\/adjunto\/(\d+)\/(\d+)$/)
  if (adj) {
    const a = correos.find((c) => c.id === Number(adj[1]))?.adjuntos[Number(adj[2])]
    if (!a) { res.statusCode = 404; return res.end(pagina('<p>No existe.</p>')) }
    res.setHeader('Content-Type', a.tipo)
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(a.nombre ?? 'adjunto')}"`)
    return res.end(a.contenido)
  }
  const lista = correos.map((c) => `<div class="c"><strong>${c.asunto}</strong><div class="s">${c.fecha.toLocaleString('es-ES')} · De: ${c.de} · Para: ${c.para}</div>
<pre>${c.texto}</pre>${c.adjuntos.map((a, i) => `<a href="/adjunto/${c.id}/${i}">📎 ${esc(a.nombre)}</a>`).join(' ')}</div>`).join('')
  res.end(pagina(lista || '<p class="s">Aún no ha llegado ningún correo. Actualiza la página (F5) después de enviar uno desde la API.</p>'))
}).listen(WEB_PORT, '127.0.0.1', () => console.log(`Bandeja web en http://localhost:${WEB_PORT}`))
