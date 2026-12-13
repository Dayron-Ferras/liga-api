import { Router } from 'express'
import { FutbolistaController } from '../controllers/futbolistas.js'
import { authenticate, authorize } from '../middlewares/auth.js'
import { asyncHandler } from '../middlewares/errorHandler.js'
import { ImagenController } from '../controllers/imagenes.js'
import { subirImagen } from '../middlewares/subirImagen.js'

export const futbolistasRouter = Router()

// Lectura para USER y ADMIN. Filtros: ?tipo= &equipo= &posicion= &q= (q busca por parte del nombre)
futbolistasRouter.use(authenticate)
futbolistasRouter.get('/', asyncHandler(FutbolistaController.getAll))
futbolistasRouter.get('/:id', asyncHandler(FutbolistaController.getById))
futbolistasRouter.get('/:id/estadisticas', asyncHandler(FutbolistaController.getEstadisticas))

// Imagen (solo ADMIN): PUT sube o reemplaza (multipart/form-data, campo "imagen"), DELETE la quita
futbolistasRouter.put('/:id/imagen', authorize('ADMIN'), subirImagen, asyncHandler(ImagenController.subir('futbolistas')))
futbolistasRouter.delete('/:id/imagen', authorize('ADMIN'), asyncHandler(ImagenController.quitar('futbolistas')))
