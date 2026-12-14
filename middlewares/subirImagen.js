import multer from 'multer'
import { HttpError } from '../utils/httpError.js'
import { TAMANO_MAXIMO } from '../utils/imagenes.js'

// El archivo se lee en memoria (máx. 2 MB, un solo archivo, campo "imagen") y el controlador comprueba su contenido real.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: TAMANO_MAXIMO, files: 1, fields: 0, parts: 2 } }).single('imagen')

export function subirImagen (req, res, next) {
  upload(req, res, (err) => {
    if (!err) return next()
    if (err.code === 'LIMIT_FILE_SIZE') return next(new HttpError(413, 'IMAGE_TOO_LARGE', `La imagen no puede pesar más de ${TAMANO_MAXIMO / 1024 / 1024} MB`))
    if (err instanceof multer.MulterError) return next(new HttpError(400, 'INVALID_UPLOAD', 'Envía un solo archivo en el campo "imagen" (multipart/form-data)'))
    next(err)
  })
}
