const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const usuarioSchema = new mongoose.Schema({
  // Información básica
  numeroEmpleado: {
    type: String,
    required: [true, 'El número de empleado es requerido'],
    unique: true,
    trim: true,
    minlength: [3, 'El número de empleado debe tener al menos 3 caracteres'],
    maxlength: [20, 'El número de empleado no puede exceder 20 caracteres']
  },
  
  email: {
    type: String,
    required: [true, 'El email es requerido'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Por favor ingresa un email válido']
  },
  
  password: {
    type: String,
    required: [true, 'La contraseña es requerida'],
    minlength: [6, 'La contraseña debe tener al menos 6 caracteres'],
    select: false // No incluir en consultas por defecto
  },
  
  // Datos personales
  nombre: {
    type: String,
    required: [true, 'El nombre es requerido'],
    trim: true,
    minlength: [2, 'El nombre debe tener al menos 2 caracteres'],
    maxlength: [50, 'El nombre no puede exceder 50 caracteres']
  },
  
  apellidos: {
    type: String,
    required: [true, 'Los apellidos son requeridos'],
    trim: true,
    minlength: [2, 'Los apellidos deben tener al menos 2 caracteres'],
    maxlength: [100, 'Los apellidos no pueden exceder 100 caracteres']
  },
  
  // Información institucional
  departamento: {
    type: String,
    required: [true, 'El departamento es requerido'],
    enum: [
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
    ]
  },
  
  rol: {
    type: String,
    required: [true, 'El rol es requerido'],
    enum: ['docente', 'jefe_departamento', 'directivo', 'administrador'],
    default: 'docente'
  },
  
  // Firma digital
  firmaDigital: {
    type: String, // Base64 de la imagen de firma
    default: null
  },
  
  firmaHash: {
    type: String, // Hash único para verificación
    default: null
  },
  
  // Estado y configuración
  activo: {
    type: Boolean,
    default: true
  },
  
  configuracion: {
    notificacionesEmail: {
      type: Boolean,
      default: true
    },
    notificacionesPush: {
      type: Boolean,
      default: true
    },
    idioma: {
      type: String,
      enum: ['es', 'en'],
      default: 'es'
    }
  },
  
  // Seguridad
  ultimoAcceso: {
    type: Date,
    default: null
  },
  
  intentosFallidos: {
    type: Number,
    default: 0
  },
  
  bloqueadoHasta: {
    type: Date,
    default: null
  },
  
  // Tokens para reset de contraseña
  resetPasswordToken: String,
  resetPasswordExpires: Date,
  
  // Tokens para notificaciones push
  pushTokens: [{
    token: String,
    dispositivo: String,
    fechaRegistro: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true, // Agrega createdAt y updatedAt automáticamente
  toJSON: { 
    virtuals: true,
    transform: function(doc, ret) {
      delete ret.password;
      delete ret.resetPasswordToken;
      delete ret.resetPasswordExpires;
      delete ret.__v;
      return ret;
    }
  }
});

// Virtual para nombre completo
usuarioSchema.virtual('nombreCompleto').get(function() {
  return `${this.nombre} ${this.apellidos}`;
});

// Índices para optimizar consultas
usuarioSchema.index({ numeroEmpleado: 1 });
usuarioSchema.index({ email: 1 });
usuarioSchema.index({ departamento: 1 });
usuarioSchema.index({ rol: 1 });
usuarioSchema.index({ activo: 1 });

// Middleware para hashear contraseña antes de guardar
usuarioSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Método para comparar contraseñas
usuarioSchema.methods.compararPassword = async function(passwordPlano) {
  return await bcrypt.compare(passwordPlano, this.password);
};

// Método para verificar si la cuenta está bloqueada
usuarioSchema.methods.estaBloqueada = function() {
  return !!(this.bloqueadoHasta && this.bloqueadoHasta > Date.now());
};

// Método para incrementar intentos fallidos
usuarioSchema.methods.incrementarIntentosFallidos = function() {
  if (this.bloqueadoHasta && this.bloqueadoHasta < Date.now()) {
    return this.updateOne({
      $unset: {
        intentosFallidos: 1,
        bloqueadoHasta: 1
      }
    });
  }
  
  const updates = { $inc: { intentosFallidos: 1 } };
  
  // Bloquear cuenta después de 5 intentos fallidos
  if (this.intentosFallidos + 1 >= 5 && !this.estaBloqueada()) {
    updates.$set = {
      bloqueadoHasta: Date.now() + 2 * 60 * 60 * 1000 // 2 horas
    };
  }
  
  return this.updateOne(updates);
};

// Método para resetear intentos fallidos
usuarioSchema.methods.resetearIntentosFallidos = function() {
  return this.updateOne({
    $unset: {
      intentosFallidos: 1,
      bloqueadoHasta: 1
    }
  });
};

// Método para obtener permisos según el rol
usuarioSchema.methods.obtenerPermisos = function() {
  const permisos = {
    docente: [
      'crear_tramite',
      'ver_mis_tramites',
      'editar_tramite_borrador',
      'eliminar_tramite_borrador'
    ],
    jefe_departamento: [
      'crear_tramite',
      'ver_mis_tramites',
      'editar_tramite_borrador',
      'eliminar_tramite_borrador',
      'aprobar_tramites_departamento',
      'ver_tramites_departamento',
      'generar_reportes_departamento'
    ],
    directivo: [
      'crear_tramite',
      'ver_mis_tramites',
      'editar_tramite_borrador',
      'eliminar_tramite_borrador',
      'aprobar_tramites_institucionales',
      'ver_todos_tramites',
      'generar_reportes_institucionales'
    ],
    administrador: [
      'gestionar_usuarios',
      'gestionar_sistemas',
      'ver_todos_tramites',
      'generar_todos_reportes',
      'configurar_flujos',
      'backup_sistema',
      'auditoria_completa'
    ]
  };
  
  return permisos[this.rol] || [];
};

const Usuario = mongoose.model('Usuario', usuarioSchema);

module.exports = Usuario;