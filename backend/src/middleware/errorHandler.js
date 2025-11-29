const { validationResult } = require('express-validator');

/**
 * Middleware global para manejo de errores
 */
const errorHandler = (error, req, res, next) => {
  console.error('Error capturado por errorHandler:', error);

  // Error de validación de express-validator
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      error: 'Error de validación',
      code: 'VALIDATION_ERROR',
      detalles: Object.values(error.errors).map(err => ({
        campo: err.path,
        mensaje: err.message,
        valor: err.value
      }))
    });
  }

  // Error de MongoDB - Duplicate key
  if (error.code === 11000) {
    const campo = Object.keys(error.keyValue)[0];
    return res.status(409).json({
      error: `El ${campo} ya existe en el sistema`,
      code: 'DUPLICATE_KEY_ERROR',
      campo: campo,
      valor: error.keyValue[campo]
    });
  }

  // Error de MongoDB - Cast error (ID inválido)
  if (error.name === 'CastError') {
    return res.status(400).json({
      error: 'ID inválido',
      code: 'INVALID_ID',
      campo: error.path,
      valor: error.value
    });
  }

  // Error de JWT
  if (error.name === 'JsonWebTokenError') {
    return res.status(401).json({
      error: 'Token inválido',
      code: 'INVALID_TOKEN'
    });
  }

  if (error.name === 'TokenExpiredError') {
    return res.status(401).json({
      error: 'Token expirado',
      code: 'TOKEN_EXPIRED'
    });
  }

  // Error de conexión a base de datos
  if (error.name === 'MongoNetworkError') {
    return res.status(503).json({
      error: 'Error de conexión a la base de datos',
      code: 'DB_CONNECTION_ERROR'
    });
  }

  // Error de archivo muy grande (Multer)
  if (error.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      error: 'Archivo demasiado grande',
      code: 'FILE_TOO_LARGE',
      limite: error.limit
    });
  }

  // Error de tipo de archivo no permitido (Multer)
  if (error.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({
      error: 'Tipo de archivo no permitido',
      code: 'INVALID_FILE_TYPE'
    });
  }

  // Error personalizado de la aplicación
  if (error.isOperational) {
    return res.status(error.statusCode || 500).json({
      error: error.message,
      code: error.code || 'OPERATIONAL_ERROR'
    });
  }

  // Error de sintaxis JSON
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'JSON malformado',
      code: 'INVALID_JSON'
    });
  }

  // Error genérico del servidor
  return res.status(500).json({
    error: process.env.NODE_ENV === 'production' 
      ? 'Error interno del servidor' 
      : error.message,
    code: 'INTERNAL_SERVER_ERROR',
    ...(process.env.NODE_ENV === 'development' && {
      stack: error.stack,
      details: error
    })
  });
};

/**
 * Middleware para validar resultados de express-validator
 */
const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Errores de validación',
      code: 'VALIDATION_ERROR',
      errores: errors.array().map(error => ({
        campo: error.param,
        mensaje: error.msg,
        valor: error.value,
        ubicacion: error.location
      }))
    });
  }
  
  next();
};

/**
 * Clase para errores operacionales personalizados
 */
class AppError extends Error {
  constructor(message, statusCode, code = 'APP_ERROR') {
    super(message);
    
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Wrapper para manejo de errores asíncronos
 */
const catchAsync = (fn) => {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
};

/**
 * Middleware para manejo de rutas no encontradas
 */
const notFound = (req, res, next) => {
  const error = new AppError(
    `No se encontró la ruta ${req.originalUrl}`,
    404,
    'ROUTE_NOT_FOUND'
  );
  next(error);
};

/**
 * Middleware para logging de errores
 */
const logError = (error, req, res, next) => {
  // Log básico del error
  console.error(`[ERROR] ${new Date().toISOString()}`);
  console.error(`Método: ${req.method} | URL: ${req.originalUrl}`);
  console.error(`IP: ${req.ip} | User-Agent: ${req.get('User-Agent')}`);
  console.error(`Usuario: ${req.user?.numeroEmpleado || 'Anónimo'}`);
  console.error(`Error: ${error.message}`);
  console.error(`Stack: ${error.stack}`);
  
  // En producción, puedes enviar el error a un servicio de logging como:
  // - Winston
  // - Sentry
  // - CloudWatch
  // - ELK Stack
  
  next(error);
};

/**
 * Middleware para sanitizar errores en producción
 */
const sanitizeError = (error, req, res, next) => {
  // En producción, no mostrar información sensible
  if (process.env.NODE_ENV === 'production') {
    // Eliminar stack trace y detalles internos
    delete error.stack;
    
    // Para errores del sistema, mostrar mensaje genérico
    if (!error.isOperational) {
      error.message = 'Algo salió mal. Por favor intenta de nuevo.';
    }
  }
  
  next(error);
};

module.exports = {
  errorHandler,
  validateRequest,
  AppError,
  catchAsync,
  notFound,
  logError,
  sanitizeError
};