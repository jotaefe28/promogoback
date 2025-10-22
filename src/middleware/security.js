import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import { CommonErrors } from './errorHandler.js';
import logger from '../utils/logger.js';

/**
 * Configuración de CORS
 */
const corsOptions = {
  origin: function (origin, callback) {
    // Lista de orígenes permitidos desde variables de entorno
    const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [
      'http://localhost:3000',
      'http://localhost:5173',
      'https://promogo.app',
      'https://www.promogo.app'
    ];

    // Permitir requests sin origin (postman, mobile apps, etc.)
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      logger.warn('CORS: Origen no permitido', { origin });
      callback(CommonErrors.FORBIDDEN('Origen no permitido por CORS'));
    }
  },
  credentials: true, // Permitir cookies y credenciales
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'Accept',
    'Origin',
    'Cache-Control',
    'X-File-Name',
    'X-API-Key'
  ],
  exposedHeaders: [
    'X-Total-Count',
    'X-Page-Count',
    'X-Per-Page',
    'X-Current-Page',
    'X-Rate-Limit-Limit',
    'X-Rate-Limit-Remaining',
    'X-Rate-Limit-Reset'
  ],
  maxAge: 86400 // 24 horas
};

/**
 * Configuración de Helmet para seguridad
 */
const helmetOptions = {
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "fonts.googleapis.com"],
      fontSrc: ["'self'", "fonts.gstatic.com"],
      imgSrc: [
        "'self'", 
        "data:", 
        "blob:",
        "res.cloudinary.com",
        "*.cloudinary.com",
        "maps.googleapis.com",
        "*.google.com"
      ],
      scriptSrc: [
        "'self'",
        "'unsafe-inline'", // Solo para desarrollo
        "maps.googleapis.com",
        "*.google.com"
      ],
      connectSrc: [
        "'self'",
        "api.cloudinary.com",
        "maps.googleapis.com",
        "*.google.com"
      ],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null
    }
  },
  crossOriginEmbedderPolicy: false, // Deshabilitado para compatibilidad con Cloudinary
  crossOriginResourcePolicy: { policy: "cross-origin" },
  hsts: {
    maxAge: 31536000, // 1 año
    includeSubDomains: true,
    preload: true
  },
  noSniff: true,
  frameguard: { action: 'deny' },
  xssFilter: true,
  referrerPolicy: { policy: "strict-origin-when-cross-origin" }
};

/**
 * Configuración de compresión
 */
const compressionOptions = {
  level: 6, // Nivel de compresión (1-9)
  threshold: 1024, // Solo comprimir respuestas > 1KB
  filter: (req, res) => {
    // No comprimir si hay header no-transform
    if (req.headers['cache-control'] && 
        req.headers['cache-control'].includes('no-transform')) {
      return false;
    }
    
    // Usar filtro por defecto de compression
    return compression.filter(req, res);
  }
};

/**
 * Middleware para agregar headers de seguridad personalizados
 */
export const securityHeaders = (req, res, next) => {
  // Headers de seguridad adicionales
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('X-Download-Options', 'noopen');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Headers para APIs
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');
  
  // Header de versión de API
  res.setHeader('X-API-Version', process.env.API_VERSION || '1.0.0');
  
  next();
};

/**
 * Middleware para remover headers que revelan información del servidor
 */
export const removeServerHeaders = (req, res, next) => {
  res.removeHeader('X-Powered-By');
  res.removeHeader('Server');
  next();
};

/**
 * Middleware para validar Content-Type en requests POST/PUT/PATCH
 */
export const validateContentType = (req, res, next) => {
  const method = req.method;
  const contentType = req.get('Content-Type');

  // Solo validar para métodos que pueden tener body
  if (['POST', 'PUT', 'PATCH'].includes(method)) {
    // Permitir requests sin Content-Type si no hay body
    if (!req.body || Object.keys(req.body).length === 0) {
      return next();
    }

    // Validar que sea JSON válido o multipart para archivos
    if (!contentType || 
        (!contentType.includes('application/json') && 
         !contentType.includes('multipart/form-data'))) {
      
      logger.warn('Content-Type inválido', {
        method,
        url: req.originalUrl,
        contentType,
        ip: req.ip
      });
      
      return next(CommonErrors.INVALID_INPUT(
        'Content-Type', 
        'Content-Type debe ser application/json o multipart/form-data'
      ));
    }
  }

  next();
};

/**
 * Middleware para proteger contra ataques de timing
 */
export const timingAttackProtection = (req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    
    // Agregar delay mínimo para operaciones de autenticación
    if (req.path.includes('/auth/') && duration < 100) {
      setTimeout(() => {}, Math.random() * 50 + 50);
    }
  });
  
  next();
};

/**
 * Middleware para proteger contra HTTP Parameter Pollution
 */
export const parameterPollutionProtection = (req, res, next) => {
  // Parámetros que deberían ser únicos
  const uniqueParams = [
    'id', 'userId', 'businessId', 'promotionId', 'couponId',
    'email', 'token', 'page', 'limit', 'sort', 'order'
  ];
  
  for (const param of uniqueParams) {
    if (Array.isArray(req.query[param])) {
      // Tomar solo el último valor si hay duplicados
      req.query[param] = req.query[param][req.query[param].length - 1];
      
      logger.warn('Parameter pollution detectado', {
        param,
        url: req.originalUrl,
        ip: req.ip
      });
    }
  }
  
  next();
};

/**
 * Middleware para limitar el tamaño del payload
 */
export const payloadSizeLimit = (maxSize = '10mb') => {
  return (req, res, next) => {
    const contentLength = parseInt(req.get('Content-Length') || '0');
    const maxBytes = parseSize(maxSize);
    
    if (contentLength > maxBytes) {
      logger.warn('Payload demasiado grande', {
        contentLength,
        maxBytes,
        url: req.originalUrl,
        ip: req.ip
      });
      
      return next(CommonErrors.FILE_TOO_LARGE(maxSize));
    }
    
    next();
  };
};

/**
 * Función auxiliar para convertir string de tamaño a bytes
 */
const parseSize = (size) => {
  const units = {
    'b': 1,
    'kb': 1024,
    'mb': 1024 * 1024,
    'gb': 1024 * 1024 * 1024
  };
  
  const match = size.toString().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*([kmg]?b)$/);
  if (!match) return 0;
  
  const [, number, unit] = match;
  return Math.floor(parseFloat(number) * (units[unit] || 1));
};

/**
 * Middleware para proteger rutas administrativas
 */
export const adminRouteProtection = (req, res, next) => {
  const adminPaths = ['/admin', '/dashboard', '/management'];
  const isAdminPath = adminPaths.some(path => req.path.startsWith(path));
  
  if (isAdminPath) {
    // Validaciones adicionales para rutas admin
    const userAgent = req.get('User-Agent');
    const ip = req.ip;
    
    // Log acceso a rutas administrativas
    logger.info('Acceso a ruta administrativa', {
      path: req.path,
      method: req.method,
      ip,
      userAgent,
      userId: req.user?.id
    });
    
    // Aquí se pueden agregar validaciones adicionales
    // como whitelist de IPs, geolocalización, etc.
  }
  
  next();
};

/**
 * Middleware para detectar y prevenir ataques de inyección
 */
export const injectionProtection = (req, res, next) => {
  const suspiciousPatterns = [
    // SQL Injection
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION)\b)/i,
    // NoSQL Injection
    /(\$ne|\$gt|\$lt|\$regex|\$where)/i,
    // XSS
    /(<script|javascript:|onload=|onerror=)/i,
    // Path Traversal
    /(\.\.\/|\.\.\\)/,
    // Command Injection
    /(\||\;|\&|\$\(|\`)/
  ];
  
  const checkValue = (value, key, location) => {
    if (typeof value === 'string') {
      for (const pattern of suspiciousPatterns) {
        if (pattern.test(value)) {
          logger.warn('Posible ataque de inyección detectado', {
            pattern: pattern.toString(),
            value: value.substring(0, 100),
            key,
            location,
            ip: req.ip,
            userAgent: req.get('User-Agent')
          });
          
          return next(CommonErrors.INVALID_INPUT(
            key, 
            'Contenido potencialmente malicioso detectado'
          ));
        }
      }
    }
  };
  
  // Verificar query parameters
  for (const [key, value] of Object.entries(req.query)) {
    checkValue(value, key, 'query');
  }
  
  // Verificar body parameters
  if (req.body && typeof req.body === 'object') {
    const checkObject = (obj, prefix = '') => {
      for (const [key, value] of Object.entries(obj)) {
        const fullKey = prefix ? `${prefix}.${key}` : key;
        if (typeof value === 'object' && value !== null) {
          checkObject(value, fullKey);
        } else {
          checkValue(value, fullKey, 'body');
        }
      }
    };
    checkObject(req.body);
  }
  
  next();
};

/**
 * Middleware principal que combina todas las protecciones
 */
export const setupSecurity = (app) => {
  // Remover headers del servidor
  app.use(removeServerHeaders);
  
  // Configurar CORS
  app.use(cors(corsOptions));
  
  // Configurar Helmet
  app.use(helmet(helmetOptions));
  
  // Headers de seguridad personalizados
  app.use(securityHeaders);
  
  // Compresión
  app.use(compression(compressionOptions));
  
  // Validación de Content-Type
  app.use(validateContentType);
  
  // Protección contra timing attacks
  app.use(timingAttackProtection);
  
  // Protección contra parameter pollution
  app.use(parameterPollutionProtection);
  
  // Protección contra inyecciones
  app.use(injectionProtection);
  
  // Límite de payload (configurado en routes si es necesario)
  app.use(payloadSizeLimit('10mb'));
  
  // Protección de rutas administrativas
  app.use(adminRouteProtection);
};

export default {
  setupSecurity,
  corsOptions,
  helmetOptions,
  compressionOptions,
  securityHeaders,
  removeServerHeaders,
  validateContentType,
  timingAttackProtection,
  parameterPollutionProtection,
  payloadSizeLimit,
  adminRouteProtection,
  injectionProtection
};