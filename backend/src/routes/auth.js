const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { body } = require('express-validator');
const { Usuario, Sesion } = require('../models');
const { validateRequest, catchAsync, AppError } = require('../middleware/errorHandler');

const router = express.Router();

// Validaciones para registro
const registerValidation = [
  body('numeroEmpleado')
    .trim()
    .isLength({ min: 3, max: 20 })
    .withMessage('El número de empleado debe tener entre 3 y 20 caracteres')
    .matches(/^[A-Za-z0-9]+$/)
    .withMessage('El número de empleado solo puede contener letras y números'),
  
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Debe ser un email válido'),
  
  body('password')
    .isLength({ min: 6 })
    .withMessage('La contraseña debe tener al menos 6 caracteres')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('La contraseña debe contener al menos una mayúscula, una minúscula y un número'),
  
  body('nombre')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('El nombre debe tener entre 2 y 50 caracteres')
    .matches(/^[A-Za-zÀ-ÿ\u00f1\u00d1\s]+$/)
    .withMessage('El nombre solo puede contener letras y espacios'),
  
  body('apellidos')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Los apellidos deben tener entre 2 y 100 caracteres')
    .matches(/^[A-Za-zÀ-ÿ\u00f1\u00d1\s]+$/)
    .withMessage('Los apellidos solo pueden contener letras y espacios'),
  
  body('departamento')
    .isIn([
      'Sistemas Computacionales',
      'Industrial',
      'Electrónica',
      'Mecánica',
      'Química',
      'Ciencias Básicas',
      'Desarrollo Académico',
      'Recursos Humanos',
      'Servicios Escolares',
      'Dirección',
      'Subdirección Académica',
      'Subdirección de Planeación'
    ])
    .withMessage('Departamento inválido'),
  
  body('rol')
    .optional()
    .isIn(['docente', 'jefe_departamento', 'directivo', 'administrador'])
    .withMessage('Rol inválido')
];

// Validaciones para login
const loginValidation = [
  body('numeroEmpleado')
    .trim()
    .notEmpty()
    .withMessage('El número de empleado es requerido'),
  
  body('password')
    .notEmpty()
    .withMessage('La contraseña es requerida')
];

/**
 * POST /api/auth/register
 * Registrar nuevo usuario (solo administradores)
 */
router.post('/register', registerValidation, validateRequest, catchAsync(async (req, res) => {
  const {
    numeroEmpleado,
    email,
    password,
    nombre,
    apellidos,
    departamento,
    rol = 'docente'
  } = req.body;

  // Verificar si el usuario ya existe
  const usuarioExistente = await Usuario.findOne({
    $or: [{ numeroEmpleado }, { email }]
  });

  if (usuarioExistente) {
    if (usuarioExistente.numeroEmpleado === numeroEmpleado) {
      throw new AppError('El número de empleado ya está registrado', 409, 'EMPLOYEE_NUMBER_EXISTS');
    } else {
      throw new AppError('El email ya está registrado', 409, 'EMAIL_EXISTS');
    }
  }

  // Crear nuevo usuario
  const nuevoUsuario = new Usuario({
    numeroEmpleado,
    email,
    password,
    nombre,
    apellidos,
    departamento,
    rol
  });

  await nuevoUsuario.save();

  // Generar respuesta sin la contraseña
  const usuarioRespuesta = nuevoUsuario.toJSON();

  res.status(201).json({
    mensaje: 'Usuario registrado exitosamente',
    usuario: usuarioRespuesta
  });
}));

/**
 * POST /api/auth/login
 * Iniciar sesión
 */
router.post('/login', loginValidation, validateRequest, catchAsync(async (req, res) => {
  const { numeroEmpleado, password, recordarme = false } = req.body;

  // Buscar usuario por número de empleado
  const usuario = await Usuario.findOne({ numeroEmpleado }).select('+password');

  if (!usuario) {
    throw new AppError('Credenciales inválidas', 401, 'INVALID_CREDENTIALS');
  }

  // Verificar si la cuenta está activa
  if (!usuario.activo) {
    throw new AppError('Cuenta desactivada. Contacta al administrador', 403, 'ACCOUNT_DISABLED');
  }

  // Verificar si la cuenta está bloqueada
  if (usuario.estaBloqueada()) {
    const tiempoRestante = Math.ceil((usuario.bloqueadoHasta - Date.now()) / (1000 * 60));
    throw new AppError(
      `Cuenta bloqueada. Intenta de nuevo en ${tiempoRestante} minutos`,
      423,
      'ACCOUNT_LOCKED'
    );
  }

  // Verificar contraseña
  const passwordCorrecta = await usuario.compararPassword(password);

  if (!passwordCorrecta) {
    // Incrementar intentos fallidos
    await usuario.incrementarIntentosFallidos();
    
    const intentosRestantes = 5 - (usuario.intentosFallidos + 1);
    if (intentosRestantes > 0) {
      throw new AppError(
        `Credenciales inválidas. Te quedan ${intentosRestantes} intentos`,
        401,
        'INVALID_CREDENTIALS'
      );
    } else {
      throw new AppError(
        'Cuenta bloqueada por demasiados intentos fallidos',
        423,
        'ACCOUNT_LOCKED'
      );
    }
  }

  // Resetear intentos fallidos en login exitoso
  await usuario.resetearIntentosFallidos();

  // Obtener información del dispositivo/navegador
  const userAgent = req.get('User-Agent') || '';
  const ip = req.ip || req.connection.remoteAddress;

  // Crear sesión
  const duracion = recordarme ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000; // 30 días vs 1 día
  const fechaExpiracion = new Date(Date.now() + duracion);

  const sesion = new Sesion({
    usuario: usuario._id,
    userAgent,
    ip,
    fechaExpiracion,
    configuracion: {
      recordarme,
      duracion
    }
  });

  // Generar JWT
  const payload = {
    userId: usuario._id,
    numeroEmpleado: usuario.numeroEmpleado,
    rol: usuario.rol,
    sessionId: sesion._id
  };

  const token = jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: recordarme ? '30d' : '1d'
  });

  // Guardar hash del token en la sesión
  sesion.tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  await sesion.save();

  // Actualizar último acceso del usuario
  usuario.ultimoAcceso = new Date();
  await usuario.save({ validateBeforeSave: false });

  // Respuesta exitosa
  const usuarioRespuesta = usuario.toJSON();

  res.json({
    mensaje: 'Inicio de sesión exitoso',
    token,
    usuario: usuarioRespuesta,
    sesion: {
      id: sesion._id,
      expiraEn: fechaExpiracion,
      recordarme
    }
  });
}));

/**
 * POST /api/auth/logout
 * Cerrar sesión
 */
router.post('/logout', catchAsync(async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      if (decoded.sessionId) {
        await Sesion.findByIdAndUpdate(decoded.sessionId, { activa: false });
      }
    } catch (error) {
      // Token inválido o expirado, continuar con logout
      console.log('Token inválido durante logout:', error.message);
    }
  }

  res.json({
    mensaje: 'Sesión cerrada exitosamente'
  });
}));

/**
 * POST /api/auth/refresh-token
 * Refrescar token de acceso
 */
router.post('/refresh-token', catchAsync(async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    throw new AppError('Token requerido', 401, 'NO_TOKEN');
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { ignoreExpiration: true });

    // Verificar sesión
    const sesion = await Sesion.findById(decoded.sessionId).populate('usuario');

    if (!sesion || !sesion.activa || sesion.estaExpirada()) {
      throw new AppError('Sesión inválida o expirada', 401, 'INVALID_SESSION');
    }

    // Verificar usuario
    const usuario = sesion.usuario;
    if (!usuario || !usuario.activo) {
      throw new AppError('Usuario inválido', 401, 'INVALID_USER');
    }

    // Generar nuevo token
    const payload = {
      userId: usuario._id,
      numeroEmpleado: usuario.numeroEmpleado,
      rol: usuario.rol,
      sessionId: sesion._id
    };

    const nuevoToken = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: sesion.configuracion.recordarme ? '30d' : '1d'
    });

    // Actualizar hash del token en la sesión
    sesion.tokenHash = crypto.createHash('sha256').update(nuevoToken).digest('hex');
    await sesion.actualizarActividad();

    res.json({
      mensaje: 'Token refrescado exitosamente',
      token: nuevoToken,
      expiraEn: sesion.fechaExpiracion
    });

  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      throw new AppError('Token inválido', 401, 'INVALID_TOKEN');
    }
    throw error;
  }
}));

/**
 * POST /api/auth/forgot-password
 * Solicitar restablecimiento de contraseña
 */
router.post('/forgot-password', [
  body('email').isEmail().withMessage('Email inválido')
], validateRequest, catchAsync(async (req, res) => {
  const { email } = req.body;

  const usuario = await Usuario.findOne({ email });

  if (!usuario) {
    // Por seguridad, siempre responder OK aunque el email no exista
    return res.json({
      mensaje: 'Si el email existe, recibirás instrucciones para restablecer tu contraseña'
    });
  }

  // Generar token de reset
  const resetToken = crypto.randomBytes(32).toString('hex');
  const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');

  usuario.resetPasswordToken = resetTokenHash;
  usuario.resetPasswordExpires = Date.now() + 30 * 60 * 1000; // 30 minutos
  await usuario.save({ validateBeforeSave: false });

  // TODO: Enviar email con el resetToken
  // const resetUrl = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;
  // await enviarEmailReset(usuario.email, resetUrl);

  res.json({
    mensaje: 'Si el email existe, recibirás instrucciones para restablecer tu contraseña'
  });
}));

/**
 * POST /api/auth/reset-password/:token
 * Restablecer contraseña con token
 */
router.post('/reset-password/:token', [
  body('password')
    .isLength({ min: 6 })
    .withMessage('La contraseña debe tener al menos 6 caracteres')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('La contraseña debe contener al menos una mayúscula, una minúscula y un número')
], validateRequest, catchAsync(async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;

  // Hashear token recibido
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  // Buscar usuario con token válido y no expirado
  const usuario = await Usuario.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: Date.now() }
  });

  if (!usuario) {
    throw new AppError('Token inválido o expirado', 400, 'INVALID_RESET_TOKEN');
  }

  // Actualizar contraseña
  usuario.password = password;
  usuario.resetPasswordToken = undefined;
  usuario.resetPasswordExpires = undefined;
  await usuario.save();

  // Invalidar todas las sesiones activas del usuario
  await Sesion.updateMany({ usuario: usuario._id }, { activa: false });

  res.json({
    mensaje: 'Contraseña restablecida exitosamente'
  });
}));

/**
 * GET /api/auth/verify-token
 * Verificar validez del token
 */
router.get('/verify-token', catchAsync(async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    throw new AppError('Token requerido', 401, 'NO_TOKEN');
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const usuario = await Usuario.findById(decoded.userId);
    if (!usuario || !usuario.activo) {
      throw new AppError('Usuario inválido', 401, 'INVALID_USER');
    }

    res.json({
      valido: true,
      usuario: usuario.toJSON(),
      expiraEn: new Date(decoded.exp * 1000)
    });

  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new AppError('Token expirado', 401, 'TOKEN_EXPIRED');
    } else if (error.name === 'JsonWebTokenError') {
      throw new AppError('Token inválido', 401, 'INVALID_TOKEN');
    }
    throw error;
  }
}));

module.exports = router;