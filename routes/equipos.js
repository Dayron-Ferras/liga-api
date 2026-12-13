import { Router } from 'express'
import { EquipoController } from '../controllers/equipos.js'
import { authenticate, authorize } from '../middlewares/auth.js'
import { asyncHandler } from '../middlewares/errorHandler.js'
import { ImagenController } from '../controllers/imagenes.js'
import { subirImagen } from '../middlewares/subirImagen.js'

export const equiposRouter = Router()

// Todo el módulo exige sesión iniciada
equiposRouter.use(authenticate)

// USER y ADMIN pueden consultar
equiposRouter.get('/', asyncHandler(EquipoController.getAll))
equiposRouter.get('/:nombre', asyncHandler(EquipoController.getByNombre))

// Solo ADMIN puede modificar
equiposRouter.post('/', authorize('ADMIN'), asyncHandler(EquipoController.create))
equiposRouter.patch('/:nombre', authorize('ADMIN'), asyncHandler(EquipoController.update))
equiposRouter.delete('/:nombre', authorize('ADMIN'), asyncHandler(EquipoController.delete))

// Imagen (solo ADMIN): PUT sube o reemplaza (multipart/form-data, campo "imagen"), DELETE la quita
equiposRouter.put('/:nombre/imagen', authorize('ADMIN'), subirImagen, asyncHandler(ImagenController.subir('equipos')))
equiposRouter.delete('/:nombre/imagen', authorize('ADMIN'), asyncHandler(ImagenController.quitar('equipos')))
