const mongoose = require('mongoose');

const tramiteSchema = new mongoose.Schema({
  // Identificación única del trámite
  folio: {
    type: String,
    unique: true,
    required: true,
    uppercase: true
  },
  
  // Información básica del trámite
  tipoTramite: {
    type: String,
    required: [true, 'El tipo de trámite es requerido'],
    enum: [
      'solicitud_permiso',
      'cambio_horario',
      'material_didactico',
      'comision_academica',
      'solicitud_vacaciones',
      'justificante_medico',
      'permiso_economico',
      'solicitud_capacitacion',
      'cambio_adscripcion',
      'licencia_sin_goce',
      'licencia_con_goce',
      'solicitud_sabaticoRIGES',
      'proyecto_investigacion',
      'solicitud_recursos',
      'reporte_actividades',
      'evaluacion_docente',
      'otro'
    ]
  },
  
  titulo: {
    type: String,
    required: [true, 'El título del trámite es requerido'],
    trim: true,
    maxlength: [200, 'El título no puede exceder 200 caracteres']
  },
  
  descripcion: {
    type: String,
    trim: true,
    maxlength: [1000, 'La descripción no puede exceder 1000 caracteres']
  },
  
  // Usuario que solicita el trámite
  solicitante: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Usuario',
    required: [true, 'El solicitante es requerido']
  },
  
  // Estado actual del trámite
  estado: {
    type: String,
    required: true,
    enum: ['borrador', 'enviado', 'en_revision', 'requiere_cambios', 'aprobado', 'rechazado', 'cancelado'],
    default: 'borrador'
  },
  
  // Prioridad del trámite
  prioridad: {
    type: String,
    enum: ['baja', 'normal', 'alta', 'urgente'],
    default: 'normal'
  },
  
  // Datos específicos del formulario (dinámico según tipo de trámite)
  datos: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
    validate: {
      validator: function(v) {
        return v && typeof v === 'object' && Object.keys(v).length > 0;
      },
      message: 'Los datos del trámite son requeridos'
    }
  },
  
  // Fechas importantes
  fechaInicio: {
    type: Date,
    default: null
  },
  
  fechaFin: {
    type: Date,
    default: null
  },
  
  fechaLimiteRespuesta: {
    type: Date,
    default: function() {
      // Por defecto, 5 días hábiles para responder
      const fecha = new Date();
      fecha.setDate(fecha.getDate() + 7); // 7 días calendario
      return fecha;
    }
  },
  
  // Flujo de aprobación
  flujoAprobacion: [{
    usuario: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario',
      required: true
    },
    rol: {
      type: String,
      enum: ['solicitante', 'jefe_departamento', 'directivo', 'administrador'],
      required: true
    },
    accion: {
      type: String,
      enum: ['creacion', 'envio', 'revision', 'aprobacion', 'rechazo', 'solicitud_cambios', 'cancelacion'],
      required: true
    },
    comentarios: {
      type: String,
      trim: true,
      maxlength: [500, 'Los comentarios no pueden exceder 500 caracteres']
    },
    fecha: {
      type: Date,
      required: true,
      default: Date.now
    },
    firmaDigital: {
      type: String, // Hash de la firma para verificación
      default: null
    },
    ip: String,
    userAgent: String
  }],
  
  // Usuario actual responsable de revisar/aprobar
  asignadoA: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Usuario',
    default: null
  },
  
  // Documentos adjuntos
  documentosAdjuntos: [{
    nombre: {
      type: String,
      required: true
    },
    nombreOriginal: String,
    tipo: String,
    tamaño: Number,
    url: String,
    fechaSubida: {
      type: Date,
      default: Date.now
    },
    subidoPor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario'
    }
  }],
  
  // Documentos PDF generados oficialmente
  documentosPDF: [{
    nombre: {
      type: String,
      required: true
    },
    url: {
      type: String,
      required: true
    },
    hash: {
      type: String,
      required: true // Para verificar integridad
    },
    tipoDocumento: {
      type: String,
      enum: ['solicitud', 'aprobacion', 'rechazo', 'reporte'],
      required: true
    },
    fechaGeneracion: {
      type: Date,
      default: Date.now
    },
    generadoPor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario',
      required: true
    }
  }],
  
  // Notificaciones enviadas
  notificacionesEnviadas: [{
    tipo: {
      type: String,
      enum: ['email', 'push', 'sms'],
      required: true
    },
    destinatario: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario',
      required: true
    },
    asunto: String,
    mensaje: String,
    fechaEnvio: {
      type: Date,
      default: Date.now
    },
    estado: {
      type: String,
      enum: ['pendiente', 'enviado', 'entregado', 'fallido'],
      default: 'pendiente'
    }
  }],
  
  // Configuración específica del trámite
  configuracion: {
    requiereAprobacionJefe: {
      type: Boolean,
      default: true
    },
    requiereAprobacionDirectiva: {
      type: Boolean,
      default: false
    },
    permiteComentarios: {
      type: Boolean,
      default: true
    },
    notificarCambios: {
      type: Boolean,
      default: true
    }
  },
  
  // Metadatos de auditoría
  version: {
    type: Number,
    default: 1
  },
  
  historialCambios: [{
    campo: String,
    valorAnterior: mongoose.Schema.Types.Mixed,
    valorNuevo: mongoose.Schema.Types.Mixed,
    fecha: {
      type: Date,
      default: Date.now
    },
    usuario: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario'
    },
    razon: String
  }],
  
  // Información adicional
  etiquetas: [String],
  
  activo: {
    type: Boolean,
    default: true
  }
  
}, {
  timestamps: true,
  toJSON: { virtuals: true }
});

// Virtual para calcular días transcurridos
tramiteSchema.virtual('diasTranscurridos').get(function() {
  const ahora = new Date();
  const creacion = this.createdAt;
  const diferencia = Math.floor((ahora - creacion) / (1000 * 60 * 60 * 24));
  return diferencia;
});

// Virtual para verificar si está vencido
tramiteSchema.virtual('estaVencido').get(function() {
  return this.fechaLimiteRespuesta && new Date() > this.fechaLimiteRespuesta;
});

// Virtual para obtener estado legible
tramiteSchema.virtual('estadoLegible').get(function() {
  const estados = {
    borrador: 'Borrador',
    enviado: 'Enviado',
    en_revision: 'En Revisión',
    requiere_cambios: 'Requiere Cambios',
    aprobado: 'Aprobado',
    rechazado: 'Rechazado',
    cancelado: 'Cancelado'
  };
  return estados[this.estado] || this.estado;
});

// Índices para optimizar consultas
tramiteSchema.index({ folio: 1 });
tramiteSchema.index({ solicitante: 1 });
tramiteSchema.index({ estado: 1 });
tramiteSchema.index({ tipoTramite: 1 });
tramiteSchema.index({ asignadoA: 1 });
tramiteSchema.index({ createdAt: -1 });
tramiteSchema.index({ fechaLimiteRespuesta: 1 });
tramiteSchema.index({ 'solicitante': 1, 'estado': 1 });

// Índice compuesto para búsquedas complejas
tramiteSchema.index({
  estado: 1,
  tipoTramite: 1,
  createdAt: -1
});

// Middleware para generar folio automáticamente
tramiteSchema.pre('save', async function(next) {
  if (this.isNew && !this.folio) {
    const año = new Date().getFullYear();
    const mes = String(new Date().getMonth() + 1).padStart(2, '0');
    
    // Buscar el último folio del año actual
    const ultimoTramite = await this.constructor
      .findOne({ folio: new RegExp(`^${año}${mes}`) })
      .sort({ folio: -1 })
      .select('folio');
    
    let numeroSecuencial = 1;
    if (ultimoTramite) {
      const ultimoNumero = parseInt(ultimoTramite.folio.slice(-4));
      numeroSecuencial = ultimoNumero + 1;
    }
    
    this.folio = `${año}${mes}${String(numeroSecuencial).padStart(4, '0')}`;
  }
  next();
});

// Middleware para actualizar versión en cada cambio
tramiteSchema.pre('save', function(next) {
  if (!this.isNew) {
    this.version += 1;
  }
  next();
});

// Método para obtener el siguiente usuario en el flujo de aprobación
tramiteSchema.methods.obtenerSiguienteAprobador = async function() {
  const Usuario = mongoose.model('Usuario');
  
  // Lógica básica de flujo de aprobación
  if (this.estado === 'enviado') {
    // Buscar jefe de departamento del solicitante
    const solicitante = await Usuario.findById(this.solicitante);
    if (!solicitante) return null;
    
    return await Usuario.findOne({
      departamento: solicitante.departamento,
      rol: 'jefe_departamento',
      activo: true
    });
  }
  
  if (this.estado === 'en_revision' && this.configuracion.requiereAprobacionDirectiva) {
    // Buscar directivo
    return await Usuario.findOne({
      rol: 'directivo',
      activo: true
    });
  }
  
  return null;
};

// Método para agregar entrada al historial de cambios
tramiteSchema.methods.agregarCambio = function(campo, valorAnterior, valorNuevo, usuario, razon = '') {
  this.historialCambios.push({
    campo,
    valorAnterior,
    valorNuevo,
    usuario,
    razon
  });
};

// Método para verificar permisos de acceso
tramiteSchema.methods.puedeAcceder = function(usuario) {
  // El solicitante siempre puede ver su trámite
  if (this.solicitante.toString() === usuario._id.toString()) {
    return true;
  }
  
  // Usuarios con roles administrativos
  if (['administrador', 'directivo'].includes(usuario.rol)) {
    return true;
  }
  
  // Jefe de departamento puede ver trámites de su departamento
  if (usuario.rol === 'jefe_departamento') {
    // Aquí se verificaría que el trámite pertenezca al departamento
    return true;
  }
  
  // Usuario asignado al trámite
  if (this.asignadoA && this.asignadoA.toString() === usuario._id.toString()) {
    return true;
  }
  
  return false;
};

const Tramite = mongoose.model('Tramite', tramiteSchema);

module.exports = Tramite;