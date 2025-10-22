# Instrucciones de Desarrollo y Producción

## Scripts de NPM Disponibles

```bash
# Desarrollo
npm start                # Inicia el servidor en modo desarrollo
npm run dev             # Inicia con nodemon para auto-restart
npm run dev:watch       # Desarrollo con watch mode

# Testing
npm test                # Ejecuta todas las pruebas
npm run test:watch      # Pruebas en modo watch
npm run test:coverage   # Pruebas con reporte de cobertura

# Base de datos
npm run db:migrate      # Ejecuta las migraciones de base de datos
npm run db:seed         # Inserta datos de prueba

# Producción
npm run build           # Preparar para producción
npm run start:prod      # Iniciar en modo producción

# Utilidades
npm run lint            # Verificar código
npm run lint:fix        # Corregir errores de lint automáticamente
npm run api:test        # Ejecutar pruebas de API
npm run docs            # Generar documentación
```

## Configuración del Entorno

### 1. Variables de Entorno

Copia `.env.example` a `.env` y configura las variables:

```bash
cp .env.example .env
```

### 2. Base de Datos MySQL

```sql
-- Crear base de datos
CREATE DATABASE promogo_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Crear usuario (opcional)
CREATE USER 'promogo_user'@'localhost' IDENTIFIED BY 'tu_password_seguro';
GRANT ALL PRIVILEGES ON promogo_db.* TO 'promogo_user'@'localhost';
FLUSH PRIVILEGES;
```

### 3. Redis

Instalar y configurar Redis:

```bash
# Windows (usando Chocolatey)
choco install redis-64

# O descargar desde: https://github.com/microsoftarchive/redis/releases

# Iniciar servicio Redis
redis-server
```

### 4. Cloudinary

1. Crear cuenta en [Cloudinary](https://cloudinary.com/)
2. Obtener credenciales del dashboard
3. Configurar en `.env`:
   ```
   CLOUDINARY_CLOUD_NAME=tu_cloud_name
   CLOUDINARY_API_KEY=tu_api_key
   CLOUDINARY_API_SECRET=tu_api_secret
   ```

## Proceso de Desarrollo

### 1. Instalación Inicial

```bash
# Instalar dependencias
npm install

# Configurar base de datos
npm run db:migrate

# Insertar datos de prueba
npm run db:seed

# Verificar configuración
npm run api:test
```

### 2. Desarrollo Diario

```bash
# Iniciar servidor de desarrollo
npm run dev

# En otra terminal, ejecutar pruebas
npm run test:watch

# Verificar cobertura de código
npm run test:coverage
```

### 3. Antes de Hacer Commit

```bash
# Verificar lint
npm run lint

# Ejecutar todas las pruebas
npm test

# Probar API
npm run api:test
```

## Estructura de Testing

### Tipos de Pruebas

1. **Pruebas Unitarias**: Funciones individuales
2. **Pruebas de Integración**: Controladores y servicios
3. **Pruebas de API**: Endpoints completos
4. **Pruebas de Base de Datos**: Modelos y queries

### Ejecutar Pruebas Específicas

```bash
# Pruebas específicas por archivo
npm test -- --testPathPattern=user.test.js

# Pruebas por patrón de nombre
npm test -- --testNamePattern="should create user"

# Modo watch para desarrollo
npm run test:watch -- --testPathPattern=auth
```

## Deployment a Producción

### 1. Preparación

```bash
# Limpiar e instalar dependencias de producción
npm ci --only=production

# Ejecutar migraciones
NODE_ENV=production npm run db:migrate

# Verificar configuración
npm run build
```

### 2. Variables de Entorno de Producción

```env
NODE_ENV=production
PORT=3000
DB_HOST=tu_servidor_mysql
DB_NAME=promogo_prod
REDIS_URL=redis://tu_servidor_redis:6379
JWT_SECRET=un_secreto_muy_seguro_de_al_menos_64_caracteres
```

### 3. Servidor de Producción

```bash
# Usando PM2 (recomendado)
npm install -g pm2
pm2 start server.js --name "promogo-api"
pm2 startup
pm2 save

# O usando Docker
docker build -t promogo-api .
docker run -p 3000:3000 promogo-api
```

## Monitoreo y Logs

### 1. Logs de la Aplicación

Los logs se guardan en:
- `logs/app.log` - Logs generales
- `logs/error.log` - Solo errores
- Console output en desarrollo

### 2. Monitoreo de Salud

- Health check: `GET /api/health`
- Métricas: `GET /api/metrics` (implementar si es necesario)
- Status: `GET /api/status`

### 3. Base de Datos

```sql
-- Verificar conexiones activas
SHOW PROCESSLIST;

-- Verificar estado de las tablas
SHOW TABLE STATUS;

-- Logs de consultas lentas
SET GLOBAL slow_query_log = 'ON';
SET GLOBAL long_query_time = 2;
```

## Solución de Problemas Comunes

### Error de Conexión a MySQL

```bash
# Verificar que MySQL esté ejecutándose
mysql -u root -p

# Verificar permisos
SHOW GRANTS FOR 'tu_usuario'@'localhost';
```

### Error de Conexión a Redis

```bash
# Verificar estado de Redis
redis-cli ping

# Debería responder: PONG
```

### Problemas de Cors

Verificar configuración en `src/middleware/security.js`:

```javascript
const corsOptions = {
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true
};
```

### Error 429 (Rate Limiting)

Ajustar límites en `src/middleware/rateLimiter.js`:

```javascript
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100 // límite de requests
});
```

## API Documentation

La documentación interactiva está disponible en:
- Desarrollo: http://localhost:3000/api-docs
- Producción: https://tu-dominio.com/api-docs

## Contribución

1. Fork del repositorio
2. Crear branch para feature: `git checkout -b feature/nueva-funcionalidad`
3. Commit cambios: `git commit -am 'Agregar nueva funcionalidad'`
4. Push al branch: `git push origin feature/nueva-funcionalidad`
5. Crear Pull Request

## Licencia

Este proyecto está bajo la Licencia MIT. Ver `LICENSE` para más detalles.