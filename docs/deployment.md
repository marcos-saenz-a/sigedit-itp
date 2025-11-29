# Guía de Despliegue Seguro - SiGeDiT-ITP

## 📋 Índice

1. [Preparación del Entorno](#preparacion-del-entorno)
2. [Configuración de MongoDB Atlas](#configuracion-de-mongodb-atlas)
3. [Configuración del Servidor Backend](#configuracion-del-servidor-backend)
4. [Configuración del Frontend](#configuracion-del-frontend)
5. [Configuración de Seguridad](#configuracion-de-seguridad)
6. [Monitoreo y Logs](#monitoreo-y-logs)
7. [Backup y Recuperación](#backup-y-recuperacion)
8. [Mantenimiento](#mantenimiento)

## 🚀 Preparación del Entorno

### Requisitos del Servidor

**Especificaciones Mínimas:**
- **CPU:** 2 vCPUs
- **RAM:** 4GB
- **Almacenamiento:** 50GB SSD
- **Ancho de banda:** 100 Mbps
- **OS:** Ubuntu 20.04 LTS o CentOS 8

**Especificaciones Recomendadas para Producción:**
- **CPU:** 4 vCPUs
- **RAM:** 8GB
- **Almacenamiento:** 100GB SSD NVMe
- **Ancho de banda:** 1 Gbps
- **OS:** Ubuntu 22.04 LTS

### Instalación de Dependencias

```bash
# Actualizar sistema
sudo apt update && sudo apt upgrade -y

# Instalar Node.js 18.x
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Instalar PM2 para gestión de procesos
sudo npm install -g pm2

# Instalar Nginx
sudo apt install nginx -y

# Instalar certbot para SSL
sudo apt install certbot python3-certbot-nginx -y

# Crear usuario para la aplicación
sudo adduser --system --group sigedit
sudo usermod -aG www-data sigedit
```

## 🗄️ Configuración de MongoDB Atlas

### 1. Crear Cluster en MongoDB Atlas

1. Ir a [MongoDB Atlas](https://cloud.mongodb.com/)
2. Crear nueva cuenta o iniciar sesión
3. Crear nuevo proyecto: "SiGeDiT-ITP-Produccion"
4. Crear cluster:
   - **Tier:** M10 (Recomendado para producción)
   - **Región:** Closest to your server
   - **Cluster Name:** sigedit-prod

### 2. Configuración de Seguridad

#### Network Access (IP Whitelisting)
```bash
# Agregar solo las IPs del servidor
# ⚠️ NUNCA usar 0.0.0.0/0 en producción

# Obtener IP pública del servidor
curl ifconfig.me

# Agregar esta IP en Atlas > Network Access
```

#### Database Access (Usuarios)
```javascript
// Crear usuario dedicado con privilegios mínimos
{
  "username": "sigedit_app",
  "password": "GENERAR_PASSWORD_SEGURO_32_CHARS",
  "database": "sigedit-itp",
  "roles": [
    {
      "role": "readWrite",
      "db": "sigedit-itp"
    }
  ]
}
```

### 3. Connection String
```bash
# Formato de conexión
mongodb+srv://sigedit_app:PASSWORD@sigedit-prod.xxxxx.mongodb.net/sigedit-itp?retryWrites=true&w=majority&ssl=true
```

### 4. Configuración de Índices (Optimización)

```javascript
// Conectar a MongoDB y ejecutar estos comandos para optimizar

// Índices para colección usuarios
db.usuarios.createIndex({ "numeroEmpleado": 1 }, { unique: true })
db.usuarios.createIndex({ "email": 1 }, { unique: true })
db.usuarios.createIndex({ "departamento": 1, "activo": 1 })

// Índices para colección tramites
db.tramites.createIndex({ "folio": 1 }, { unique: true })
db.tramites.createIndex({ "solicitante": 1, "estado": 1 })
db.tramites.createIndex({ "estado": 1, "createdAt": -1 })
db.tramites.createIndex({ "tipoTramite": 1, "createdAt": -1 })
db.tramites.createIndex({ "asignadoA": 1, "estado": 1 })

// Índices para colección notificaciones
db.notificaciones.createIndex({ "usuario": 1, "canales.inApp.leida": 1 })
db.notificaciones.createIndex({ "estado": 1, "createdAt": -1 })

// Índices para colección sesiones
db.sesiones.createIndex({ "tokenHash": 1 }, { unique: true })
db.sesiones.createIndex({ "usuario": 1, "activa": 1 })
db.sesiones.createIndex({ "fechaExpiracion": 1 }, { expireAfterSeconds: 0 })
```

## ⚙️ Configuración del Servidor Backend

### 1. Desplegar Código

```bash
# Cambiar al usuario de la aplicación
sudo su - sigedit

# Clonar repositorio
git clone https://github.com/tu-usuario/sigedit-itp.git
cd sigedit-itp/backend

# Instalar dependencias de producción
npm ci --only=production

# Crear directorios necesarios
mkdir -p uploads/tramites uploads/usuarios logs
chmod 755 uploads logs
```

### 2. Configuración de Variables de Entorno

```bash
# Crear archivo de configuración de producción
sudo nano /opt/sigedit/.env.production
```

```bash
# ===== CONFIGURACIÓN DE PRODUCCIÓN =====

# Base de datos
MONGO_URI=mongodb+srv://sigedit_app:PASSWORD_SEGURO@sigedit-prod.xxxxx.mongodb.net/sigedit-itp?retryWrites=true&w=majority&ssl=true

# JWT (Generar clave de 64 caracteres)
JWT_SECRET=GENERAR_CLAVE_ALEATORIA_MUY_SEGURA_DE_64_CARACTERES_MINIMO
JWT_EXPIRES_IN=24h

# Servidor
PORT=3001
NODE_ENV=production

# URLs del frontend
FRONTEND_URL=https://tramites.tecnm-puebla.mx
ADMIN_URL=https://admin.tramites.tecnm-puebla.mx

# AWS S3 (opcional)
AWS_ACCESS_KEY_ID=TU_ACCESS_KEY
AWS_SECRET_ACCESS_KEY=TU_SECRET_KEY
AWS_S3_BUCKET_NAME=sigedit-documents-prod
AWS_REGION=us-east-1

# Email (configurar según tu proveedor)
EMAIL_SERVICE=smtp
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_SECURE=true
EMAIL_USER=sistema.tramites@tecnm.mx
EMAIL_PASSWORD=PASSWORD_APLICACION_GMAIL

# Expo Push Notifications
EXPO_ACCESS_TOKEN=TU_EXPO_ACCESS_TOKEN

# Configuración de seguridad
BCRYPT_SALT_ROUNDS=12
RATE_LIMIT_WINDOW_MS=900000  # 15 minutos
RATE_LIMIT_MAX_REQUESTS=100

# Logs
LOG_LEVEL=info
LOG_FILE=/opt/sigedit/logs/app.log
```

### 3. Configurar PM2

```bash
# Crear archivo de configuración PM2
nano ecosystem.config.js
```

```javascript
module.exports = {
  apps: [{
    name: 'sigedit-backend',
    script: 'server.js',
    cwd: '/opt/sigedit/backend',
    instances: 'max', // Usar todos los CPUs disponibles
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3001
    },
    env_file: '/opt/sigedit/.env.production',
    log_file: '/opt/sigedit/logs/pm2.log',
    error_file: '/opt/sigedit/logs/pm2-error.log',
    out_file: '/opt/sigedit/logs/pm2-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    max_memory_restart: '1G',
    node_args: '--max-old-space-size=1024',
    watch: false,
    ignore_watch: ['node_modules', 'logs', 'uploads'],
    restart_delay: 5000,
    max_restarts: 10,
    min_uptime: '10s'
  }]
}
```

```bash
# Iniciar aplicación con PM2
pm2 start ecosystem.config.js

# Guardar configuración PM2
pm2 save

# Configurar PM2 para iniciar automáticamente
pm2 startup
# Ejecutar el comando que aparece en pantalla

# Verificar estado
pm2 status
pm2 logs sigedit-backend
```

## 🌐 Configuración de Nginx

### 1. Configuración del Proxy Reverso

```bash
sudo nano /etc/nginx/sites-available/sigedit-itp
```

```nginx
# Configuración para Backend API
server {
    listen 80;
    server_name api.tramites.tecnm-puebla.mx;
    
    # Logs
    access_log /var/log/nginx/sigedit-api-access.log;
    error_log /var/log/nginx/sigedit-api-error.log;
    
    # Configuraciones de seguridad
    server_tokens off;
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload";
    
    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
    limit_req zone=api burst=20 nodelay;
    
    # Proxy configuration
    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_redirect off;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
        
        # Body size para uploads
        client_max_body_size 10M;
    }
    
    # Archivos estáticos (PDFs, uploads)
    location /api/files/ {
        alias /opt/sigedit/backend/uploads/;
        expires 1d;
        add_header Cache-Control "public, immutable";
        
        # Seguridad para archivos
        location ~* \.(php|pl|py|jsp|asp|sh|cgi)$ {
            deny all;
        }
    }
    
    # Health check
    location /health {
        proxy_pass http://localhost:3001/health;
        access_log off;
    }
}

# Configuración para Frontend (si se sirve desde el mismo servidor)
server {
    listen 80;
    server_name tramites.tecnm-puebla.mx;
    
    root /opt/sigedit/frontend/web-build;
    index index.html;
    
    access_log /var/log/nginx/sigedit-web-access.log;
    error_log /var/log/nginx/sigedit-web-error.log;
    
    # Configuraciones de seguridad
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    
    # Servir archivos estáticos
    location / {
        try_files $uri $uri/ /index.html;
        expires 1h;
        add_header Cache-Control "public";
    }
    
    # Assets con cache largo
    location /static/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

```bash
# Habilitar configuración
sudo ln -s /etc/nginx/sites-available/sigedit-itp /etc/nginx/sites-enabled/

# Probar configuración
sudo nginx -t

# Recargar Nginx
sudo systemctl reload nginx
```

### 2. Configurar SSL con Let's Encrypt

```bash
# Obtener certificados SSL
sudo certbot --nginx -d api.tramites.tecnm-puebla.mx
sudo certbot --nginx -d tramites.tecnm-puebla.mx

# Verificar renovación automática
sudo systemctl status certbot.timer
sudo certbot renew --dry-run
```

## 🔒 Configuración de Seguridad Avanzada

### 1. Firewall (UFW)

```bash
# Configurar firewall
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow ssh
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

### 2. Fail2Ban

```bash
# Instalar fail2ban
sudo apt install fail2ban -y

# Configurar para Nginx
sudo nano /etc/fail2ban/jail.local
```

```ini
[DEFAULT]
bantime = 3600
findtime = 600
maxretry = 5

[nginx-req-limit]
enabled = true
filter = nginx-req-limit
logpath = /var/log/nginx/sigedit-*-error.log
maxretry = 10

[nginx-noscript]
enabled = true
```

### 3. Monitoreo de Archivos (AIDE)

```bash
# Instalar AIDE para monitoreo de integridad
sudo apt install aide -y

# Configurar archivos críticos a monitorear
sudo nano /etc/aide/aide.conf.d/70_sigedit
```

```
# Monitorear archivos de la aplicación
/opt/sigedit/backend/server.js f+p+u+g+s+b+m+c+md5+sha256
/opt/sigedit/.env.production f+p+u+g+s+b+m+c+md5+sha256
/etc/nginx/sites-available/sigedit-itp f+p+u+g+s+b+m+c+md5+sha256
```

```bash
# Inicializar base de datos AIDE
sudo aide --init
sudo mv /var/lib/aide/aide.db.new /var/lib/aide/aide.db

# Crear cron para verificación diaria
echo "0 2 * * * root /usr/bin/aide --check" | sudo tee -a /etc/crontab
```

## 📊 Monitoreo y Logs

### 1. Configurar Logrotate

```bash
sudo nano /etc/logrotate.d/sigedit
```

```
/opt/sigedit/logs/*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 644 sigedit sigedit
    postrotate
        pm2 reload sigedit-backend
    endscript
}
```

### 2. Configurar Monitoring con PM2

```bash
# Instalar PM2 monitoring
pm2 install pm2-server-monit

# Configurar alertas básicas
pm2 set pm2-server-monit:monitor true
pm2 set pm2-server-monit:port 9615
```

### 3. Script de Verificación de Salud

```bash
nano /opt/sigedit/scripts/health-check.sh
```

```bash
#!/bin/bash
# Health check script para SiGeDiT-ITP

LOG_FILE="/opt/sigedit/logs/health-check.log"
API_URL="http://localhost:3001/health"
MONGO_CHECK="mongodb://localhost:27017"

# Función de logging
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >> $LOG_FILE
}

# Verificar API
check_api() {
    response=$(curl -s -o /dev/null -w "%{http_code}" $API_URL)
    if [ $response -eq 200 ]; then
        log "API: OK"
        return 0
    else
        log "API: ERROR - Response code: $response"
        return 1
    fi
}

# Verificar PM2
check_pm2() {
    status=$(pm2 jlist | jq '.[0].pm2_env.status' -r)
    if [ "$status" = "online" ]; then
        log "PM2: OK"
        return 0
    else
        log "PM2: ERROR - Status: $status"
        return 1
    fi
}

# Verificar espacio en disco
check_disk() {
    usage=$(df /opt/sigedit | tail -1 | awk '{print $5}' | sed 's/%//')
    if [ $usage -lt 80 ]; then
        log "DISK: OK - Usage: ${usage}%"
        return 0
    else
        log "DISK: WARNING - Usage: ${usage}%"
        return 1
    fi
}

# Ejecutar verificaciones
log "Starting health check"

api_status=0
pm2_status=0
disk_status=0

check_api || api_status=1
check_pm2 || pm2_status=1
check_disk || disk_status=1

# Enviar alerta si hay problemas
if [ $api_status -ne 0 ] || [ $pm2_status -ne 0 ] || [ $disk_status -ne 0 ]; then
    log "Health check failed"
    # Aquí puedes agregar notificaciones (email, Slack, etc.)
    exit 1
else
    log "Health check passed"
    exit 0
fi
```

```bash
# Hacer ejecutable
chmod +x /opt/sigedit/scripts/health-check.sh

# Programar verificación cada 5 minutos
echo "*/5 * * * * sigedit /opt/sigedit/scripts/health-check.sh" | sudo tee -a /etc/crontab
```

## 💾 Backup y Recuperación

### 1. Script de Backup de MongoDB

```bash
nano /opt/sigedit/scripts/backup-db.sh
```

```bash
#!/bin/bash
# Backup script para MongoDB Atlas

BACKUP_DIR="/opt/sigedit/backups"
DATE=$(date +%Y%m%d_%H%M%S)
MONGO_URI="TU_MONGO_URI_COMPLETO"

# Crear directorio de backup
mkdir -p $BACKUP_DIR

# Realizar backup
mongodump --uri="$MONGO_URI" --out="$BACKUP_DIR/backup_$DATE"

# Comprimir backup
cd $BACKUP_DIR
tar -czf "sigedit_backup_$DATE.tar.gz" "backup_$DATE"
rm -rf "backup_$DATE"

# Eliminar backups antiguos (más de 30 días)
find $BACKUP_DIR -name "*.tar.gz" -mtime +30 -delete

echo "Backup completado: sigedit_backup_$DATE.tar.gz"
```

```bash
# Programar backup diario a las 2 AM
echo "0 2 * * * sigedit /opt/sigedit/scripts/backup-db.sh" | sudo tee -a /etc/crontab
```

### 2. Script de Backup de Archivos

```bash
nano /opt/sigedit/scripts/backup-files.sh
```

```bash
#!/bin/bash
# Backup de archivos subidos y configuraciones

BACKUP_DIR="/opt/sigedit/backups/files"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p $BACKUP_DIR

# Backup de uploads
tar -czf "$BACKUP_DIR/uploads_$DATE.tar.gz" -C /opt/sigedit/backend uploads/

# Backup de configuraciones
tar -czf "$BACKUP_DIR/configs_$DATE.tar.gz" \
    /opt/sigedit/.env.production \
    /opt/sigedit/backend/ecosystem.config.js \
    /etc/nginx/sites-available/sigedit-itp

# Limpiar backups antiguos
find $BACKUP_DIR -name "*.tar.gz" -mtime +7 -delete

echo "File backup completado: $DATE"
```

## 🔄 Proceso de Actualización

### 1. Script de Actualización

```bash
nano /opt/sigedit/scripts/update.sh
```

```bash
#!/bin/bash
# Script de actualización para SiGeDiT-ITP

set -e

APP_DIR="/opt/sigedit"
BACKUP_DIR="$APP_DIR/backups/updates"
DATE=$(date +%Y%m%d_%H%M%S)

echo "Iniciando proceso de actualización..."

# 1. Crear backup antes de actualizar
echo "Creando backup de seguridad..."
mkdir -p $BACKUP_DIR
tar -czf "$BACKUP_DIR/pre_update_$DATE.tar.gz" -C $APP_DIR backend/

# 2. Detener aplicación
echo "Deteniendo aplicación..."
pm2 stop sigedit-backend

# 3. Actualizar código
echo "Actualizando código..."
cd $APP_DIR
git fetch origin
git checkout main
git pull origin main

# 4. Instalar dependencias
echo "Actualizando dependencias..."
cd backend
npm ci --only=production

# 5. Ejecutar migraciones (si las hay)
# npm run migrate

# 6. Reiniciar aplicación
echo "Reiniciando aplicación..."
pm2 start sigedit-backend

# 7. Verificar salud
echo "Verificando salud de la aplicación..."
sleep 10
if curl -f http://localhost:3001/health > /dev/null 2>&1; then
    echo "✅ Actualización completada exitosamente"
    pm2 save
else
    echo "❌ Error en la actualización. Restaurando backup..."
    pm2 stop sigedit-backend
    cd $APP_DIR
    tar -xzf "$BACKUP_DIR/pre_update_$DATE.tar.gz"
    pm2 start sigedit-backend
    exit 1
fi
```

## 📈 Optimizaciones de Rendimiento

### 1. Configuración de Redis (Cache)

```bash
# Instalar Redis
sudo apt install redis-server -y

# Configurar Redis para producción
sudo nano /etc/redis/redis.conf
```

```
# Configuraciones de seguridad
bind 127.0.0.1
requirepass PASSWORD_SEGURO_REDIS
maxmemory 256mb
maxmemory-policy allkeys-lru
```

### 2. Configuración de Nginx para Performance

```nginx
# Agregar al archivo de configuración de Nginx
http {
    # Optimizaciones de performance
    sendfile on;
    tcp_nopush on;
    tcp_nodelay on;
    keepalive_timeout 65;
    types_hash_max_size 2048;
    
    # Compresión
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types
        application/atom+xml
        application/javascript
        application/json
        application/ld+json
        application/manifest+json
        application/rss+xml
        application/vnd.geo+json
        application/vnd.ms-fontobject
        application/x-font-ttf
        application/x-web-app-manifest+json
        application/xhtml+xml
        application/xml
        font/opentype
        image/bmp
        image/svg+xml
        image/x-icon
        text/cache-manifest
        text/css
        text/plain
        text/vcard
        text/vnd.rim.location.xloc
        text/vtt
        text/x-component
        text/x-cross-domain-policy;
}
```

---

## ⚠️ Lista de Verificación de Seguridad

Antes de poner en producción, verificar:

- [ ] Variables de entorno configuradas correctamente
- [ ] MongoDB Atlas con IP whitelisting configurado
- [ ] Usuario de base de datos con permisos mínimos
- [ ] SSL/TLS configurado correctamente
- [ ] Firewall configurado (solo puertos necesarios abiertos)
- [ ] Fail2Ban configurado y funcionando
- [ ] Backups programados y funcionando
- [ ] Monitoreo y alertas configurados
- [ ] Logs rotando correctamente
- [ ] Rate limiting configurado
- [ ] Headers de seguridad configurados
- [ ] Archivos .env no committeados a git
- [ ] PM2 configurado para reinicio automático
- [ ] Health checks funcionando
- [ ] Script de actualización probado

---

**Instituto Tecnológico de Puebla**  
*Guía de Despliegue Seguro - SiGeDiT-ITP v1.0.0*