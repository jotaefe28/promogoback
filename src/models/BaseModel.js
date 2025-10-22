import { executeQuery, callProcedure } from '../config/database.js';
import logger from '../utils/logger.js';

/**
 * Clase base para todos los modelos
 * Proporciona funcionalidad común CRUD y utilidades
 */
export class BaseModel {
  constructor(tableName, primaryKey = 'id') {
    this.tableName = tableName;
    this.primaryKey = primaryKey;
  }

  /**
   * Encontrar por ID
   */
  async findById(id) {
    try {
      const query = `SELECT * FROM ${this.tableName} WHERE ${this.primaryKey} = ? LIMIT 1`;
      const results = await executeQuery(query, [id]);
      return results.length > 0 ? results[0] : null;
    } catch (error) {
      logger.error(`Error en findById [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Encontrar todos con paginación
   */
  async findAll(options = {}) {
    try {
      const {
        page = 1,
        limit = 20,
        orderBy = this.primaryKey,
        orderDirection = 'DESC',
        where = '',
        whereParams = []
      } = options;

      const offset = (page - 1) * limit;
      
      // Query para contar total
      const countQuery = `SELECT COUNT(*) as total FROM ${this.tableName} ${where ? 'WHERE ' + where : ''}`;
      const countResult = await executeQuery(countQuery, whereParams);
      const total = countResult[0].total;

      // Query para datos
      const dataQuery = `
        SELECT * FROM ${this.tableName} 
        ${where ? 'WHERE ' + where : ''}
        ORDER BY ${orderBy} ${orderDirection}
        LIMIT ? OFFSET ?
      `;
      const results = await executeQuery(dataQuery, [...whereParams, limit, offset]);

      return {
        data: results,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error(`Error en findAll [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Crear nuevo registro
   */
  async create(data) {
    try {
      const fields = Object.keys(data);
      const values = Object.values(data);
      const placeholders = fields.map(() => '?').join(', ');
      
      const query = `INSERT INTO ${this.tableName} (${fields.join(', ')}) VALUES (${placeholders})`;
      const result = await executeQuery(query, values);
      
      // Retornar el registro creado
      return await this.findById(result.insertId);
    } catch (error) {
      logger.error(`Error en create [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Actualizar registro
   */
  async update(id, data) {
    try {
      const fields = Object.keys(data);
      const values = Object.values(data);
      const setClause = fields.map(field => `${field} = ?`).join(', ');
      
      const query = `UPDATE ${this.tableName} SET ${setClause} WHERE ${this.primaryKey} = ?`;
      await executeQuery(query, [...values, id]);
      
      // Retornar el registro actualizado
      return await this.findById(id);
    } catch (error) {
      logger.error(`Error en update [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Eliminar registro (soft delete si existe campo deletedAt)
   */
  async delete(id) {
    try {
      // Verificar si la tabla tiene soft delete
      const hasDeletedAt = await this.hasColumn('deletedAt');
      
      if (hasDeletedAt) {
        // Soft delete
        const query = `UPDATE ${this.tableName} SET deletedAt = NOW() WHERE ${this.primaryKey} = ?`;
        await executeQuery(query, [id]);
      } else {
        // Hard delete
        const query = `DELETE FROM ${this.tableName} WHERE ${this.primaryKey} = ?`;
        await executeQuery(query, [id]);
      }
      
      return true;
    } catch (error) {
      logger.error(`Error en delete [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Encontrar uno por condición
   */
  async findOne(where, params = []) {
    try {
      const query = `SELECT * FROM ${this.tableName} WHERE ${where} LIMIT 1`;
      const results = await executeQuery(query, params);
      return results.length > 0 ? results[0] : null;
    } catch (error) {
      logger.error(`Error en findOne [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Encontrar múltiples por condición
   */
  async findWhere(where, params = [], options = {}) {
    try {
      const { orderBy = this.primaryKey, orderDirection = 'DESC', limit = null } = options;
      
      let query = `SELECT * FROM ${this.tableName} WHERE ${where} ORDER BY ${orderBy} ${orderDirection}`;
      
      if (limit) {
        query += ` LIMIT ${limit}`;
      }
      
      return await executeQuery(query, params);
    } catch (error) {
      logger.error(`Error en findWhere [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Contar registros
   */
  async count(where = '', params = []) {
    try {
      const query = `SELECT COUNT(*) as total FROM ${this.tableName} ${where ? 'WHERE ' + where : ''}`;
      const result = await executeQuery(query, params);
      return result[0].total;
    } catch (error) {
      logger.error(`Error en count [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Verificar si existe un registro
   */
  async exists(where, params = []) {
    try {
      const count = await this.count(where, params);
      return count > 0;
    } catch (error) {
      logger.error(`Error en exists [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Actualizar múltiples registros
   */
  async updateWhere(where, params, data) {
    try {
      const fields = Object.keys(data);
      const values = Object.values(data);
      const setClause = fields.map(field => `${field} = ?`).join(', ');
      
      const query = `UPDATE ${this.tableName} SET ${setClause} WHERE ${where}`;
      const result = await executeQuery(query, [...values, ...params]);
      
      return result.affectedRows;
    } catch (error) {
      logger.error(`Error en updateWhere [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Eliminar múltiples registros
   */
  async deleteWhere(where, params = []) {
    try {
      const query = `DELETE FROM ${this.tableName} WHERE ${where}`;
      const result = await executeQuery(query, params);
      return result.affectedRows;
    } catch (error) {
      logger.error(`Error en deleteWhere [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Ejecutar query personalizada
   */
  async executeCustomQuery(query, params = []) {
    try {
      return await executeQuery(query, params);
    } catch (error) {
      logger.error(`Error en executeCustomQuery [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Ejecutar stored procedure
   */
  async callStoredProcedure(procedureName, params = []) {
    try {
      return await callProcedure(procedureName, params);
    } catch (error) {
      logger.error(`Error en callStoredProcedure [${procedureName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Verificar si una columna existe en la tabla
   */
  async hasColumn(columnName) {
    try {
      const query = `
        SELECT COUNT(*) as count 
        FROM information_schema.columns 
        WHERE table_schema = DATABASE() 
        AND table_name = ? 
        AND column_name = ?
      `;
      const result = await executeQuery(query, [this.tableName, columnName]);
      return result[0].count > 0;
    } catch (error) {
      logger.error(`Error verificando columna [${columnName}] en [${this.tableName}]:`, error.message);
      return false;
    }
  }

  /**
   * Obtener estructura de la tabla
   */
  async getTableStructure() {
    try {
      const query = `DESCRIBE ${this.tableName}`;
      return await executeQuery(query);
    } catch (error) {
      logger.error(`Error obteniendo estructura de [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Buscar por múltiples IDs
   */
  async findByIds(ids) {
    try {
      if (!ids || ids.length === 0) return [];
      
      const placeholders = ids.map(() => '?').join(', ');
      const query = `SELECT * FROM ${this.tableName} WHERE ${this.primaryKey} IN (${placeholders})`;
      
      return await executeQuery(query, ids);
    } catch (error) {
      logger.error(`Error en findByIds [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Crear múltiples registros (bulk insert)
   */
  async createMany(dataArray) {
    try {
      if (!dataArray || dataArray.length === 0) return [];
      
      const fields = Object.keys(dataArray[0]);
      const placeholders = fields.map(() => '?').join(', ');
      const valuesSets = dataArray.map(() => `(${placeholders})`).join(', ');
      
      const query = `INSERT INTO ${this.tableName} (${fields.join(', ')}) VALUES ${valuesSets}`;
      
      const allValues = dataArray.reduce((acc, item) => {
        acc.push(...Object.values(item));
        return acc;
      }, []);
      
      const result = await executeQuery(query, allValues);
      
      // Obtener los registros creados
      const insertedIds = [];
      for (let i = 0; i < dataArray.length; i++) {
        insertedIds.push(result.insertId + i);
      }
      
      return await this.findByIds(insertedIds);
    } catch (error) {
      logger.error(`Error en createMany [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Obtener último registro
   */
  async getLatest(limit = 1) {
    try {
      const query = `SELECT * FROM ${this.tableName} ORDER BY ${this.primaryKey} DESC LIMIT ?`;
      const results = await executeQuery(query, [limit]);
      
      return limit === 1 ? (results[0] || null) : results;
    } catch (error) {
      logger.error(`Error en getLatest [${this.tableName}]:`, error.message);
      throw error;
    }
  }

  /**
   * Buscar con LIKE
   */
  async search(field, term, options = {}) {
    try {
      const { 
        page = 1, 
        limit = 20, 
        orderBy = this.primaryKey, 
        orderDirection = 'DESC',
        exactMatch = false 
      } = options;
      
      const searchTerm = exactMatch ? term : `%${term}%`;
      const offset = (page - 1) * limit;
      
      // Contar total
      const countQuery = `SELECT COUNT(*) as total FROM ${this.tableName} WHERE ${field} LIKE ?`;
      const countResult = await executeQuery(countQuery, [searchTerm]);
      const total = countResult[0].total;
      
      // Obtener datos
      const dataQuery = `
        SELECT * FROM ${this.tableName} 
        WHERE ${field} LIKE ? 
        ORDER BY ${orderBy} ${orderDirection}
        LIMIT ? OFFSET ?
      `;
      const results = await executeQuery(dataQuery, [searchTerm, limit, offset]);
      
      return {
        data: results,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error(`Error en search [${this.tableName}]:`, error.message);
      throw error;
    }
  }
}

export default BaseModel;