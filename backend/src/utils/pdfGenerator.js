const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const moment = require('moment');

// Configuración locale español
moment.locale('es');

class PDFGenerator {
  constructor() {
    this.margin = 50;
    this.pageWidth = 612;  // Carta
    this.pageHeight = 792; // Carta
    this.contentWidth = this.pageWidth - (this.margin * 2);
  }

  /**
   * Generar PDF oficial de trámite
   * @param {Object} tramite - Datos del trámite
   * @param {Object} solicitante - Datos del usuario solicitante
   * @param {String} tipoDocumento - Tipo de documento (solicitud, aprobacion, rechazo)
   */
  async generarPDFTramite(tramite, solicitante, tipoDocumento = 'solicitud') {
    return new Promise((resolve, reject) => {
      try {
        // Crear documento PDF
        const doc = new PDFDocument({
          size: 'LETTER',
          margins: {
            top: this.margin,
            bottom: this.margin,
            left: this.margin,
            right: this.margin
          },
          info: {
            Title: `${this.capitalizarTipo(tipoDocumento)} - Folio ${tramite.folio}`,
            Author: 'Instituto Tecnológico de Puebla',
            Subject: `${tramite.titulo}`,
            Creator: 'SiGeDiT-ITP',
            CreationDate: new Date(),
            ModDate: new Date()
          }
        });

        // Buffer para almacenar el PDF
        const chunks = [];
        doc.on('data', chunk => chunks.push(chunk));
        doc.on('end', () => {
          const pdfBuffer = Buffer.concat(chunks);
          const hash = crypto.createHash('sha256').update(pdfBuffer).digest('hex');
          
          resolve({
            buffer: pdfBuffer,
            hash: hash,
            filename: `${tipoDocumento}_${tramite.folio}_${Date.now()}.pdf`,
            size: pdfBuffer.length
          });
        });

        // Generar contenido del PDF según el tipo
        this.generarEncabezado(doc);
        this.agregarMarcaDeAgua(doc);
        
        switch (tipoDocumento) {
          case 'solicitud':
            this.generarSolicitud(doc, tramite, solicitante);
            break;
          case 'aprobacion':
            this.generarAprobacion(doc, tramite, solicitante);
            break;
          case 'rechazo':
            this.generarRechazo(doc, tramite, solicitante);
            break;
          default:
            this.generarSolicitud(doc, tramite, solicitante);
        }

        this.generarPieDePagina(doc, tramite);
        
        // Finalizar documento
        doc.end();

      } catch (error) {
        console.error('Error generando PDF:', error);
        reject(error);
      }
    });
  }

  /**
   * Generar encabezado institucional
   */
  generarEncabezado(doc) {
    const logoWidth = 80;
    const logoHeight = 80;
    
    // Espacio para logo (simulado con rectángulo)
    doc.rect(this.margin, this.margin, logoWidth, logoHeight)
       .stroke('#003366');
    
    doc.fontSize(10)
       .fillColor('#003366')
       .text('LOGO\nTecNM', this.margin + 25, this.margin + 30);

    // Información institucional
    const infoX = this.margin + logoWidth + 20;
    const infoY = this.margin;

    doc.fontSize(16)
       .fillColor('#003366')
       .font('Helvetica-Bold')
       .text('TECNOLÓGICO NACIONAL DE MÉXICO', infoX, infoY);

    doc.fontSize(14)
       .text('INSTITUTO TECNOLÓGICO DE PUEBLA', infoX, infoY + 20);

    doc.fontSize(10)
       .font('Helvetica')
       .fillColor('#666666')
       .text('Sistema de Gestión Digital de Trámites (SiGeDiT-ITP)', infoX, infoY + 40)
       .text('Av. Tecnológico No. 420, Col. Maravillas', infoX, infoY + 55)
       .text('C.P. 72220, Puebla, Pue. Tel: (222) 229-5500', infoX, infoY + 70);

    // Línea separadora
    doc.moveTo(this.margin, this.margin + 100)
       .lineTo(this.pageWidth - this.margin, this.margin + 100)
       .stroke('#003366');

    return this.margin + 120; // Retorna la posición Y después del encabezado
  }

  /**
   * Generar contenido de solicitud
   */
  generarSolicitud(doc, tramite, solicitante) {
    let currentY = this.margin + 140;

    // Título del documento
    doc.fontSize(18)
       .fillColor('#003366')
       .font('Helvetica-Bold')
       .text('SOLICITUD DE TRÁMITE', this.margin, currentY, {
         width: this.contentWidth,
         align: 'center'
       });

    currentY += 40;

    // Información del folio y fecha
    doc.fontSize(12)
       .fillColor('#000000')
       .font('Helvetica-Bold')
       .text(`FOLIO: ${tramite.folio}`, this.margin, currentY)
       .text(`FECHA: ${moment(tramite.createdAt).format('DD/MMMM/YYYY')}`, 
             this.pageWidth - this.margin - 200, currentY);

    currentY += 30;

    // Información del solicitante
    this.agregarSeccion(doc, 'DATOS DEL SOLICITANTE', currentY);
    currentY += 25;

    const datosPersonales = [
      [`Nombre Completo:`, `${solicitante.nombre} ${solicitante.apellidos}`],
      [`No. Empleado:`, solicitante.numeroEmpleado],
      [`Departamento:`, solicitante.departamento],
      [`Correo Electrónico:`, solicitante.email],
      [`Rol:`, this.formatearRol(solicitante.rol)]
    ];

    currentY = this.agregarTablaInfo(doc, datosPersonales, currentY);
    currentY += 20;

    // Información del trámite
    this.agregarSeccion(doc, 'INFORMACIÓN DEL TRÁMITE', currentY);
    currentY += 25;

    const datosTramite = [
      [`Tipo de Trámite:`, this.formatearTipoTramite(tramite.tipoTramite)],
      [`Título:`, tramite.titulo],
      [`Descripción:`, tramite.descripcion || 'No especificada'],
      [`Prioridad:`, this.formatearPrioridad(tramite.prioridad)],
      [`Estado Actual:`, this.formatearEstado(tramite.estado)]
    ];

    if (tramite.fechaInicio && tramite.fechaFin) {
      datosTramite.push([`Período:`, 
        `${moment(tramite.fechaInicio).format('DD/MM/YYYY')} al ${moment(tramite.fechaFin).format('DD/MM/YYYY')}`
      ]);
    }

    currentY = this.agregarTablaInfo(doc, datosTramite, currentY);
    currentY += 20;

    // Datos específicos del formulario
    if (tramite.datos && Object.keys(tramite.datos).length > 0) {
      this.agregarSeccion(doc, 'DETALLES ESPECÍFICOS', currentY);
      currentY += 25;

      const datosEspecificos = Object.entries(tramite.datos).map(([key, value]) => [
        this.formatearCampo(key),
        this.formatearValor(value)
      ]);

      currentY = this.agregarTablaInfo(doc, datosEspecificos, currentY);
      currentY += 20;
    }

    // Documentos adjuntos
    if (tramite.documentosAdjuntos && tramite.documentosAdjuntos.length > 0) {
      this.agregarSeccion(doc, 'DOCUMENTOS ADJUNTOS', currentY);
      currentY += 25;

      tramite.documentosAdjuntos.forEach((documento, index) => {
        doc.fontSize(10)
           .fillColor('#000000')
           .font('Helvetica')
           .text(`${index + 1}. ${documento.nombreOriginal} (${this.formatearTamaño(documento.tamaño)})`, 
                 this.margin + 20, currentY);
        currentY += 15;
      });
    }

    // Firmas
    currentY = this.agregarSeccionFirmas(doc, tramite, currentY);
  }

  /**
   * Generar contenido de aprobación
   */
  generarAprobacion(doc, tramite, solicitante) {
    let currentY = this.margin + 140;

    // Título del documento
    doc.fontSize(18)
       .fillColor('#4CAF50')
       .font('Helvetica-Bold')
       .text('TRÁMITE APROBADO', this.margin, currentY, {
         width: this.contentWidth,
         align: 'center'
       });

    currentY += 40;

    // Información básica
    doc.fontSize(12)
       .fillColor('#000000')
       .text(`FOLIO: ${tramite.folio}`, this.margin, currentY)
       .text(`FECHA DE APROBACIÓN: ${moment().format('DD/MMMM/YYYY')}`, 
             this.pageWidth - this.margin - 250, currentY);

    currentY += 40;

    // Resumen del trámite aprobado
    this.agregarSeccion(doc, 'TRÁMITE APROBADO', currentY);
    currentY += 25;

    doc.fontSize(11)
       .fillColor('#000000')
       .font('Helvetica')
       .text(`Por medio del presente se hace constar que el trámite con folio ${tramite.folio} ` +
             `"${tramite.titulo}" solicitado por ${solicitante.nombre} ${solicitante.apellidos} ` +
             `ha sido APROBADO en fecha ${moment().format('DD/MMMM/YYYY')}.`, 
             this.margin, currentY, {
               width: this.contentWidth,
               align: 'justify'
             });

    currentY += 60;

    // Detalles de la aprobación
    const aprobacion = tramite.flujoAprobacion.find(flujo => flujo.accion === 'aprobacion');
    if (aprobacion && aprobacion.comentarios) {
      this.agregarSeccion(doc, 'OBSERVACIONES', currentY);
      currentY += 25;

      doc.fontSize(10)
         .text(aprobacion.comentarios, this.margin, currentY, {
           width: this.contentWidth,
           align: 'justify'
         });
      
      currentY += 40;
    }

    // Firmas de aprobación
    currentY = this.agregarSeccionFirmas(doc, tramite, currentY, true);
  }

  /**
   * Generar contenido de rechazo
   */
  generarRechazo(doc, tramite, solicitante) {
    let currentY = this.margin + 140;

    // Título del documento
    doc.fontSize(18)
       .fillColor('#F44336')
       .font('Helvetica-Bold')
       .text('TRÁMITE RECHAZADO', this.margin, currentY, {
         width: this.contentWidth,
         align: 'center'
       });

    currentY += 40;

    // Información básica
    doc.fontSize(12)
       .fillColor('#000000')
       .text(`FOLIO: ${tramite.folio}`, this.margin, currentY)
       .text(`FECHA DE RECHAZO: ${moment().format('DD/MMMM/YYYY')}`, 
             this.pageWidth - this.margin - 250, currentY);

    currentY += 40;

    // Notificación de rechazo
    this.agregarSeccion(doc, 'NOTIFICACIÓN DE RECHAZO', currentY);
    currentY += 25;

    doc.fontSize(11)
       .fillColor('#000000')
       .font('Helvetica')
       .text(`Por medio del presente se notifica que el trámite con folio ${tramite.folio} ` +
             `"${tramite.titulo}" solicitado por ${solicitante.nombre} ${solicitante.apellidos} ` +
             `ha sido RECHAZADO en fecha ${moment().format('DD/MMMM/YYYY')}.`, 
             this.margin, currentY, {
               width: this.contentWidth,
               align: 'justify'
             });

    currentY += 60;

    // Motivos del rechazo
    const rechazo = tramite.flujoAprobacion.find(flujo => flujo.accion === 'rechazo');
    if (rechazo && rechazo.comentarios) {
      this.agregarSeccion(doc, 'MOTIVOS DEL RECHAZO', currentY);
      currentY += 25;

      doc.fontSize(10)
         .fillColor('#D32F2F')
         .text(rechazo.comentarios, this.margin, currentY, {
           width: this.contentWidth,
           align: 'justify'
         });
      
      currentY += 40;
    }

    // Instrucciones para nueva solicitud
    this.agregarSeccion(doc, 'INSTRUCCIONES', currentY);
    currentY += 25;

    doc.fontSize(10)
       .fillColor('#000000')
       .text('Para realizar una nueva solicitud, corrija los aspectos señalados y ' +
             'presente nuevamente su trámite a través del Sistema de Gestión Digital de Trámites.',
             this.margin, currentY, {
               width: this.contentWidth,
               align: 'justify'
             });

    currentY += 40;

    // Firmas de rechazo
    currentY = this.agregarSeccionFirmas(doc, tramite, currentY, true);
  }

  /**
   * Agregar sección con título
   */
  agregarSeccion(doc, titulo, y) {
    doc.fontSize(12)
       .fillColor('#003366')
       .font('Helvetica-Bold')
       .text(titulo, this.margin, y);
    
    // Línea debajo del título
    doc.moveTo(this.margin, y + 15)
       .lineTo(this.pageWidth - this.margin, y + 15)
       .stroke('#003366');

    return y + 25;
  }

  /**
   * Agregar tabla de información
   */
  agregarTablaInfo(doc, datos, startY) {
    let currentY = startY;
    const lineHeight = 20;

    datos.forEach(([etiqueta, valor]) => {
      // Verificar si necesitamos una nueva página
      if (currentY > this.pageHeight - 100) {
        doc.addPage();
        currentY = this.margin;
      }

      doc.fontSize(10)
         .fillColor('#003366')
         .font('Helvetica-Bold')
         .text(etiqueta, this.margin, currentY, { width: 150 });

      doc.fontSize(10)
         .fillColor('#000000')
         .font('Helvetica')
         .text(valor || 'No especificado', this.margin + 160, currentY, { 
           width: this.contentWidth - 160 
         });

      currentY += lineHeight;
    });

    return currentY;
  }

  /**
   * Agregar sección de firmas
   */
  agregarSeccionFirmas(doc, tramite, startY, soloAprobadores = false) {
    let currentY = startY + 30;

    // Verificar si necesitamos nueva página
    if (currentY > this.pageHeight - 200) {
      doc.addPage();
      currentY = this.margin + 50;
    }

    this.agregarSeccion(doc, 'FIRMAS Y AUTORIZACIONES', currentY);
    currentY += 30;

    // Obtener firmas relevantes del flujo de aprobación
    const firmasRelevantes = soloAprobadores 
      ? tramite.flujoAprobacion.filter(flujo => 
          ['aprobacion', 'rechazo'].includes(flujo.accion) && flujo.firmaDigital
        )
      : tramite.flujoAprobacion.filter(flujo => flujo.firmaDigital);

    if (firmasRelevantes.length === 0) {
      doc.fontSize(10)
         .fillColor('#666666')
         .font('Helvetica')
         .text('Documento generado electrónicamente sin firmas manuscritas.',
               this.margin, currentY);
      currentY += 20;
    } else {
      firmasRelevantes.forEach((firma, index) => {
        // Área de firma (simulada)
        const firmaWidth = 200;
        const firmaHeight = 60;
        
        doc.rect(this.margin, currentY, firmaWidth, firmaHeight)
           .stroke('#CCCCCC');

        doc.fontSize(8)
           .fillColor('#666666')
           .text('FIRMA ELECTRÓNICA', this.margin + 10, currentY + 10)
           .text(`Hash: ${firma.firmaDigital?.substring(0, 16)}...`, 
                 this.margin + 10, currentY + 25)
           .text(`Fecha: ${moment(firma.fecha).format('DD/MM/YYYY HH:mm')}`, 
                 this.margin + 10, currentY + 40);

        // Información del firmante
        doc.fontSize(10)
           .fillColor('#000000')
           .font('Helvetica-Bold')
           .text('USUARIO AUTORIZADO', this.margin + firmaWidth + 20, currentY + 10);

        doc.fontSize(9)
           .font('Helvetica')
           .text(`${firma.usuario?.nombre || 'Usuario'} ${firma.usuario?.apellidos || ''}`,
                 this.margin + firmaWidth + 20, currentY + 25)
           .text(`Rol: ${this.formatearRol(firma.rol)}`,
                 this.margin + firmaWidth + 20, currentY + 40);

        currentY += 80;
      });
    }

    return currentY;
  }

  /**
   * Agregar marca de agua
   */
  agregarMarcaDeAgua(doc) {
    // Guardar estado actual
    doc.save();

    // Configurar transparencia y rotación
    doc.opacity(0.1)
       .fontSize(60)
       .fillColor('#003366')
       .font('Helvetica-Bold');

    // Rotar y posicionar marca de agua
    doc.rotate(45, { origin: [this.pageWidth / 2, this.pageHeight / 2] })
       .text('SiGeDiT-ITP\nOFICIAL', 
             this.pageWidth / 2 - 150, 
             this.pageHeight / 2 - 50, {
               align: 'center'
             });

    // Restaurar estado
    doc.restore();
  }

  /**
   * Generar pie de página
   */
  generarPieDePagina(doc, tramite) {
    const footerY = this.pageHeight - 80;

    // Línea separadora
    doc.moveTo(this.margin, footerY)
       .lineTo(this.pageWidth - this.margin, footerY)
       .stroke('#CCCCCC');

    // Información del documento
    doc.fontSize(8)
       .fillColor('#666666')
       .font('Helvetica')
       .text(`Documento generado automáticamente por SiGeDiT-ITP`, 
             this.margin, footerY + 10)
       .text(`Fecha de generación: ${moment().format('DD/MM/YYYY HH:mm:ss')}`, 
             this.margin, footerY + 25)
       .text(`Folio: ${tramite.folio} | Verificación: https://sigedit.tecnm.mx/verify/${tramite.folio}`, 
             this.margin, footerY + 40);

    // Número de página
    const pageNumber = doc._pageBuffer.length;
    doc.text(`Página ${pageNumber}`, 
             this.pageWidth - this.margin - 50, footerY + 25);
  }

  /**
   * Métodos de formateo
   */
  formatearTipoTramite(tipo) {
    const tipos = {
      solicitud_permiso: 'Solicitud de Permiso',
      cambio_horario: 'Cambio de Horario',
      material_didactico: 'Solicitud de Material Didáctico',
      comision_academica: 'Comisión Académica',
      solicitud_vacaciones: 'Solicitud de Vacaciones',
      justificante_medico: 'Justificante Médico',
      permiso_economico: 'Permiso Económico',
      solicitud_capacitacion: 'Solicitud de Capacitación',
      cambio_adscripcion: 'Cambio de Adscripción',
      licencia_sin_goce: 'Licencia sin Goce de Sueldo',
      licencia_con_goce: 'Licencia con Goce de Sueldo',
      solicitud_sabatico: 'Solicitud de Año Sabático',
      proyecto_investigacion: 'Proyecto de Investigación',
      solicitud_recursos: 'Solicitud de Recursos',
      reporte_actividades: 'Reporte de Actividades',
      evaluacion_docente: 'Evaluación Docente'
    };
    return tipos[tipo] || tipo.replace(/_/g, ' ').toUpperCase();
  }

  formatearRol(rol) {
    const roles = {
      docente: 'Docente',
      jefe_departamento: 'Jefe de Departamento',
      directivo: 'Directivo',
      administrador: 'Administrador del Sistema'
    };
    return roles[rol] || rol;
  }

  formatearEstado(estado) {
    const estados = {
      borrador: 'Borrador',
      enviado: 'Enviado',
      en_revision: 'En Revisión',
      requiere_cambios: 'Requiere Cambios',
      aprobado: 'Aprobado',
      rechazado: 'Rechazado',
      cancelado: 'Cancelado'
    };
    return estados[estado] || estado;
  }

  formatearPrioridad(prioridad) {
    const prioridades = {
      baja: 'Baja',
      normal: 'Normal',
      alta: 'Alta',
      urgente: 'Urgente'
    };
    return prioridades[prioridad] || prioridad;
  }

  formatearCampo(campo) {
    return campo.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) + ':';
  }

  formatearValor(valor) {
    if (typeof valor === 'boolean') {
      return valor ? 'Sí' : 'No';
    }
    if (Array.isArray(valor)) {
      return valor.join(', ');
    }
    if (typeof valor === 'object' && valor !== null) {
      return JSON.stringify(valor, null, 2);
    }
    return String(valor || 'No especificado');
  }

  formatearTamaño(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  capitalizarTipo(tipo) {
    return tipo.charAt(0).toUpperCase() + tipo.slice(1);
  }
}

module.exports = new PDFGenerator();