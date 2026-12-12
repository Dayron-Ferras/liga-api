// Error "esperado" con código HTTP. El manejador global lo convierte en respuesta JSON.
// "code" es un identificador estable que el frontend puede usar para traducir (i18n).
export class HttpError extends Error {
  constructor (status, code, message, details) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}
