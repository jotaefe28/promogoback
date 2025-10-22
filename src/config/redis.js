import { createClient } from 'redis';
import dotenv from 'dotenv';
import logger from '../utils/logger.js';

dotenv.config();

/**
 * Configuración de Redis para sesiones y cache
 */
const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
  db: process.env.REDIS_DB || 0,
  retryDelayOnFailover: 100,
  retryDelayOnClusterDown: 300,
  maxRetriesPerRequest: 3,
  lazyConnect: true,
  keepAlive: 30000,
  connectTimeout: 10000,
  commandTimeout: 5000
};

// Crear cliente Redis
const redisClient = createClient({
  url: `redis://${redisConfig.password ? `:${redisConfig.password}@` : ''}${redisConfig.host}:${redisConfig.port}/${redisConfig.db}`,
  socket: {
    connectTimeout: redisConfig.connectTimeout,
    commandTimeout: redisConfig.commandTimeout,
    keepAlive: redisConfig.keepAlive
  },
  retry_strategy: (options) => {
    if (options.error && options.error.code === 'ECONNREFUSED') {
      logger.error('Redis: Conexión rechazada');
      return new Error('Redis: Servidor no disponible');
    }
    if (options.total_retry_time > 1000 * 60 * 60) {
      logger.error('Redis: Tiempo máximo de reintento alcanzado');
      return new Error('Redis: Tiempo máximo de reintento alcanzado');
    }
    if (options.attempt > 10) {
      logger.error('Redis: Máximo número de reintentos alcanzado');
      return undefined;
    }
    return Math.min(options.attempt * 100, 3000);
  }
});

/**
 * Eventos de Redis
 */
redisClient.on('connect', () => {
  logger.info('🔗 Conectando a Redis...');
});

redisClient.on('ready', () => {
  logger.info('✅ Redis conectado y listo');
});

redisClient.on('error', (err) => {
  logger.error('❌ Error de Redis:', err.message);
});

redisClient.on('end', () => {
  logger.warn('🔌 Conexión Redis cerrada');
});

redisClient.on('reconnecting', () => {
  logger.info('🔄 Reconectando a Redis...');
});

/**
 * Conectar a Redis
 */
export const connectRedis = async () => {
  try {
    if (!redisClient.isOpen) {
      await redisClient.connect();
    }
    return true;
  } catch (error) {
    logger.error('Error conectando a Redis:', error.message);
    return false;
  }
};

/**
 * Verificar conexión Redis
 */
export const testRedisConnection = async () => {
  try {
    await redisClient.ping();
    logger.info('✅ Ping a Redis exitoso');
    return true;
  } catch (error) {
    logger.error('❌ Error en ping a Redis:', error.message);
    return false;
  }
};

/**
 * Operaciones de cache con TTL
 */
export const cache = {
  /**
   * Guardar en cache con TTL
   */
  set: async (key, value, ttl = 3600) => {
    try {
      const serializedValue = JSON.stringify(value);
      await redisClient.setEx(key, ttl, serializedValue);
      return true;
    } catch (error) {
      logger.error(`Error guardando en cache [${key}]:`, error.message);
      return false;
    }
  },

  /**
   * Obtener del cache
   */
  get: async (key) => {
    try {
      const value = await redisClient.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error(`Error obteniendo del cache [${key}]:`, error.message);
      return null;
    }
  },

  /**
   * Eliminar del cache
   */
  del: async (key) => {
    try {
      await redisClient.del(key);
      return true;
    } catch (error) {
      logger.error(`Error eliminando del cache [${key}]:`, error.message);
      return false;
    }
  },

  /**
   * Verificar si existe en cache
   */
  exists: async (key) => {
    try {
      const exists = await redisClient.exists(key);
      return exists === 1;
    } catch (error) {
      logger.error(`Error verificando existencia en cache [${key}]:`, error.message);
      return false;
    }
  },

  /**
   * Obtener TTL restante
   */
  ttl: async (key) => {
    try {
      return await redisClient.ttl(key);
    } catch (error) {
      logger.error(`Error obteniendo TTL [${key}]:`, error.message);
      return -1;
    }
  },

  /**
   * Incrementar contador
   */
  incr: async (key, increment = 1) => {
    try {
      return await redisClient.incrBy(key, increment);
    } catch (error) {
      logger.error(`Error incrementando contador [${key}]:`, error.message);
      return null;
    }
  },

  /**
   * Limpiar cache por patrón
   */
  clear: async (pattern = '*') => {
    try {
      const keys = await redisClient.keys(pattern);
      if (keys.length > 0) {
        await redisClient.del(keys);
      }
      return keys.length;
    } catch (error) {
      logger.error(`Error limpiando cache [${pattern}]:`, error.message);
      return 0;
    }
  }
};

/**
 * Gestión de sesiones
 */
export const session = {
  /**
   * Crear sesión
   */
  create: async (userId, sessionData, ttl = 3600) => {
    const sessionKey = `session:${userId}`;
    return await cache.set(sessionKey, sessionData, ttl);
  },

  /**
   * Obtener sesión
   */
  get: async (userId) => {
    const sessionKey = `session:${userId}`;
    return await cache.get(sessionKey);
  },

  /**
   * Eliminar sesión
   */
  destroy: async (userId) => {
    const sessionKey = `session:${userId}`;
    return await cache.del(sessionKey);
  },

  /**
   * Renovar sesión
   */
  refresh: async (userId, ttl = 3600) => {
    const sessionKey = `session:${userId}`;
    const sessionData = await cache.get(sessionKey);
    if (sessionData) {
      return await cache.set(sessionKey, sessionData, ttl);
    }
    return false;
  }
};

/**
 * Rate limiting
 */
export const rateLimiter = {
  /**
   * Verificar y actualizar rate limit
   */
  check: async (identifier, limit = 100, window = 900) => {
    try {
      const key = `rate:${identifier}`;
      const current = await redisClient.incr(key);
      
      if (current === 1) {
        await redisClient.expire(key, window);
      }
      
      return {
        count: current,
        limit,
        remaining: Math.max(0, limit - current),
        resetTime: Date.now() + (window * 1000)
      };
    } catch (error) {
      logger.error(`Error en rate limiter [${identifier}]:`, error.message);
      return { count: 0, limit, remaining: limit, resetTime: Date.now() + (window * 1000) };
    }
  }
};

/**
 * Cerrar conexión Redis
 */
export const closeRedis = async () => {
  try {
    if (redisClient.isOpen) {
      await redisClient.quit();
    }
    logger.info('Conexión Redis cerrada correctamente');
  } catch (error) {
    logger.error('Error cerrando conexión Redis:', error.message);
  }
};

// Manejar cierre limpio
process.on('SIGINT', closeRedis);
process.on('SIGTERM', closeRedis);

export default redisClient;