# SiGeDiT-ITP: Documentación de la API

## Autenticación

Todas las rutas (excepto `/auth/login`, `/auth/register`, y `/health`) requieren autenticación mediante JWT token.

**Header requerido:**
```
Authorization: Bearer <token>
```

## Endpoints Principales

### 🔐 Autenticación (`/api/auth`)

#### POST `/auth/login`
Iniciar sesión en el sistema.

**Body:**
```json
{
  "numeroEmpleado": "12345",
  "password": "password123",
  "recordarme": false
}
```

**Respuesta exitosa:**
```json
{
  "mensaje": "Inicio de sesión exitoso",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "usuario": {
    "_id": "64f...",
    "numeroEmpleado": "12345",
    "email": "usuario@tecnm.mx",
    "nombre": "Juan",
    "apellidos": "Pérez García",
    "departamento": "Sistemas Computacionales",
    "rol": "docente",
    "nombreCompleto": "Juan Pérez García"
  },
  "sesion": {
    "id": "64f...",
    "expiraEn": "2024-01-15T12:00:00.000Z",
    "recordarme": false
  }
}
```

#### POST `/auth/logout`
Cerrar sesión actual.

#### GET `/auth/verify-token`
Verificar validez del token actual.

#### POST `/auth/refresh-token`
Refrescar token de acceso.

### 👥 Usuarios (`/api/users`)

#### GET `/users/me`
Obtener perfil del usuario autenticado.

#### PUT `/users/me`
Actualizar perfil del usuario autenticado.

**Body:**
```json
{
  "nombre": "Juan Carlos",
  "apellidos": "Pérez García",
  "email": "juan.perez@tecnm.mx",
  "configuracion": {
    "notificacionesEmail": true,
    "notificacionesPush": true,
    "idioma": "es"
  }
}
```

#### POST `/users/me/change-password`
Cambiar contraseña del usuario autenticado.

**Body:**
```json
{
  "passwordActual": "password123",
  "passwordNueva": "newPassword456",
  "confirmPassword": "newPassword456"
}
```

#### POST `/users/me/upload-signature`
Subir firma digital del usuario.

**Content-Type:** `multipart/form-data`
**Campo:** `firma` (archivo de imagen)

#### GET `/users` 🔒 *Solo administradores y directivos*
Listar usuarios con paginación y filtros.

**Query Parameters:**
- `page`: Número de página (default: 1)
- `limit`: Elementos por página (default: 20, max: 100)
- `search`: Búsqueda por nombre, apellidos, email o número de empleado
- `departamento`: Filtrar por departamento
- `rol`: Filtrar por rol
- `activo`: Filtrar por estado (true/false)

#### GET `/users/:id` 🔒 *Solo administradores y directivos*
Obtener usuario específico con estadísticas.

#### PUT `/users/:id` 🔒 *Solo administradores*
Actualizar usuario específico.

#### DELETE `/users/:id` 🔒 *Solo administradores*
Desactivar usuario (soft delete).

### 📋 Trámites (`/api/tramites`)

#### GET `/tramites`
Listar trámites según rol y permisos del usuario.

**Query Parameters:**
- `page`: Número de página
- `limit`: Elementos por página
- `estado`: Filtrar por estado
- `tipoTramite`: Filtrar por tipo
- `search`: Búsqueda en título y descripción
- `fechaInicio`: Filtrar desde fecha (YYYY-MM-DD)
- `fechaFin`: Filtrar hasta fecha (YYYY-MM-DD)

#### POST `/tramites`
Crear nuevo trámite.

**Body:**
```json
{
  "tipoTramite": "solicitud_permiso",
  "titulo": "Solicitud de permiso por asuntos personales",
  "descripcion": "Necesito ausentarme por motivos médicos",
  "prioridad": "normal",
  "fechaInicio": "2024-01-20",
  "fechaFin": "2024-01-22",
  "datos": {
    "motivoPermiso": "Cita médica especializada",
    "tipoPermiso": "con_goce_sueldo",
    "horasPermiso": 16,
    "suplente": "María González"
  }
}
```

#### GET `/tramites/:id`
Obtener trámite específico con historial.

#### PUT `/tramites/:id`
Actualizar trámite (solo si está en borrador).

#### DELETE `/tramites/:id`
Eliminar trámite (solo si está en borrador).

#### POST `/tramites/:id/submit`
Enviar trámite para revisión.

#### POST `/tramites/:id/approve`
Aprobar trámite (requiere permisos de aprobación).

**Body:**
```json
{
  "comentarios": "Aprobado conforme a los lineamientos institucionales",
  "firmaDigital": "hash_de_firma"
}
```

#### POST `/tramites/:id/reject`
Rechazar trámite.

**Body:**
```json
{
  "comentarios": "Faltan documentos de respaldo",
  "firmaDigital": "hash_de_firma"
}
```

#### POST `/tramites/:id/request-changes`
Solicitar cambios en el trámite.

#### POST `/tramites/:id/upload-documents`
Subir documentos adjuntos.

**Content-Type:** `multipart/form-data`
**Campo:** `documentos` (múltiples archivos)

#### GET `/tramites/:id/pdf/:tipo`
Descargar PDF oficial del trámite.

**Tipos disponibles:** `solicitud`, `aprobacion`, `rechazo`

### 🔔 Notificaciones (`/api/notifications`)

#### GET `/notifications`
Obtener notificaciones del usuario.

**Query Parameters:**
- `page`: Número de página
- `limit`: Elementos por página
- `leidas`: Filtrar por estado de lectura (true/false)
- `tipo`: Filtrar por tipo de notificación

#### PUT `/notifications/:id/read`
Marcar notificación como leída.

#### PUT `/notifications/read-all`
Marcar todas las notificaciones como leídas.

#### GET `/notifications/unread-count`
Obtener contador de notificaciones no leídas.

### 📊 Reportes (`/api/reports`)

#### GET `/reports/dashboard`
Obtener datos para dashboard según rol del usuario.

#### GET `/reports/tramites-by-estado`
Reporte de trámites por estado.

#### GET `/reports/tramites-by-tipo`
Reporte de trámites por tipo.

#### GET `/reports/tramites-by-departamento` 🔒 *Solo directivos y administradores*
Reporte de trámites por departamento.

#### GET `/reports/usuarios-activos` 🔒 *Solo administradores*
Reporte de usuarios activos.

#### POST `/reports/export` 🔒 *Según permisos*
Exportar reporte en formato Excel/PDF.

**Body:**
```json
{
  "tipoReporte": "tramites_por_estado",
  "formato": "excel", // "excel" | "pdf"
  "filtros": {
    "fechaInicio": "2024-01-01",
    "fechaFin": "2024-01-31",
    "departamento": "Sistemas Computacionales"
  }
}
```

## Estados de Trámites

| Estado | Descripción |
|--------|-------------|
| `borrador` | Trámite creado pero no enviado |
| `enviado` | Trámite enviado para revisión |
| `en_revision` | En proceso de revisión |
| `requiere_cambios` | Necesita modificaciones |
| `aprobado` | Trámite aprobado |
| `rechazado` | Trámite rechazado |
| `cancelado` | Trámite cancelado por el solicitante |

## Tipos de Trámites

| Tipo | Descripción |
|------|-------------|
| `solicitud_permiso` | Solicitud de Permiso |
| `cambio_horario` | Cambio de Horario |
| `material_didactico` | Solicitud de Material Didáctico |
| `comision_academica` | Comisión Académica |
| `solicitud_vacaciones` | Solicitud de Vacaciones |
| `justificante_medico` | Justificante Médico |
| `permiso_economico` | Permiso Económico |
| `solicitud_capacitacion` | Solicitud de Capacitación |
| `cambio_adscripcion` | Cambio de Adscripción |
| `licencia_sin_goce` | Licencia sin Goce de Sueldo |
| `licencia_con_goce` | Licencia con Goce de Sueldo |
| `solicitud_sabatico` | Solicitud de Año Sabático |
| `proyecto_investigacion` | Proyecto de Investigación |
| `solicitud_recursos` | Solicitud de Recursos |
| `reporte_actividades` | Reporte de Actividades |
| `evaluacion_docente` | Evaluación Docente |

## Roles y Permisos

### 👨‍🏫 Docente
- Crear trámites personales
- Ver sus propios trámites
- Editar trámites en borrador
- Eliminar trámites en borrador

### 👨‍💼 Jefe de Departamento
- Todos los permisos de docente
- Aprobar/rechazar trámites de su departamento
- Ver trámites de su departamento
- Generar reportes departamentales

### 🏛️ Directivo
- Todos los permisos de jefe de departamento
- Aprobar trámites institucionales
- Ver todos los trámites
- Generar reportes institucionales

### ⚙️ Administrador
- Gestión completa de usuarios
- Gestión del sistema
- Ver todos los trámites
- Generar todos los reportes
- Configurar flujos de trabajo
- Auditoría completa

## Códigos de Error Comunes

| Código | Descripción |
|--------|-------------|
| `NO_TOKEN` | Token de acceso requerido |
| `INVALID_TOKEN` | Token inválido |
| `TOKEN_EXPIRED` | Token expirado |
| `USER_NOT_FOUND` | Usuario no encontrado |
| `ACCOUNT_DISABLED` | Cuenta desactivada |
| `ACCOUNT_LOCKED` | Cuenta bloqueada temporalmente |
| `INVALID_CREDENTIALS` | Credenciales inválidas |
| `INSUFFICIENT_PERMISSIONS` | Permisos insuficientes |
| `VALIDATION_ERROR` | Errores de validación |
| `DUPLICATE_KEY_ERROR` | Datos duplicados |
| `RESOURCE_NOT_FOUND` | Recurso no encontrado |
| `FILE_TOO_LARGE` | Archivo demasiado grande |
| `INVALID_FILE_TYPE` | Tipo de archivo no permitido |

## Límites y Restricciones

- **Tamaño máximo de archivo:** 10MB
- **Tipos de archivo permitidos:** PDF, DOC, DOCX, XLS, XLSX, JPG, PNG, GIF
- **Máximo archivos por trámite:** 5
- **Rate limiting:** 100 requests por IP cada 15 minutos
- **Longitud máxima de título:** 200 caracteres
- **Longitud máxima de descripción:** 1000 caracteres
- **Longitud máxima de comentarios:** 500 caracteres

## Webhooks (Próximamente)

El sistema permitirá configurar webhooks para notificar eventos importantes:

- Trámite enviado
- Trámite aprobado
- Trámite rechazado
- Usuario creado
- Sesión expirada

---

**Instituto Tecnológico de Puebla**  
*Documentación de API - SiGeDiT-ITP v1.0.0*