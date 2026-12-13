import { ImagenModel } from '../models/imagen.js'
import { HttpError } from '../utils/httpError.js'
import { detectarTipo, guardarImagen, borrarImagen } from '../utils/imagenes.js'

const NO_ENCONTRADO = {
  equipos: ['TEAM_NOT_FOUND', 'Equipo no encontrado'],
  futbolistas: ['PLAYER_NOT_FOUND', 'Futbolista no encontrado'],
  estadios: ['STADIUM_NOT_FOUND', 'Estadio no encontrado']
}
const clave = (req) => req.params.nombre ?? req.params.id

async function buscar (entidad, req) {
  const actual = await ImagenModel.actual(entidad, clave(req))
  if (!actual) throw new HttpError(404, ...NO_ENCONTRADO[entidad])
  return actual
}

export const ImagenController = {
  // PUT: sube o reemplaza la imagen (multipart/form-data, campo "imagen")
  subir: (entidad) => async (req, res) => {
    const actual = await buscar(entidad, req)
    if (!req.file) throw new HttpError(400, 'IMAGE_REQUIRED', 'Debes enviar un archivo en el campo "imagen" (multipart/form-data)')
    const tipo = detectarTipo(req.file.buffer)
    if (!tipo) throw new HttpError(400, 'IMAGE_INVALID_TYPE', 'El archivo no es una imagen válida. Formatos permitidos: PNG, JPG y WEBP')

    const archivo = await guardarImagen(req.file.buffer, tipo)
    try {
      await ImagenModel.guardar(entidad, clave(req), archivo)
    } catch (e) {
      await borrarImagen(archivo)
      throw e
    }
    await borrarImagen(actual.imagen) // la imagen anterior ya no se usa
    res.json({ imagen_url: `/imagenes/${archivo}` })
  },

  // DELETE: quita la imagen
  quitar: (entidad) => async (req, res) => {
    const actual = await buscar(entidad, req)
    if (!actual.imagen) throw new HttpError(404, 'IMAGE_NOT_FOUND', 'Este registro no tiene imagen')
    await ImagenModel.guardar(entidad, clave(req), null)
    await borrarImagen(actual.imagen)
    res.status(204).end()
  }
}
