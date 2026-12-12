import { HttpError } from '../utils/httpError.js'

export const notFound = (req, res) => {
  res.status(404).json({ code: 'NOT_FOUND', message: `La ruta ${req.method} ${req.originalUrl} no existe` })
}

// Convierte cualquier error en una respuesta JSON limpia, sin filtrar detalles internos.
export function errorHandler (err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ code: err.code, message: err.message, ...(err.details && { errors: err.details }) })
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 'INVALID_JSON', message: 'El cuerpo de la petición no es un JSON válido' })
  }
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ code: 'CORS', message: 'Origen no permitido' })
  }
  // Errores de PostgreSQL (el código SQLSTATE viene en err.code)
  switch (err.code) {
    case '23505': return res.status(409).json({ code: 'DUPLICATE', message: 'Ya existe un registro con esos datos' })
    // Con err.constraint es una llave foránea del sistema (mensaje genérico); sin él, es un RAISE nuestro (mensaje seguro)
    case '23503': return res.status(409).json({ code: 'IN_USE', message: err.constraint ? 'No se puede completar: el registro está relacionado con otros datos' : err.message })
    case '22P02': case '22003': case '22007': return res.status(400).json({ code: 'INVALID_VALUE', message: 'Algún valor enviado no es válido' })
    // P0001 = RAISE EXCEPTION dentro de triggers/funciones: son reglas de negocio nuestras, el mensaje es seguro
    case 'P0001': return res.status(400).json({ code: 'BUSINESS_RULE', message: err.message })
  }
  console.error(err)
  res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Error interno del servidor' })
}

// Permite usar async/await en controladores sin try/catch en cada uno (Express 4 no captura promesas rechazadas)
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
