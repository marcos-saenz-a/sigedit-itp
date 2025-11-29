const express = require('express');
const { body, query } = require('express-validator');
const { Usuario, Sesion } = require('../models');
const { 
  requireRoles, 
  requireOwnership, 
  logUserAction 
} = require('../middleware/auth');
const { 
  validateRequest, 
  catchAsync, 
  AppError 
} = require('../middleware/errorHandler');
const { 
  uploadUserSignature, 
  processUploadedFiles 
} = require('../middleware/upload');

const router = express.Router();

// Validaciones para actualización de perfil
const updateProfileValidation = [
  body('nombre')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('El nombre debe tener entre 2 y 50 caracteres')
    .matches(/^[A-Za-zÀ-ÿ\u00f1\u00d1\s]+$/)
    .withMessage('El nombre solo puede contener letras y espacios'),
  
  body('apellidos')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Los apellidos deben tener entre 2 y 100 caracteres')
    .matches(/^[A-Za-zÀ-ÿ\u00f1\u00d1\s]+$/)
    .withMessage('Los apellidos solo pueden contener letras y espacios'),
  
  body('email')
    .optional()
    .isEmail()
    .normalizeEmail()
    .withMessage('Debe ser un email válido'),
  
  body('departamento')
    .optional()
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
  
  body('configuracion.notificacionesEmail')
    .optional()
    .isBoolean()
    .withMessage('notificacionesEmail debe ser verdadero o falso'),
  
  body('configuracion.notificacionesPush')
    .optional()
    .isBoolean()
    .withMessage('notificacionesPush debe ser verdadero o falso'),
  
  body('configuracion.idioma')
    .optional()
    .isIn(['es', 'en'])
    .withMessage('Idioma debe ser "es" o "en"')
];

/**
 * GET /api/users/me
 * Obtener perfil del usuario autenticado
 */
router.get('/me', catchAsync(async (req, res) => {
  const usuario = await Usuario.findById(req.user._id).populate({
    path: 'pushTokens',
    select: 'dispositivo fechaRegistro'
  });

  if (!usuario) {
    throw new AppError('Usuario no encontrado', 404, 'USER_NOT_FOUND');
  }

  // Obtener estadísticas básicas del usuario
  const { Tramite } = require('../models');
  const estadisticas = await Tramite.aggregate([
    { $match: { solicitante: usuario._id } },
    { 
      $group: {
        _id: '$estado',
        total: { $sum: 1 }
      }
    }
  ]);

  const estadisticasFormateadas = estadisticas.reduce((acc, stat) => {
    acc[stat._id] = stat.total;
    return acc;
  }, {});

  res.json({
    usuario: usuario.toJSON(),
    estadisticas: {
      tramitesTotales: estadisticas.reduce((total, stat) => total + stat.total, 0),
      porEstado: estadisticasFormateadas
    }
  });
}));

/**
 * PUT /api/users/me
 * Actualizar perfil del usuario autenticado
 */
router.put('/me', 
  updateProfileValidation, 
  validateRequest, 
  logUserAction('actualizar_perfil'),
  catchAsync(async (req, res) => {
    const camposPermitidos = [
      'nombre', 
      'apellidos', 
      'email', 
      'departamento', 
      'configuracion'
    ];

    const actualizacion = {};
    
    // Solo incluir campos permitidos y presentes en el body
    camposPermitidos.forEach(campo => {
      if (req.body[campo] !== undefined) {
        actualizacion[campo] = req.body[campo];
      }
    });

    // Verificar que el email no esté en uso por otro usuario
    if (actualizacion.email) {
      const usuarioExistente = await Usuario.findOne({
        email: actualizacion.email,
        _id: { $ne: req.user._id }
      });

      if (usuarioExistente) {
        throw new AppError('El email ya está en uso por otro usuario', 409, 'EMAIL_EXISTS');
      }
    }

    const usuarioActualizado = await Usuario.findByIdAndUpdate(
      req.user._id,
      { $set: actualizacion },
      { 
        new: true, 
        runValidators: true 
      }
    );

    res.json({
      mensaje: 'Perfil actualizado exitosamente',
      usuario: usuarioActualizado.toJSON()
    });
  })
);

/**
 * POST /api/users/me/change-password
 * Cambiar contraseña del usuario autenticado
 */
router.post('/me/change-password', [
  body('passwordActual')
    .notEmpty()
    .withMessage('La contraseña actual es requerida'),
  
  body('passwordNueva')
    .isLength({ min: 6 })
    .withMessage('La nueva contraseña debe tener al menos 6 caracteres')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('La nueva contraseña debe contener al menos una mayúscula, una minúscula y un número'),
  
  body('confirmPassword')
    .custom((value, { req }) => {
      if (value !== req.body.passwordNueva) {
        throw new Error('Las contraseñas no coinciden');
      }
      return true;
    })
], 
validateRequest,
logUserAction('cambiar_contraseña'),
catchAsync(async (req, res) => {
  const { passwordActual, passwordNueva } = req.body;

  // Obtener usuario con contraseña
  const usuario = await Usuario.findById(req.user._id).select('+password');

  // Verificar contraseña actual
  const passwordCorrecta = await usuario.compararPassword(passwordActual);
  if (!passwordCorrecta) {
    throw new AppError('Contraseña actual incorrecta', 400, 'INVALID_CURRENT_PASSWORD');
  }

  // Actualizar contraseña
  usuario.password = passwordNueva;
  await usuario.save();

  // Invalidar todas las sesiones activas excepto la actual
  const tokenActual = req.headers['authorization']?.split(' ')[1];
  const decoded = require('jsonwebtoken').verify(tokenActual, process.env.JWT_SECRET);
  
  await Sesion.updateMany(
    { 
      usuario: usuario._id,
      _id: { $ne: decoded.sessionId },
      activa: true
    },
    { activa: false }
  );

  res.json({
    mensaje: 'Contraseña cambiada exitosamente. Se han cerrado las demás sesiones.'
  });
}));

/**
 * POST /api/users/me/upload-signature
 * Subir firma digital del usuario
 */
router.post('/me/upload-signature',
  uploadUserSignature,
  processUploadedFiles,
  logUserAction('subir_firma'),
  catchAsync(async (req, res) => {
    if (!req.uploadedFile) {
      throw new AppError('No se ha proporcionado ninguna imagen de firma', 400, 'NO_SIGNATURE_FILE');
    }

    const crypto = require('crypto');
    
    // Generar hash único para la firma
    const firmaHash = crypto.createHash('sha256')
      .update(req.uploadedFile.url + req.user._id + Date.now())
      .digest('hex');

    // Actualizar usuario con la nueva firma
    await Usuario.findByIdAndUpdate(req.user._id, {
      firmaDigital: req.uploadedFile.url,
      firmaHash: firmaHash
    });

    res.json({
      mensaje: 'Firma digital actualizada exitosamente',
      firma: {
        url: req.uploadedFile.url,
        hash: firmaHash
      }
    });
  })
);

/**
 * GET /api/users
 * Listar usuarios (solo administradores y directivos)
 */
router.get('/', 
  requireRoles(['administrador', 'directivo']),
  [
    query('page').optional().isInt({ min: 1 }).withMessage('La página debe ser un número entero mayor a 0'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('El límite debe estar entre 1 y 100'),
    query('search').optional().trim().isLength({ max: 50 }).withMessage('La búsqueda no puede exceder 50 caracteres'),
    query('departamento').optional().isString().withMessage('El departamento debe ser una cadena'),
    query('rol').optional().isIn(['docente', 'jefe_departamento', 'directivo', 'administrador']).withMessage('Rol inválido'),
    query('activo').optional().isBoolean().withMessage('Activo debe ser verdadero o falso')
  ],
  validateRequest,
  catchAsync(async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    // Construir filtros de búsqueda
    const filtros = {};
    
    if (req.query.search) {
      filtros.$or = [
        { nombre: { $regex: req.query.search, $options: 'i' } },
        { apellidos: { $regex: req.query.search, $options: 'i' } },
        { numeroEmpleado: { $regex: req.query.search, $options: 'i' } },
        { email: { $regex: req.query.search, $options: 'i' } }
      ];
    }

    if (req.query.departamento) {
      filtros.departamento = req.query.departamento;
    }

    if (req.query.rol) {
      filtros.rol = req.query.rol;
    }

    if (req.query.activo !== undefined) {
      filtros.activo = req.query.activo === 'true';
    }

    // Ejecutar consulta con paginación
    const [usuarios, total] = await Promise.all([
      Usuario.find(filtros)
        .select('-firmaDigital -firmaHash')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Usuario.countDocuments(filtros)
    ]);

    res.json({
      usuarios,
      paginacion: {
        paginaActual: page,
        totalPaginas: Math.ceil(total / limit),
        totalUsuarios: total,
        usuariosPorPagina: limit,
        hayMas: page < Math.ceil(total / limit)
      },
      filtros: req.query
    });
  })
);

/**
 * GET /api/users/:id
 * Obtener usuario específico
 */
router.get('/:id',
  requireRoles(['administrador', 'directivo']),
  catchAsync(async (req, res) => {
    const usuario = await Usuario.findById(req.params.id)
      .select('-firmaDigital -firmaHash');

    if (!usuario) {
      throw new AppError('Usuario no encontrado', 404, 'USER_NOT_FOUND');
    }

    // Obtener estadísticas del usuario
    const { Tramite } = require('../models');
    const [estadisticas, sesionesActivas] = await Promise.all([
      Tramite.aggregate([
        { $match: { solicitante: usuario._id } },
        { 
          $group: {
            _id: '$estado',
            total: { $sum: 1 }
          }
        }
      ]),
      Sesion.countDocuments({ usuario: usuario._id, activa: true })
    ]);

    const estadisticasFormateadas = estadisticas.reduce((acc, stat) => {
      acc[stat._id] = stat.total;
      return acc;
    }, {});

    res.json({
      usuario: usuario.toJSON(),
      estadisticas: {
        tramitesTotales: estadisticas.reduce((total, stat) => total + stat.total, 0),
        porEstado: estadisticasFormateadas,
        sesionesActivas
      }
    });
  })
);

/**
 * PUT /api/users/:id
 * Actualizar usuario (solo administradores)
 */
router.put('/:id',
  requireRoles(['administrador']),
  [
    ...updateProfileValidation,
    body('rol')
      .optional()
      .isIn(['docente', 'jefe_departamento', 'directivo', 'administrador'])
      .withMessage('Rol inválido'),
    body('activo')
      .optional()
      .isBoolean()
      .withMessage('Activo debe ser verdadero o falso')
  ],
  validateRequest,
  logUserAction('actualizar_usuario_admin'),
  catchAsync(async (req, res) => {
    const usuario = await Usuario.findById(req.params.id);

    if (!usuario) {
      throw new AppError('Usuario no encontrado', 404, 'USER_NOT_FOUND');
    }

    const camposPermitidos = [
      'nombre', 
      'apellidos', 
      'email', 
      'departamento', 
      'rol', 
      'activo', 
      'configuracion'
    ];

    const actualizacion = {};
    
    camposPermitidos.forEach(campo => {
      if (req.body[campo] !== undefined) {
        actualizacion[campo] = req.body[campo];
      }
    });

    // Verificar email único
    if (actualizacion.email) {
      const usuarioExistente = await Usuario.findOne({
        email: actualizacion.email,
        _id: { $ne: req.params.id }
      });

      if (usuarioExistente) {
        throw new AppError('El email ya está en uso', 409, 'EMAIL_EXISTS');
      }
    }

    const usuarioActualizado = await Usuario.findByIdAndUpdate(
      req.params.id,
      { $set: actualizacion },
      { 
        new: true, 
        runValidators: true 
      }
    ).select('-firmaDigital -firmaHash');

    res.json({
      mensaje: 'Usuario actualizado exitosamente',
      usuario: usuarioActualizado.toJSON()
    });
  })
);

/**
 * DELETE /api/users/:id
 * Desactivar usuario (soft delete)
 */
router.delete('/:id',
  requireRoles(['administrador']),
  logUserAction('desactivar_usuario'),
  catchAsync(async (req, res) => {
    const usuario = await Usuario.findById(req.params.id);

    if (!usuario) {
      throw new AppError('Usuario no encontrado', 404, 'USER_NOT_FOUND');
    }

    // Soft delete - desactivar usuario
    usuario.activo = false;
    await usuario.save();

    // Cerrar todas las sesiones activas del usuario
    await Sesion.updateMany(
      { usuario: usuario._id },
      { activa: false }
    );

    res.json({
      mensaje: 'Usuario desactivado exitosamente'
    });
  })
);

/**
 * GET /api/users/departamento/:departamento
 * Obtener usuarios por departamento
 */
router.get('/departamento/:departamento',
  requireRoles(['jefe_departamento', 'directivo', 'administrador']),
  catchAsync(async (req, res) => {
    const { departamento } = req.params;

    // Si es jefe de departamento, solo puede ver su propio departamento
    if (req.user.rol === 'jefe_departamento' && req.user.departamento !== departamento) {
      throw new AppError('No puedes ver usuarios de otros departamentos', 403, 'DEPARTMENT_ACCESS_DENIED');
    }

    const usuarios = await Usuario.find({ 
      departamento,
      activo: true 
    }).select('nombre apellidos numeroEmpleado rol email');

    res.json({
      departamento,
      usuarios
    });
  })
);

module.exports = router;