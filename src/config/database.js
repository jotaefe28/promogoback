import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import logger from '../utils/logger.js';

dotenv.config();

/**
 * Configuración del pool de conexiones MySQL
 * Optimizado para alta concurrencia y rendimiento
 */
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'promogo_db',
  connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT) || 10,
  acquireTimeout: 60000,
  timeout: 60000,
  reconnect: true,
  multipleStatements: false,
  charset: 'utf8mb4',
  timezone: '+00:00',
  dateStrings: false,
  supportBigNumbers: true,
  bigNumberStrings: false
};

// Crear pool de conexiones
const pool = mysql.createPool(dbConfig);

/**
 * Verificar conexión a la base de datos
 */
export const testConnection = async () => {
  try {
    const connection = await pool.getConnection();
    await connection.ping();
    connection.release();
    logger.info('✅ Conexión a MySQL establecida correctamente');
    return true;
  } catch (error) {
    logger.error('❌ Error conectando a MySQL:', error.message);
    return false;
  }
};

/**
 * Ejecutar query con manejo de errores
 */
export const executeQuery = async (query, params = []) => {
  try {
    const [results] = await pool.execute(query, params);
    return results;
  } catch (error) {
    logger.error('Error ejecutando query:', {
      query: query.substring(0, 100) + '...',
      error: error.message,
      params: params.length
    });
    throw error;
  }
};

/**
 * Ejecutar stored procedure
 */
export const callProcedure = async (procedureName, params = []) => {
  try {
    const placeholders = params.map(() => '?').join(',');
    const query = `CALL ${procedureName}(${placeholders})`;
    const [results] = await pool.execute(query, params);
    return results;
  } catch (error) {
    logger.error('Error ejecutando stored procedure:', {
      procedure: procedureName,
      error: error.message,
      params: params.length
    });
    throw error;
  }
};

/**
 * Inicializar transacción
 */
export const beginTransaction = async () => {
  const connection = await pool.getConnection();
  await connection.beginTransaction();
  return connection;
};

/**
 * Commit transacción
 */
export const commitTransaction = async (connection) => {
  await connection.commit();
  connection.release();
};

/**
 * Rollback transacción
 */
export const rollbackTransaction = async (connection) => {
  await connection.rollback();
  connection.release();
};

/**
 * Verificar si una tabla existe
 */
export const tableExists = async (tableName) => {
  try {
    const query = `
      SELECT COUNT(*) as count 
      FROM information_schema.tables 
      WHERE table_schema = ? AND table_name = ?
    `;
    const [results] = await pool.execute(query, [process.env.DB_NAME, tableName]);
    return results[0].count > 0;
  } catch (error) {
    logger.error(`Error verificando tabla ${tableName}:`, error.message);
    return false;
  }
};

/**
 * Obtener estadísticas del pool de conexiones
 */
export const getPoolStats = () => {
  return {
    totalConnections: pool.pool._allConnections.length,
    activeConnections: pool.pool._activeConnections.length,
    idleConnections: pool.pool._freeConnections.length,
    queuedRequests: pool.pool._connectionQueue.length
  };
};

/**
 * Cerrar pool de conexiones (para tests y cierre limpio)
 */
export const closePool = async () => {
  try {
    await pool.end();
    logger.info('Pool de conexiones MySQL cerrado correctamente');
  } catch (error) {
    logger.error('Error cerrando pool de conexiones:', error.message);
  }
};

// Manejar cierre limpio de la aplicación
process.on('SIGINT', closePool);
process.on('SIGTERM', closePool);

export default pool;