const mongoose = require('mongoose');

const sesionSchema = new mongoose.Schema({
  // Usuario propietario de la sesión
  usuario: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Usuario',
    required: [true, 'El usuario es requerido']
  },
  
  // Token JWT (hasheado por seguridad)
  tokenHash: {
    type: String,
    required: [true, 'El hash del token es requerido'],
    unique: true
  },
  
  // Información del dispositivo/navegador
  userAgent: {
    type: String,
    required: true
  },
  
  ip: {
    type: String,
    required: true
  },
  
  dispositivo: {
    tipo: {
      type: String,
      enum: ['web', 'mobile', 'tablet', 'desktop', 'unknown'],
      default: 'unknown'
    },
    nombre: String,
    sistema: String,
    navegador: String,
    version: String
  },
  
  // Geolocalización (opcional)
  ubicacion: {
    pais: String,
    region: String,
    ciudad: String,
    coordenadas: {
      latitud: Number,
      longitud: Number
    }
  },
  
  // Estado de la sesión
  activa: {
    type: Boolean,
    default: true
  },
  
  // Fechas importantes
  fechaExpiracion: {
    type: Date,
    required: true,
    index: { expires: 0 } // TTL index para eliminar automáticamente
  },
  
  ultimaActividad: {
    type: Date,
    default: Date.now
  },
  
  // Información de seguridad
  esConfiable: {
    type: Boolean,
    default: false
  },
  
  intentosSospechosos: {
    type: Number,
    default: 0
  },
  
  // Tokens para notificaciones push
  pushToken: String,
  
  // Configuración de la sesión
  configuracion: {
    recordarme: {
      type: Boolean,
      default: false
    },
    duracion: {
      type: Number,
      default: 24 * 60 * 60 * 1000 // 24 horas en milisegundos
    }
  }
  
}, {
  timestamps: true
});

// Índices para optimizar consultas
sesionSchema.index({ usuario: 1 });
sesionSchema.index({ tokenHash: 1 });
sesionSchema.index({ activa: 1 });
sesionSchema.index({ ultimaActividad: -1 });

// Middleware para actualizar última actividad
sesionSchema.methods.actualizarActividad = function() {
  this.ultimaActividad = new Date();
  return this.save();
};

// Método para marcar como inactiva
sesionSchema.methods.desactivar = function() {
  this.activa = false;
  return this.save();
};

// Método para verificar si está expirada
sesionSchema.methods.estaExpirada = function() {
  return new Date() > this.fechaExpiracion;
};

const Sesion = mongoose.model('Sesion', sesionSchema);

module.exports = Sesion;