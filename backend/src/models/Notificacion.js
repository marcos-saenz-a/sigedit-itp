const mongoose = require('mongoose');

const notificacionSchema = new mongoose.Schema({
  // Usuario destinatario
  usuario: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Usuario',
    required: [true, 'El usuario destinatario es requerido']
  },
  
  // Tipo de notificación
  tipo: {
    type: String,
    required: [true, 'El tipo de notificación es requerido'],
    enum: [
      'tramite_enviado',
      'tramite_aprobado',
      'tramite_rechazado',
      'tramite_requiere_cambios',
      'tramite_vencimiento',
      'nuevo_tramite_asignado',
      'sistema_mantenimiento',
      'actualizacion_perfil',
      'recordatorio_pendiente',
      'otro'
    ]
  },
  
  // Contenido de la notificación
  titulo: {
    type: String,
    required: [true, 'El título es requerido'],
    trim: true,
    maxlength: [100, 'El título no puede exceder 100 caracteres']
  },
  
  mensaje: {
    type: String,
    required: [true, 'El mensaje es requerido'],
    trim: true,
    maxlength: [500, 'El mensaje no puede exceder 500 caracteres']
  },
  
  // Referencia al trámite (si aplica)
  tramite: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tramite',
    default: null
  },
  
  // Prioridad de la notificación
  prioridad: {
    type: String,
    enum: ['baja', 'normal', 'alta', 'critica'],
    default: 'normal'
  },
  
  // Canales de entrega
  canales: {
    push: {
      habilitado: {
        type: Boolean,
        default: true
      },
      enviado: {
        type: Boolean,
        default: false
      },
      fechaEnvio: Date,
      respuesta: String, // Respuesta del servicio push
      tokenUtilizado: String
    },
    email: {
      habilitado: {
        type: Boolean,
        default: false
      },
      enviado: {
        type: Boolean,
        default: false
      },
      fechaEnvio: Date,
      asunto: String,
      respuesta: String // Respuesta del servicio de email
    },
    inApp: {
      habilitado: {
        type: Boolean,
        default: true
      },
      leida: {
        type: Boolean,
        default: false
      },
      fechaLectura: Date
    }
  },
  
  // Datos adicionales para personalización
  datos: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  
  // Configuración de la notificación
  configuracion: {
    persistente: {
      type: Boolean,
      default: true
    },
    requiereAccion: {
      type: Boolean,
      default: false
    },
    accionUrl: String,
    accionTexto: String,
    expiraEn: Date,
    reintentarSiFalla: {
      type: Boolean,
      default: true
    }
  },
  
  // Estado de la notificación
  estado: {
    type: String,
    enum: ['pendiente', 'enviada', 'entregada', 'leida', 'fallida', 'expirada'],
    default: 'pendiente'
  },
  
  // Información de entrega
  intentosEntrega: {
    type: Number,
    default: 0
  },
  
  ultimoIntento: Date,
  
  errores: [{
    fecha: {
      type: Date,
      default: Date.now
    },
    canal: {
      type: String,
      enum: ['push', 'email', 'inApp']
    },
    mensaje: String,
    codigo: String
  }],
  
  // Usuario que creó la notificación (sistema o usuario específico)
  creadaPor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Usuario',
    default: null
  },
  
  // Agrupación de notificaciones
  grupo: {
    type: String,
    default: null
  },
  
  // Metadatos
  metadatos: {
    dispositivo: String,
    plataforma: String,
    version: String,
    ubicacion: String
  }
  
}, {
  timestamps: true,
  toJSON: { virtuals: true }
});

// Virtual para verificar si está expirada
notificacionSchema.virtual('estaExpirada').get(function() {
  return this.configuracion.expiraEn && new Date() > this.configuracion.expiraEn;
});

// Virtual para verificar si necesita reintento
notificacionSchema.virtual('necesitaReintento').get(function() {
  return (
    this.estado === 'fallida' && 
    this.configuracion.reintentarSiFalla && 
    this.intentosEntrega < 3 &&
    !this.estaExpirada
  );
});

// Índices para optimizar consultas
notificacionSchema.index({ usuario: 1 });
notificacionSchema.index({ estado: 1 });
notificacionSchema.index({ tipo: 1 });
notificacionSchema.index({ tramite: 1 });
notificacionSchema.index({ createdAt: -1 });
notificacionSchema.index({ 'canales.inApp.leida': 1 });
notificacionSchema.index({ 'configuracion.expiraEn': 1 });

// Índices compuestos
notificacionSchema.index({ usuario: 1, estado: 1, createdAt: -1 });
notificacionSchema.index({ estado: 1, 'configuracion.expiraEn': 1 });

// Middleware para marcar como expirada si es necesario
notificacionSchema.pre('save', function(next) {
  if (this.estaExpirada && this.estado !== 'expirada') {
    this.estado = 'expirada';
  }
  next();
});

// Método para marcar como leída
notificacionSchema.methods.marcarComoLeida = function() {
  this.canales.inApp.leida = true;
  this.canales.inApp.fechaLectura = new Date();
  
  if (this.estado === 'entregada') {
    this.estado = 'leida';
  }
  
  return this.save();
};

// Método para marcar canal como enviado
notificacionSchema.methods.marcarComoEnviada = function(canal, respuesta = '') {
  if (!this.canales[canal]) {
    throw new Error(`Canal ${canal} no existe`);
  }
  
  this.canales[canal].enviado = true;
  this.canales[canal].fechaEnvio = new Date();
  this.canales[canal].respuesta = respuesta;
  
  // Actualizar estado general
  const canalesTodosEnviados = Object.keys(this.canales).every(key => {
    return !this.canales[key].habilitado || this.canales[key].enviado;
  });
  
  if (canalesTodosEnviados) {
    this.estado = 'entregada';
  } else if (this.estado === 'pendiente') {
    this.estado = 'enviada';
  }
  
  return this.save();
};

// Método para registrar error
notificacionSchema.methods.registrarError = function(canal, mensaje, codigo = '') {
  this.errores.push({
    canal,
    mensaje,
    codigo
  });
  
  this.intentosEntrega += 1;
  this.ultimoIntento = new Date();
  
  if (this.intentosEntrega >= 3) {
    this.estado = 'fallida';
  }
  
  return this.save();
};

// Método para preparar datos para push notification
notificacionSchema.methods.prepararParaPush = function() {
  return {
    title: this.titulo,
    body: this.mensaje,
    data: {
      notificacionId: this._id.toString(),
      tipo: this.tipo,
      tramiteId: this.tramite ? this.tramite.toString() : null,
      ...this.datos
    },
    priority: this.prioridad === 'critica' ? 'high' : 'normal',
    sound: this.prioridad === 'critica' ? 'default' : 'soft'
  };
};

// Método para preparar datos para email
notificacionSchema.methods.prepararParaEmail = function() {
  return {
    subject: this.canales.email.asunto || this.titulo,
    text: this.mensaje,
    html: this.generarHTMLEmail(),
    priority: this.prioridad === 'critica' ? 'high' : 'normal'
  };
};

// Método para generar HTML del email
notificacionSchema.methods.generarHTMLEmail = function() {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #003366; color: white; padding: 20px; text-align: center;">
        <h2>SiGeDiT-ITP</h2>
        <p>Sistema de Gestión Digital de Trámites</p>
      </div>
      
      <div style="padding: 20px;">
        <h3 style="color: #003366;">${this.titulo}</h3>
        <p>${this.mensaje}</p>
        
        ${this.tramite ? `
          <div style="background-color: #f5f5f5; padding: 15px; margin: 15px 0; border-left: 4px solid #003366;">
            <p><strong>Trámite relacionado:</strong> ${this.tramite}</p>
          </div>
        ` : ''}
        
        ${this.configuracion.requiereAccion ? `
          <div style="text-align: center; margin: 20px 0;">
            <a href="${this.configuracion.accionUrl}" 
               style="background-color: #003366; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              ${this.configuracion.accionTexto || 'Ver detalles'}
            </a>
          </div>
        ` : ''}
      </div>
      
      <div style="background-color: #f0f0f0; padding: 15px; text-align: center; font-size: 12px; color: #666;">
        <p>Instituto Tecnológico de Puebla</p>
        <p>Esta es una notificación automática, por favor no responder a este correo.</p>
      </div>
    </div>
  `;
};

const Notificacion = mongoose.model('Notificacion', notificacionSchema);

module.exports = Notificacion;