const jwt = require('jsonwebtoken');
const { Usuario, Sesion } = require('../models');
const crypto = require('crypto');

/**
 * Middleware para autenticar el token JWT
 */
const authenticateToken = async (req, res, next) => {
  try {
    // Extraer token del header Authorization
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({
        error: 'Token de acceso requerido',
        code: 'NO_TOKEN'
      });
    }

    // Verificar el token JWT
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      if (jwtError.name === 'TokenExpiredError') {
        return res.status(401).json({
          error: 'Token expirado',
          code: 'TOKEN_EXPIRED'
        });
      } else if (jwtError.name === 'JsonWebTokenError') {
        return res.status(401).json({
          error: 'Token inválido',
          code: 'INVALID_TOKEN'
        });
      } else {
        return res.status(401).json({
          error: 'Error verificando token',
          code: 'TOKEN_VERIFICATION_ERROR'
        });
      }
    }

    // Buscar el usuario en la base de datos
    const usuario = await Usuario.findById(decoded.userId).select('+password');
    
    if (!usuario) {
      return res.status(401).json({
        error: 'Usuario no encontrado',
        code: 'USER_NOT_FOUND'
      });
    }

    // Verificar si el usuario está activo
    if (!usuario.activo) {
      return res.status(401).json({
        error: 'Cuenta desactivada',
        code: 'ACCOUNT_DISABLED'
      });
    }

    // Verificar si la cuenta está bloqueada
    if (usuario.estaBloqueada()) {
      return res.status(423).json({
        error: 'Cuenta bloqueada temporalmente',
        code: 'ACCOUNT_LOCKED',
        bloqueadoHasta: usuario.bloqueadoHasta
      });
    }

    // Verificar sesión activa (opcional, para mayor seguridad)
    if (decoded.sessionId) {
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const sesion = await Sesion.findOne({
        _id: decoded.sessionId,
        tokenHash,
        activa: true
      });

      if (!sesion) {
        return res.status(401).json({
          error: 'Sesión inválida o expirada',
          code: 'INVALID_SESSION'
        });
      }

      if (sesion.estaExpirada()) {
        await sesion.desactivar();
        return res.status(401).json({
          error: 'Sesión expirada',
          code: 'SESSION_EXPIRED'
        });
      }

      // Actualizar última actividad de la sesión
      await sesion.actualizarActividad();
    }

    // Actualizar último acceso del usuario
    usuario.ultimoAcceso = new Date();
    await usuario.save({ validateBeforeSave: false });

    // Agregar información del usuario a la request
    req.user = usuario;
    req.session = decoded.sessionId ? await Sesion.findById(decoded.sessionId) : null;

    next();
  } catch (error) {
    console.error('Error en autenticación:', error);
    return res.status(500).json({
      error: 'Error interno del servidor',
      code: 'INTERNAL_ERROR'
    });
  }
};

/**
 * Middleware para autorización basada en roles
 * @param {Array|String} rolesPermitidos - Roles que pueden acceder al endpoint
 */
const requireRoles = (rolesPermitidos) => {
  return (req, res, next) => {
    try {
      // Convertir a array si es string
      const roles = Array.isArray(rolesPermitidos) ? rolesPermitidos : [rolesPermitidos];

      if (!req.user) {
        return res.status(401).json({
          error: 'Usuario no autenticado',
          code: 'NOT_AUTHENTICATED'
        });
      }

      // Verificar si el usuario tiene uno de los roles permitidos
      if (!roles.includes(req.user.rol)) {
        return res.status(403).json({
          error: 'Permisos insuficientes',
          code: 'INSUFFICIENT_PERMISSIONS',
          rolRequerido: roles,
          rolActual: req.user.rol
        });
      }

      next();
    } catch (error) {
      console.error('Error en autorización:', error);
      return res.status(500).json({
        error: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  };
};

/**
 * Middleware para autorización basada en permisos específicos
 * @param {Array|String} permisosRequeridos - Permisos específicos requeridos
 */
const requirePermissions = (permisosRequeridos) => {
  return (req, res, next) => {
    try {
      const permisos = Array.isArray(permisosRequeridos) ? permisosRequeridos : [permisosRequeridos];

      if (!req.user) {
        return res.status(401).json({
          error: 'Usuario no autenticado',
          code: 'NOT_AUTHENTICATED'
        });
      }

      const permisosUsuario = req.user.obtenerPermisos();
      
      // Verificar si el usuario tiene todos los permisos requeridos
      const tienePermisos = permisos.every(permiso => permisosUsuario.includes(permiso));

      if (!tienePermisos) {
        return res.status(403).json({
          error: 'Permisos específicos insuficientes',
          code: 'INSUFFICIENT_SPECIFIC_PERMISSIONS',
          permisosRequeridos: permisos,
          permisosActuales: permisosUsuario
        });
      }

      next();
    } catch (error) {
      console.error('Error verificando permisos:', error);
      return res.status(500).json({
        error: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  };
};

/**
 * Middleware para verificar propiedad de recursos
 * Verifica si el usuario es propietario del recurso o tiene permisos administrativos
 */
const requireOwnership = (recursoProp = 'id') => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: 'Usuario no autenticado',
          code: 'NOT_AUTHENTICATED'
        });
      }

      const recursoId = req.params[recursoProp];
      
      // Los administradores y directivos pueden acceder a cualquier recurso
      if (['administrador', 'directivo'].includes(req.user.rol)) {
        return next();
      }

      // Para trámites, verificar propiedad específica
      if (req.baseUrl.includes('/tramites')) {
        const { Tramite } = require('../models');
        const tramite = await Tramite.findById(recursoId);
        
        if (!tramite) {
          return res.status(404).json({
            error: 'Trámite no encontrado',
            code: 'RESOURCE_NOT_FOUND'
          });
        }

        if (tramite.puedeAcceder(req.user)) {
          req.resource = tramite;
          return next();
        } else {
          return res.status(403).json({
            error: 'No tienes permisos para acceder a este trámite',
            code: 'RESOURCE_ACCESS_DENIED'
          });
        }
      }

      // Para usuarios, solo pueden ver su propio perfil
      if (req.baseUrl.includes('/users')) {
        if (req.user._id.toString() !== recursoId) {
          return res.status(403).json({
            error: 'Solo puedes acceder a tu propio perfil',
            code: 'PROFILE_ACCESS_DENIED'
          });
        }
      }

      next();
    } catch (error) {
      console.error('Error verificando propiedad:', error);
      return res.status(500).json({
        error: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  };
};

/**
 * Middleware para logging de acciones de usuarios
 */
const logUserAction = (accion) => {
  return (req, res, next) => {
    try {
      // Log de la acción (puedes implementar un logger más sofisticado)
      console.log(`[${new Date().toISOString()}] Usuario: ${req.user?.numeroEmpleado || 'Anónimo'} - Acción: ${accion} - IP: ${req.ip} - UserAgent: ${req.get('User-Agent')}`);
      
      // Puedes guardar en base de datos para auditoría
      // const log = new AuditLog({
      //   usuario: req.user?._id,
      //   accion,
      //   ip: req.ip,
      //   userAgent: req.get('User-Agent'),
      //   endpoint: `${req.method} ${req.originalUrl}`,
      //   datos: req.body
      // });
      // await log.save();

      next();
    } catch (error) {
      console.error('Error en logging:', error);
      // No bloquear la request por errores de logging
      next();
    }
  };
};

/**
 * Middleware para validar departamento
 * Verifica que el usuario pertenezca al departamento correcto para la acción
 */
const requireDepartment = (departamentosPermitidos) => {
  return (req, res, next) => {
    try {
      const departamentos = Array.isArray(departamentosPermitidos) ? departamentosPermitidos : [departamentosPermitidos];

      if (!req.user) {
        return res.status(401).json({
          error: 'Usuario no autenticado',
          code: 'NOT_AUTHENTICATED'
        });
      }

      // Los administradores y directivos pueden acceder desde cualquier departamento
      if (['administrador', 'directivo'].includes(req.user.rol)) {
        return next();
      }

      if (!departamentos.includes(req.user.departamento)) {
        return res.status(403).json({
          error: 'No perteneces al departamento requerido',
          code: 'DEPARTMENT_ACCESS_DENIED',
          departamentoRequerido: departamentos,
          departamentoActual: req.user.departamento
        });
      }

      next();
    } catch (error) {
      console.error('Error verificando departamento:', error);
      return res.status(500).json({
        error: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  };
};

module.exports = {
  authenticateToken,
  requireRoles,
  requirePermissions,
  requireOwnership,
  logUserAction,
  requireDepartment
};