// Archivo principal de exportación de modelos
// Centraliza la importación de todos los modelos de la aplicación

const Usuario = require('./Usuario');
const Tramite = require('./Tramite');
const Notificacion = require('./Notificacion');
const Sesion = require('./Sesion');

module.exports = {
  Usuario,
  Tramite,
  Notificacion,
  Sesion
};