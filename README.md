# PromoGo Backend API

![PromoGo Logo](https://via.placeholder.com/200x80/4285f4/ffffff?text=PromoGo)

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.18+-blue.svg)](https://expressjs.com/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0+-orange.svg)](https://mysql.com/)
[![Redis](https://img.shields.io/badge/Redis-7.0+-red.svg)](https://redis.io/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Backend completo para PromoGo - Plataforma de promociones y cupones para negocios locales. API REST robusta y escalable construida con Node.js, Express, MySQL y Redis.

## 🚀 Características Principales

### 🔐 Autenticación y Autorización
- **JWT Authentication** con refresh tokens
- **Roles de usuario**: Customer, Business Owner, Admin
- **Verificación de email** automática
- **Recuperación de contraseña** segura
- **Rate limiting** por endpoint
- **Bloqueo de cuenta** por intentos fallidos

### 🏢 Gestión de Negocios
- **CRUD completo** de negocios
- **Geolocalización** con búsqueda por proximidad
- **Categorización** de negocios
- **Sistema de verificación** para negocios
- **Subida de imágenes** con Cloudinary
- **Horarios de funcionamiento** configurables
- **Redes sociales** integradas

### 🎉 Sistema de Promociones
- **Múltiples tipos de descuento**: Porcentaje, monto fijo, compra X lleva Y, artículo gratis
- **Tipos de promoción**: Tiempo limitado, flash sale, loyalty, seasonal, etc.
- **Audiencia objetivo** segmentada
- **Límites de uso** configurables
- **Fechas de validez** automáticas
- **Sistema de etiquetas** para categorización

### 🎫 Gestión de Cupones
- **Generación automática** de códigos únicos
- **Códigos QR** para cada cupón
- **Estados de cupón**: Activo, usado, expirado, cancelado
- **Validación en tiempo real** antes del uso
- **Historial de transacciones** completo
- **Transferencia de cupones** entre usuarios

### 📊 Analytics y Estadísticas
- **Eventos de analítica** detallados
- **Métricas de engagement**: Views, clicks, shares
- **Estadísticas de uso** de cupones
- **Reportes por período** configurables
- **Tracking de conversiones** promoción → cupón → uso

### 🔒 Seguridad y Performance
- **Helmet.js** para headers de seguridad
- **Rate limiting** por IP y endpoint
- **Validación de entrada** con Joi
- **Encriptación de contraseñas** con bcrypt
- **Conexión a BD** con pool de conexiones
- **Cache con Redis** para sesiones y datos frecuentes
- **Logging estructurado** con Winston

## 📋 Requisitos del Sistema

- **Node.js** >= 18.0.0
- **MySQL** >= 8.0
- **Redis** >= 7.0
- **npm** >= 9.0.0

## 🛠️ Instalación y Configuración

### 1. Clonar el Repositorio

```bash
git clone https://github.com/tu-usuario/promogo-backend.git
cd promogo-backend
```

### 2. Instalar Dependencias

```bash
npm install
```

### 3. Configurar Variables de Entorno

Crea un archivo `.env` basado en `.env.example`:

```bash
cp .env.example .env
```

Edita el archivo `.env` con tus configuraciones:

```env
# Server Configuration
NODE_ENV=development
PORT=3000

# Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_password
DB_NAME=promogo

# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# JWT Configuration
JWT_SECRET=tu_jwt_secret_muy_seguro
JWT_REFRESH_SECRET=tu_refresh_secret_muy_seguro
JWT_ACCESS_EXPIRES=15m
JWT_REFRESH_EXPIRES=7d

# Cloudinary Configuration
CLOUDINARY_CLOUD_NAME=tu_cloud_name
CLOUDINARY_API_KEY=tu_api_key
CLOUDINARY_API_SECRET=tu_api_secret

# Email Configuration
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=tu_email@gmail.com
EMAIL_PASSWORD=tu_app_password
EMAIL_FROM_NAME=PromoGo
EMAIL_FROM_ADDRESS=noreply@promogo.com

# Google Maps API
GOOGLE_MAPS_API_KEY=tu_google_maps_api_key
```

### 4. Configurar Base de Datos

Ejecuta las migraciones para crear la estructura de la base de datos:

```bash
# Crear base de datos y tablas
npm run db:migrate

# O si quieres reiniciar completamente
npm run db:reset
```

### 5. Iniciar el Servidor

```bash
# Desarrollo (con auto-reload)
npm run dev

# Producción
npm start
```

El servidor estará disponible en `http://localhost:3000`

## 📚 Documentación de la API

Una vez que el servidor esté ejecutándose, puedes acceder a la documentación interactiva de la API:

- **Swagger UI**: `http://localhost:3000/api-docs`
- **JSON Schema**: `http://localhost:3000/api-docs.json`

## 🧪 Testing

```bash
# Ejecutar todos los tests
npm test

# Tests en modo watch
npm run test:watch

# Generar reporte de cobertura
npm run test:coverage
```

## 📁 Estructura del Proyecto

```
promogo-backend/
├── database/
│   ├── migrate.js          # Script de migración
│   ├── schema.sql          # Esquema de la base de datos
│   ├── triggers.sql        # Triggers automáticos
│   ├── procedures.sql      # Stored procedures
│   └── seeds.sql           # Datos iniciales
├── src/
│   ├── config/
│   │   ├── database.js     # Configuración MySQL
│   │   ├── redis.js        # Configuración Redis
│   │   └── cloudinary.js   # Configuración Cloudinary
│   ├── controllers/        # Controladores de rutas
│   ├── middleware/         # Middleware personalizado
│   ├── models/            # Modelos de datos
│   ├── routes/            # Definición de rutas
│   ├── services/          # Lógica de negocio
│   ├── utils/             # Utilidades auxiliares
│   └── validators/        # Esquemas de validación Joi
├── tests/                 # Tests unitarios e integración
├── .env.example          # Plantilla de variables de entorno
├── server.js             # Punto de entrada de la aplicación
└── package.json          # Dependencias y scripts
```

## 🌐 Endpoints Principales

### Autenticación
- `POST /api/auth/register` - Registrar usuario
- `POST /api/auth/login` - Iniciar sesión
- `POST /api/auth/refresh` - Renovar token
- `POST /api/auth/logout` - Cerrar sesión
- `GET /api/auth/profile` - Obtener perfil

### Negocios
- `GET /api/businesses` - Listar negocios
- `POST /api/businesses` - Crear negocio
- `GET /api/businesses/:id` - Obtener negocio
- `PUT /api/businesses/:id` - Actualizar negocio
- `GET /api/businesses/nearby` - Negocios cercanos

### Promociones
- `GET /api/promotions` - Listar promociones
- `POST /api/promotions` - Crear promoción
- `GET /api/promotions/:id` - Obtener promoción
- `PUT /api/promotions/:id` - Actualizar promoción
- `POST /api/promotions/:id/claim` - Reclamar promoción

### Cupones
- `GET /api/coupons/my` - Mis cupones
- `POST /api/coupons/validate` - Validar cupón
- `POST /api/coupons/use` - Usar cupón
- `GET /api/coupons/stats` - Estadísticas de cupones

## 🔧 Scripts Disponibles

```bash
# Desarrollo
npm run dev                 # Iniciar con auto-reload
npm start                   # Iniciar en producción

# Base de datos
npm run db:migrate          # Ejecutar migraciones
npm run db:reset           # Reiniciar base de datos
npm run db:drop            # Eliminar base de datos

# Testing y calidad
npm test                   # Ejecutar tests
npm run test:coverage      # Tests con cobertura
npm run lint              # Verificar código con ESLint
npm run lint:fix          # Corregir problemas de ESLint
```

## 🚀 Despliegue

### Variables de Entorno de Producción

```env
NODE_ENV=production
PORT=3000

# Database (usar SSL en producción)
DB_HOST=tu-servidor-mysql.com
DB_SSL=true
DB_SSL_REJECT_UNAUTHORIZED=true

# Redis (usar SSL en producción)
REDIS_URL=rediss://usuario:password@tu-redis.com:6380

# Seguridad
JWT_SECRET=un_secret_muy_seguro_y_largo_para_produccion
CORS_ORIGINS=https://promogo.com,https://app.promogo.com
```

### Docker

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

## 👥 Cuentas de Prueba

El sistema incluye cuentas pre-configuradas para testing:

### Administrador
- **Email**: `admin@promogo.com`
- **Password**: `Admin123!`
- **Rol**: Admin

### Propietario de Negocio
- **Email**: `carlos.restaurant@email.com`
- **Password**: `Business123!`
- **Rol**: Business Owner

### Cliente
- **Email**: `customer1@email.com`
- **Password**: `Customer123!`
- **Rol**: Customer

## 🧮 Base de Datos

### Tablas Principales

- **users** - Usuarios del sistema
- **businesses** - Negocios registrados
- **promotions** - Promociones activas
- **coupons** - Cupones generados
- **business_reviews** - Reseñas de negocios
- **user_favorites** - Favoritos de usuarios
- **activity_logs** - Logs de actividad
- **analytics_events** - Eventos de analítica

### Procedimientos Almacenados

- `sp_get_nearby_businesses()` - Búsqueda geográfica optimizada
- `sp_get_user_stats()` - Estadísticas detalladas de usuario
- `sp_get_business_analytics()` - Analytics de negocio
- `sp_use_coupon()` - Validación y uso de cupones
- `sp_cleanup_expired_data()` - Limpieza automática de datos

## 🔧 Configuraciones Avanzadas

### Rate Limiting
```javascript
// Configuración en .env
RATE_LIMIT_AUTH=10          # Auth endpoints: 10/min
RATE_LIMIT_API=100          # API endpoints: 100/min
RATE_LIMIT_STRICT=5         # Sensitive endpoints: 5/min
```

### Cache Redis
```javascript
// TTL por tipo de dato
USER_CACHE_TTL=3600         # 1 hora
BUSINESS_CACHE_TTL=7200     # 2 horas
PROMOTION_CACHE_TTL=1800    # 30 minutos
```

### Subida de Archivos
```javascript
MAX_FILE_SIZE=5242880       # 5MB
ALLOWED_IMAGE_TYPES=jpg,jpeg,png,webp
MAX_IMAGES_PER_BUSINESS=10
```

## 🐛 Debugging

### Logs
Los logs se almacenan en diferentes niveles:

```bash
# Logs de aplicación
tail -f logs/app.log

# Logs de errores
tail -f logs/error.log

# Logs de acceso
tail -f logs/access.log
```

### Health Check
```bash
curl http://localhost:3000/api/health
```

## 🤝 Contribuir

1. Fork el proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

### Convenciones de Código

- Usar **ESLint** para mantener consistencia
- Seguir convenciones de **Conventional Commits**
- Mantener **cobertura de tests** > 80%
- Documentar cambios en **CHANGELOG.md**

## 📄 Licencia

Este proyecto está bajo la Licencia MIT - ver el archivo [LICENSE](LICENSE) para detalles.

## 🆘 Soporte

- **Email**: support@promogo.com
- **Documentation**: `http://localhost:3000/api-docs`
- **Issues**: [GitHub Issues](https://github.com/tu-usuario/promogo-backend/issues)

## 🏆 Créditos

Desarrollado con ❤️ por el equipo de PromoGo

---

**PromoGo** - Conectando negocios locales con sus clientes a través de promociones inteligentes y cupones digitales.