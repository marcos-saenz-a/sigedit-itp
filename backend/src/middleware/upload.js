const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const { AppError } = require('./errorHandler');

// Configuración de almacenamiento
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Crear carpetas dinámicamente según el tipo de documento
    let uploadPath = 'uploads/';
    
    if (req.baseUrl.includes('/tramites')) {
      uploadPath += 'tramites/';
    } else if (req.baseUrl.includes('/users')) {
      uploadPath += 'usuarios/';
    } else {
      uploadPath += 'otros/';
    }
    
    // Crear el directorio si no existe
    const fs = require('fs');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    
    cb(null, uploadPath);
  },
  
  filename: (req, file, cb) => {
    // Generar nombre único para evitar conflictos
    const uniqueSuffix = crypto.randomBytes(6).toString('hex');
    const timestamp = Date.now();
    const extension = path.extname(file.originalname);
    const name = path.basename(file.originalname, extension);
    
    const filename = `${name}-${timestamp}-${uniqueSuffix}${extension}`;
    cb(null, filename);
  }
});

// Filtro para tipos de archivo permitidos
const fileFilter = (req, file, cb) => {
  // Tipos MIME permitidos
  const allowedMimes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif'
  ];
  
  // Extensiones permitidas (validación adicional)
  const allowedExtensions = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.jpg', '.jpeg', '.png', '.gif'];
  const fileExtension = path.extname(file.originalname).toLowerCase();
  
  if (allowedMimes.includes(file.mimetype) && allowedExtensions.includes(fileExtension)) {
    cb(null, true);
  } else {
    cb(new AppError(
      `Tipo de archivo no permitido: ${file.mimetype}. Tipos permitidos: PDF, Word, Excel, Imágenes (JPG, PNG, GIF)`,
      400,
      'INVALID_FILE_TYPE'
    ), false);
  }
};

// Configuración principal de multer
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB máximo
    files: 5 // Máximo 5 archivos por request
  }
});

// Middleware específicos para diferentes tipos de upload

/**
 * Upload para documentos de trámites
 */
const uploadTramiteDocuments = upload.array('documentos', 5);

/**
 * Upload para imagen de firma de usuario
 */
const uploadUserSignature = upload.single('firma');

/**
 * Upload para foto de perfil
 */
const uploadProfileImage = upload.single('foto');

/**
 * Upload múltiple genérico
 */
const uploadMultiple = upload.array('archivos', 10);

/**
 * Middleware para procesar archivos después del upload
 */
const processUploadedFiles = (req, res, next) => {
  if (req.files && req.files.length > 0) {
    req.uploadedFiles = req.files.map(file => ({
      nombre: file.filename,
      nombreOriginal: file.originalname,
      tipo: file.mimetype,
      tamaño: file.size,
      ruta: file.path,
      url: `/api/files/${path.basename(path.dirname(file.path))}/${file.filename}`
    }));
  } else if (req.file) {
    req.uploadedFile = {
      nombre: req.file.filename,
      nombreOriginal: req.file.originalname,
      tipo: req.file.mimetype,
      tamaño: req.file.size,
      ruta: req.file.path,
      url: `/api/files/${path.basename(path.dirname(req.file.path))}/${req.file.filename}`
    };
  }
  
  next();
};

/**
 * Middleware para validar tamaño total de archivos
 */
const validateTotalSize = (maxTotalSize = 50 * 1024 * 1024) => { // 50MB por defecto
  return (req, res, next) => {
    if (req.files) {
      const totalSize = req.files.reduce((total, file) => total + file.size, 0);
      
      if (totalSize > maxTotalSize) {
        return next(new AppError(
          `El tamaño total de archivos excede el límite permitido (${maxTotalSize / 1024 / 1024}MB)`,
          413,
          'TOTAL_SIZE_EXCEEDED'
        ));
      }
    }
    
    next();
  };
};

/**
 * Middleware para limpiar archivos temporales en caso de error
 */
const cleanupOnError = (error, req, res, next) => {
  const fs = require('fs');
  
  // Limpiar archivos subidos si hay error
  if (req.files) {
    req.files.forEach(file => {
      fs.unlink(file.path, (err) => {
        if (err) console.error('Error eliminando archivo temporal:', err);
      });
    });
  } else if (req.file) {
    fs.unlink(req.file.path, (err) => {
      if (err) console.error('Error eliminando archivo temporal:', err);
    });
  }
  
  next(error);
};

/**
 * Función para eliminar archivo del sistema
 */
const deleteFile = async (filePath) => {
  const fs = require('fs').promises;
  
  try {
    await fs.unlink(filePath);
    console.log(`Archivo eliminado: ${filePath}`);
    return true;
  } catch (error) {
    console.error(`Error eliminando archivo ${filePath}:`, error);
    return false;
  }
};

/**
 * Función para validar si un archivo existe
 */
const fileExists = async (filePath) => {
  const fs = require('fs').promises;
  
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
};

module.exports = {
  upload,
  uploadTramiteDocuments,
  uploadUserSignature,
  uploadProfileImage,
  uploadMultiple,
  processUploadedFiles,
  validateTotalSize,
  cleanupOnError,
  deleteFile,
  fileExists
};