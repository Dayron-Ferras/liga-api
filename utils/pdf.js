import PDFDocument from 'pdfkit'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// DejaVu Sans incluye casi todas las letras latinas (ć, ö, ñ, tildes...). Si el paquete faltara, se usa Helvetica.
const RUTA = (f) => fileURLToPath(new URL(`../node_modules/dejavu-fonts-ttf/ttf/${f}`, import.meta.url))
const FUENTE = existsSync(RUTA('DejaVuSans.ttf')) ? { normal: RUTA('DejaVuSans.ttf'), negrita: RUTA('DejaVuSans-Bold.ttf') } : null

const COLOR = { principal: '#14532d', cabecera: '#166534', zebra: '#f0fdf4', borde: '#d1d5db', texto: '#111827', suave: '#6b7280' }

/**
 * Genera un PDF y lo devuelve como Buffer.
 * spec = {
 *   titulo, subtitulo?, textos (función t),
 *   bloques: [
 *     { tipo: 'seccion', titulo },
 *     { tipo: 'pares', filas: [[etiqueta, valor], ...] },
 *     { tipo: 'tabla', columnas: [{ clave, titulo, ancho (peso relativo), alinear? }], filas: [{...}] },
 *     { tipo: 'nota', texto }
 *   ]
 * }
 */
export function generarPdf (spec) {
  const { titulo, subtitulo, t, bloques } = spec
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true, info: { Title: titulo, Author: 'Liga de Fútbol' } })
    const trozos = []
    doc.on('data', (c) => trozos.push(c))
    doc.on('end', () => resolve(Buffer.concat(trozos)))
    doc.on('error', reject)

    const normal = () => (FUENTE ? doc.font(FUENTE.normal) : doc.font('Helvetica'))
    const negrita = () => (FUENTE ? doc.font(FUENTE.negrita) : doc.font('Helvetica-Bold'))
    const ancho = doc.page.width - doc.page.margins.left - doc.page.margins.right
    const limite = () => doc.page.height - doc.page.margins.bottom - 20
    const x0 = doc.page.margins.left

    // Encabezado
    doc.rect(0, 0, doc.page.width, 70).fill(COLOR.principal)
    negrita().fontSize(20).fillColor('#ffffff').text(titulo, x0, 22, { width: ancho })
    doc.y = 90
    if (subtitulo) { normal().fontSize(10).fillColor(COLOR.suave).text(subtitulo, x0, doc.y, { width: ancho }); doc.moveDown(0.8) }

    for (const b of bloques) {
      if (b.tipo === 'seccion') {
        if (doc.y > limite() - 60) doc.addPage()
        doc.moveDown(0.6)
        negrita().fontSize(13).fillColor(COLOR.principal).text(b.titulo, x0, doc.y, { width: ancho })
        doc.moveDown(0.3)
      } else if (b.tipo === 'nota') {
        normal().fontSize(8.5).fillColor(COLOR.suave).text(b.texto, x0, doc.y + 4, { width: ancho })
        doc.moveDown(0.5)
      } else if (b.tipo === 'pares') {
        const colEtiqueta = 230
        for (const [etiqueta, valor] of b.filas) {
          negrita().fontSize(10)
          const hEt = doc.heightOfString(`${etiqueta}:`, { width: colEtiqueta })
          normal().fontSize(10)
          const hVal = doc.heightOfString(String(valor ?? '—'), { width: ancho - colEtiqueta - 5 })
          const alto = Math.max(hEt, hVal)
          if (doc.y + alto > limite()) doc.addPage()
          const y = doc.y
          negrita().fontSize(10).fillColor(COLOR.texto).text(`${etiqueta}:`, x0, y, { width: colEtiqueta })
          normal().fontSize(10).text(String(valor ?? '—'), x0 + colEtiqueta + 5, y, { width: ancho - colEtiqueta - 5 })
          doc.y = y + alto + 4
        }
        doc.moveDown(0.4)
      } else if (b.tipo === 'tabla') {
        dibujarTabla(b)
      }
    }

    function dibujarTabla ({ columnas, filas }) {
      if (filas.length === 0) {
        normal().fontSize(10).fillColor(COLOR.suave).text(t('sinDatos'), x0, doc.y, { width: ancho })
        doc.moveDown(0.5)
        return
      }
      const pesoTotal = columnas.reduce((s, c) => s + (c.ancho ?? 1), 0)
      const anchos = columnas.map((c) => (ancho * (c.ancho ?? 1)) / pesoTotal)
      const pad = 4
      const fila = (valores, { cabecera = false, zebra = false } = {}) => {
        const alturas = valores.map((v, i) => doc.heightOfString(String(v ?? '—'), { width: anchos[i] - pad * 2 }))
        const alto = Math.max(...alturas) + pad * 2
        if (doc.y + alto > limite()) { doc.addPage(); fila(columnas.map((c) => c.titulo), { cabecera: true }) }
        const y = doc.y
        if (cabecera) doc.rect(x0, y, ancho, alto).fill(COLOR.cabecera)
        else if (zebra) doc.rect(x0, y, ancho, alto).fill(COLOR.zebra)
        let x = x0
        valores.forEach((v, i) => {
          (cabecera ? negrita() : normal()).fontSize(cabecera ? 9 : 9.5).fillColor(cabecera ? '#ffffff' : COLOR.texto)
            .text(String(v ?? '—'), x + pad, y + pad, { width: anchos[i] - pad * 2, align: columnas[i].alinear ?? 'left' })
          x += anchos[i]
        })
        doc.moveTo(x0, y + alto).lineTo(x0 + ancho, y + alto).lineWidth(0.5).strokeColor(COLOR.borde).stroke()
        doc.y = y + alto
      }
      // Primero la cabecera; si no cabe ni una fila de datos, salta de página
      if (doc.y > limite() - 50) doc.addPage()
      doc.x = x0
      fila(columnas.map((c) => c.titulo), { cabecera: true })
      filas.forEach((f, i) => fila(columnas.map((c) => f[c.clave]), { zebra: i % 2 === 1 }))
      doc.moveDown(0.5)
      doc.x = x0
    }

    // Pie de página con numeración
    const rango = doc.bufferedPageRange()
    const fechaTexto = new Date().toLocaleString(t('generado') === 'Generated on' ? 'en-GB' : 'es-ES')
    for (let i = 0; i < rango.count; i++) {
      doc.switchToPage(rango.start + i)
      doc.page.margins.bottom = 0 // evita que escribir en el pie cree una página nueva
      normal().fontSize(8).fillColor(COLOR.suave)
        .text(`${t('generado')} ${fechaTexto}`, x0, doc.page.height - 30, { width: ancho / 2, align: 'left', lineBreak: false })
        .text(`${t('pagina')} ${i + 1} ${t('de')} ${rango.count}`, x0 + ancho / 2, doc.page.height - 30, { width: ancho / 2, align: 'right', lineBreak: false })
    }
    doc.end()
  })
}
