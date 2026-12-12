import { Router } from 'express'
import { AuthController } from '../controllers/auth.js'
import { authenticate } from '../middlewares/auth.js'
import { asyncHandler } from '../middlewares/errorHandler.js'

export const authRouter = Router()

authRouter.post('/login', asyncHandler(AuthController.login))
authRouter.get('/me', authenticate, asyncHandler(AuthController.me))
authRouter.patch('/password', authenticate, asyncHandler(AuthController.cambiarPassword))
