# README - SiGeDiT-ITP
## Sistema de Gestión Digital de Trámites del Instituto Tecnológico de Puebla

[![Node.js](https://img.shields.io/badge/Node.js-18.x-green.svg)](https://nodejs.org/)
[![React Native](https://img.shields.io/badge/React%20Native-0.72-blue.svg)](https://reactnative.dev/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-green.svg)](https://www.mongodb.com/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## 📋 Descripción

SiGeDiT-ITP es una aplicación móvil y web desarrollada para digitalizar y optimizar los procesos administrativos del Instituto Tecnológico de Puebla, eliminando el uso de papel y mejorando la eficiencia en la gestión de trámites internos.

### ✨ Características Principales

- **📱 Multiplataforma**: Aplicación nativa para iOS, Android y Web
- **🔐 Seguridad Avanzada**: Autenticación JWT, RBAC y firmas digitales
- **📄 Gestión Documental**: Generación automática de PDFs con firmas digitales
- **🔔 Notificaciones**: Sistema de alertas push y email en tiempo real
- **📊 Reportes**: Dashboard y métricas para análisis de performance
- **🌐 API RESTful**: Backend robusto con documentación completa
- **♿ Accesibilidad**: Interfaz intuitiva y accesible para todos los usuarios

---

## 🚀 Tecnologías

### Frontend
- **React Native** 0.72.x con Expo
- **Redux Toolkit** para manejo de estado
- **React Navigation** para navegación
- **React Hook Form** para formularios
- **Expo Notifications** para push notifications

### Backend
- **Node.js** 18.x con Express.js
- **MongoDB Atlas** como base de datos
- **JWT** para autenticación
- **Multer** para uploads de archivos
- **PDFKit** para generación de documentos
- **Helmet** para seguridad

### DevOps & Deployment
- **PM2** para gestión de procesos
- **Nginx** como proxy reverso
- **Let's Encrypt** para certificados SSL
---

## 📁 Estructura del Proyecto

```
gestion-interna/
├── backend/                    # Servidor Node.js
│   ├── src/
│   │   ├── models/            # Modelos de MongoDB
│   │   ├── routes/            # Rutas de la API
│   │   ├── middleware/        # Middleware de autenticación
│   │   ├── utils/             # Utilidades y helpers
│   │   └── config/            # Configuración de BD
│   ├── uploads/               # Archivos subidos
│   └── server.js              # Punto de entrada
├── frontend/                   # Aplicación React Native
│   ├── src/
│   │   ├── components/        # Componentes reutilizables
│   │   ├── screens/           # Pantallas de la app
│   │   ├── navigation/        # Configuración de navegación
│   │   ├── services/          # Servicios API
│   │   ├── context/           # Context providers
│   │   └── constants/         # Constantes y configuración
│   ├── assets/                # Imágenes, iconos, fuentes
│   └── App.js                 # Componente principal
├── docs/                       # Documentación
│   ├── api.md                 # Documentación de API
│   ├── deployment.md          # Guía de despliegue
│   └── manual-usuario.md      # Manual de usuario
├── .env.example               # Variables de entorno ejemplo
├── .gitignore                 # Archivos ignorados por Git
└── README.md                  # Este archivo
```

---

## ⚙️ Instalación

### Prerrequisitos

- **Node.js** 18.x o superior
- **MongoDB Atlas** cuenta configurada
- **Expo CLI** para desarrollo móvil
- **Git** para control de versiones

### 1. Clonar el repositorio

```bash
git clone https://github.com/tu-usuario/gestion-interna.git
cd gestion-interna
```

### 2. Configurar Backend

```bash
# Navegar al directorio backend
cd backend

# Instalar dependencias
npm install

# Crear archivo de configuración
cp ../.env.example .env

# Configurar variables de entorno (ver sección siguiente)
nano .env
```

### 3. Configurar Frontend

```bash
# Navegar al directorio frontend
cd ../frontend

# Instalar dependencias
npm install

# Instalar Expo CLI globalmente (si no está instalado)
npm install -g expo-cli
```

### 4. Variables de Entorno

Crear archivo `.env` en el directorio `backend/` con las siguientes variables:

```bash
# Base de datos
MONGO_URI=mongodb+srv://usuario:password@cluster.mongodb.net/sigedit-itp

# JWT
JWT_SECRET=tu_clave_secreta_muy_segura_de_64_caracteres_minimo
JWT_EXPIRES_IN=24h

# Servidor
PORT=3001
NODE_ENV=development

# Frontend URLs
FRONTEND_URL=http://localhost:19006
ADMIN_URL=http://localhost:19006

# Email (opcional para desarrollo)
EMAIL_SERVICE=smtp
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=tu-email@gmail.com
EMAIL_PASSWORD=tu-password-de-aplicacion

# Expo Push Notifications (opcional)
EXPO_ACCESS_TOKEN=tu_expo_access_token
```

---

## 🏃‍♂️ Ejecutar en Desarrollo

### Iniciar Backend

```bash
cd backend
npm run dev
```

El servidor estará disponible en `http://localhost:3001`

### Iniciar Frontend

```bash
cd frontend
expo start
```

Esto abrirá Expo DevTools en tu navegador. Desde ahí puedes:
- Escanear el código QR con la app Expo Go (móvil)
- Presionar `w` para abrir en navegador web
- Presionar `i` para iOS Simulator
- Presionar `a` para Android Emulator

---

## 🧪 Pruebas

### Backend

```bash
cd backend
npm test                    # Ejecutar todas las pruebas
npm run test:watch          # Modo watch
npm run test:coverage       # Con cobertura de código
```

### Frontend

```bash
cd frontend
npm test                    # Ejecutar pruebas de componentes
npm run test:e2e           # Pruebas end-to-end
```

---

## 📦 Construir para Producción

### Backend

```bash
cd backend
npm run build              # Optimizar para producción
npm run start:prod         # Ejecutar en modo producción
```

### Frontend

#### Web
```bash
cd frontend
expo build:web             # Construir versión web
```

#### Android
```bash
expo build:android         # APK para Google Play Store
# o
expo build:android -t apk  # APK para instalación directa
```

#### iOS
```bash
expo build:ios             # IPA para App Store
```

---

## 🚀 Despliegue

---

*Construido con ❤️ para la comunidad educativa del Instituto Tecnológico de Puebla*