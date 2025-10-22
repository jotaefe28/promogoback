import QRCode from 'qrcode';
import crypto from 'crypto';
import { CommonErrors } from '../middleware/errorHandler.js';
import { serviceLogger } from '../utils/logger.js';
import redisClient from '../config/redis.js';
import imageService from './imageService.js';

/**
 * Servicio de generación y gestión de códigos QR
 */
export class QRService {
  constructor() {
    // Configuración por defecto para códigos QR
    this.defaultOptions = {
      width: 300,
      height: 300,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      },
      errorCorrectionLevel: 'M', // L, M, Q, H
      type: 'png',
      quality: 0.92
    };

    // Configuraciones específicas por tipo
    this.typeConfigs = {
      coupon: {
        width: 250,
        height: 250,
        margin: 1,
        errorCorrectionLevel: 'H'
      },
      promotion: {
        width: 300,
        height: 300,
        margin: 2,
        errorCorrectionLevel: 'M'
      },
      business: {
        width: 200,
        height: 200,
        margin: 1,
        errorCorrectionLevel: 'M'
      },
      menu: {
        width: 350,
        height: 350,
        margin: 2,
        errorCorrectionLevel: 'L'
      }
    };
  }

  /**
   * Generar código QR para cupón
   */
  async generateCouponQR(couponCode, promotionId, businessId, options = {}) {
    try {
      // Crear URL para el cupón
      const couponUrl = `${process.env.FRONTEND_URL}/coupon/${couponCode}`;
      
      // Crear payload con información adicional
      const qrPayload = {
        type: 'coupon',
        code: couponCode,
        promotionId,
        businessId,
        url: couponUrl,
        timestamp: Date.now()
      };

      const qrData = JSON.stringify(qrPayload);
      
      // Configuración específica para cupones
      const qrOptions = {
        ...this.defaultOptions,
        ...this.typeConfigs.coupon,
        ...options
      };

      // Generar QR
      const qrBuffer = await QRCode.toBuffer(qrData, qrOptions);
      
      // Subir a Cloudinary
      const uploadResult = await imageService.uploadFromBuffer(qrBuffer, {
        folder: 'qr_codes/coupons',
        public_id: `coupon_${couponCode}_${Date.now()}`,
        format: 'png'
      });

      // Almacenar información del QR en cache
      await this.storeQRInfo(couponCode, {
        type: 'coupon',
        data: qrPayload,
        imageUrl: uploadResult.url,
        publicId: uploadResult.publicId,
        createdAt: new Date().toISOString()
      });

      serviceLogger.external('qr-service', 'generate-coupon', 0, true);

      return {
        qrCode: couponCode,
        qrData,
        imageUrl: uploadResult.url,
        publicId: uploadResult.publicId,
        downloadUrl: this.generateDownloadUrl(uploadResult.publicId),
        size: uploadResult.size
      };

    } catch (error) {
      serviceLogger.external('qr-service', 'generate-coupon', 0, false, error);
      throw CommonErrors.SERVICE_UNAVAILABLE('Error generando código QR del cupón');
    }
  }

  /**
   * Generar código QR para promoción
   */
  async generatePromotionQR(promotionId, businessId, options = {}) {
    try {
      // Crear URL para la promoción
      const promotionUrl = `${process.env.FRONTEND_URL}/promotion/${promotionId}`;
      
      const qrPayload = {
        type: 'promotion',
        promotionId,
        businessId,
        url: promotionUrl,
        timestamp: Date.now()
      };

      const qrData = JSON.stringify(qrPayload);
      
      const qrOptions = {
        ...this.defaultOptions,
        ...this.typeConfigs.promotion,
        ...options
      };

      const qrBuffer = await QRCode.toBuffer(qrData, qrOptions);
      
      const uploadResult = await imageService.uploadFromBuffer(qrBuffer, {
        folder: 'qr_codes/promotions',
        public_id: `promotion_${promotionId}_${Date.now()}`,
        format: 'png'
      });

      await this.storeQRInfo(`promotion_${promotionId}`, {
        type: 'promotion',
        data: qrPayload,
        imageUrl: uploadResult.url,
        publicId: uploadResult.publicId,
        createdAt: new Date().toISOString()
      });

      return {
        promotionId,
        qrData,
        imageUrl: uploadResult.url,
        publicId: uploadResult.publicId,
        downloadUrl: this.generateDownloadUrl(uploadResult.publicId),
        size: uploadResult.size
      };

    } catch (error) {
      serviceLogger.external('qr-service', 'generate-promotion', 0, false, error);
      throw CommonErrors.SERVICE_UNAVAILABLE('Error generando código QR de la promoción');
    }
  }

  /**
   * Generar código QR para negocio
   */
  async generateBusinessQR(businessId, businessData = {}, options = {}) {
    try {
      const businessUrl = `${process.env.FRONTEND_URL}/business/${businessId}`;
      
      const qrPayload = {
        type: 'business',
        businessId,
        url: businessUrl,
        name: businessData.name || '',
        phone: businessData.phone || '',
        address: businessData.address || '',
        timestamp: Date.now()
      };

      const qrData = JSON.stringify(qrPayload);
      
      const qrOptions = {
        ...this.defaultOptions,
        ...this.typeConfigs.business,
        ...options
      };

      const qrBuffer = await QRCode.toBuffer(qrData, qrOptions);
      
      const uploadResult = await imageService.uploadFromBuffer(qrBuffer, {
        folder: 'qr_codes/businesses',
        public_id: `business_${businessId}_${Date.now()}`,
        format: 'png'
      });

      await this.storeQRInfo(`business_${businessId}`, {
        type: 'business',
        data: qrPayload,
        imageUrl: uploadResult.url,
        publicId: uploadResult.publicId,
        createdAt: new Date().toISOString()
      });

      return {
        businessId,
        qrData,
        imageUrl: uploadResult.url,
        publicId: uploadResult.publicId,
        downloadUrl: this.generateDownloadUrl(uploadResult.publicId),
        size: uploadResult.size
      };

    } catch (error) {
      serviceLogger.external('qr-service', 'generate-business', 0, false, error);
      throw CommonErrors.SERVICE_UNAVAILABLE('Error generando código QR del negocio');
    }
  }

  /**
   * Generar código QR para menú digital
   */
  async generateMenuQR(businessId, menuUrl, options = {}) {
    try {
      const qrPayload = {
        type: 'menu',
        businessId,
        url: menuUrl,
        timestamp: Date.now()
      };

      const qrData = JSON.stringify(qrPayload);
      
      const qrOptions = {
        ...this.defaultOptions,
        ...this.typeConfigs.menu,
        ...options
      };

      const qrBuffer = await QRCode.toBuffer(qrData, qrOptions);
      
      const uploadResult = await imageService.uploadFromBuffer(qrBuffer, {
        folder: 'qr_codes/menus',
        public_id: `menu_${businessId}_${Date.now()}`,
        format: 'png'
      });

      await this.storeQRInfo(`menu_${businessId}`, {
        type: 'menu',
        data: qrPayload,
        imageUrl: uploadResult.url,
        publicId: uploadResult.publicId,
        createdAt: new Date().toISOString()
      });

      return {
        businessId,
        menuUrl,
        qrData,
        imageUrl: uploadResult.url,
        publicId: uploadResult.publicId,
        downloadUrl: this.generateDownloadUrl(uploadResult.publicId),
        size: uploadResult.size
      };

    } catch (error) {
      serviceLogger.external('qr-service', 'generate-menu', 0, false, error);
      throw CommonErrors.SERVICE_UNAVAILABLE('Error generando código QR del menú');
    }
  }

  /**
   * Generar código QR personalizado
   */
  async generateCustomQR(data, type = 'custom', options = {}) {
    try {
      // Validar y sanitizar datos
      const sanitizedData = this.sanitizeQRData(data);
      
      const qrOptions = {
        ...this.defaultOptions,
        ...options
      };

      let qrBuffer;
      
      // Si es texto simple, usar directamente
      if (typeof sanitizedData === 'string') {
        qrBuffer = await QRCode.toBuffer(sanitizedData, qrOptions);
      } else {
        // Si es objeto, convertir a JSON
        qrBuffer = await QRCode.toBuffer(JSON.stringify(sanitizedData), qrOptions);
      }
      
      const uploadResult = await imageService.uploadFromBuffer(qrBuffer, {
        folder: 'qr_codes/custom',
        public_id: `custom_${type}_${Date.now()}`,
        format: 'png'
      });

      const qrId = this.generateQRId();
      await this.storeQRInfo(qrId, {
        type: 'custom',
        data: sanitizedData,
        imageUrl: uploadResult.url,
        publicId: uploadResult.publicId,
        createdAt: new Date().toISOString()
      });

      return {
        qrId,
        data: sanitizedData,
        imageUrl: uploadResult.url,
        publicId: uploadResult.publicId,
        downloadUrl: this.generateDownloadUrl(uploadResult.publicId),
        size: uploadResult.size
      };

    } catch (error) {
      serviceLogger.external('qr-service', 'generate-custom', 0, false, error);
      throw CommonErrors.SERVICE_UNAVAILABLE('Error generando código QR personalizado');
    }
  }

  /**
   * Generar QR con logo/imagen
   */
  async generateQRWithLogo(data, logoUrl, options = {}) {
    try {
      // Generar QR base
      const qrOptions = {
        ...this.defaultOptions,
        width: 400,
        height: 400,
        ...options
      };

      const qrBuffer = await QRCode.toBuffer(data, qrOptions);

      // Aquí se podría implementar la superposición del logo usando Sharp
      // Por simplicidad, devolvemos el QR sin logo por ahora
      // En una implementación completa, se usaría Sharp para superponer el logo

      const uploadResult = await imageService.uploadFromBuffer(qrBuffer, {
        folder: 'qr_codes/branded',
        public_id: `branded_${Date.now()}`,
        format: 'png'
      });

      return {
        imageUrl: uploadResult.url,
        publicId: uploadResult.publicId,
        downloadUrl: this.generateDownloadUrl(uploadResult.publicId),
        size: uploadResult.size
      };

    } catch (error) {
      throw CommonErrors.SERVICE_UNAVAILABLE('Error generando código QR con logo');
    }
  }

  /**
   * Verificar y decodificar código QR
   */
  async verifyQRCode(qrId) {
    try {
      const qrInfo = await this.getQRInfo(qrId);
      
      if (!qrInfo) {
        throw CommonErrors.NOT_FOUND('Código QR', 'Código QR no encontrado o expirado');
      }

      // Verificar si el QR sigue siendo válido
      const isValid = await this.validateQRCode(qrInfo);
      
      return {
        valid: isValid,
        type: qrInfo.type,
        data: qrInfo.data,
        createdAt: qrInfo.createdAt,
        imageUrl: qrInfo.imageUrl
      };

    } catch (error) {
      if (error.isOperational) {
        throw error;
      }
      throw CommonErrors.SERVICE_UNAVAILABLE('Error verificando código QR');
    }
  }

  /**
   * Obtener estadísticas de uso de QR
   */
  async getQRStats(type = null, period = '24h') {
    try {
      const key = type ? `qr_stats:${type}:${period}` : `qr_stats:all:${period}`;
      const stats = await redisClient.get(key);
      
      return stats ? JSON.parse(stats) : {
        generated: 0,
        scanned: 0,
        types: {}
      };

    } catch (error) {
      throw CommonErrors.SERVICE_UNAVAILABLE('Error obteniendo estadísticas de QR');
    }
  }

  /**
   * Eliminar código QR
   */
  async deleteQRCode(qrId) {
    try {
      const qrInfo = await this.getQRInfo(qrId);
      
      if (!qrInfo) {
        throw CommonErrors.NOT_FOUND('Código QR');
      }

      // Eliminar imagen de Cloudinary
      if (qrInfo.publicId) {
        await imageService.deleteImage(qrInfo.publicId);
      }

      // Eliminar información del cache
      await this.removeQRInfo(qrId);

      return { success: true, message: 'Código QR eliminado exitosamente' };

    } catch (error) {
      if (error.isOperational) {
        throw error;
      }
      throw CommonErrors.SERVICE_UNAVAILABLE('Error eliminando código QR');
    }
  }

  /**
   * Registrar escaneo de QR
   */
  async registerQRScan(qrId, userId = null, ip = null) {
    try {
      const scanData = {
        qrId,
        userId,
        ip,
        timestamp: new Date().toISOString(),
        userAgent: null // Se puede agregar desde el request
      };

      // Incrementar contador de escaneos
      const scanKey = `qr_scans:${qrId}`;
      await redisClient.incr(scanKey);
      
      // Almacenar datos del escaneo
      const scanLogKey = `qr_scan_log:${qrId}:${Date.now()}`;
      await redisClient.setex(scanLogKey, 86400, JSON.stringify(scanData)); // 24 horas

      return { success: true, scanCount: await redisClient.get(scanKey) };

    } catch (error) {
      throw CommonErrors.SERVICE_UNAVAILABLE('Error registrando escaneo de QR');
    }
  }

  /**
   * Validar código QR
   */
  async validateQRCode(qrInfo) {
    // Verificar que no haya expirado (si aplica)
    if (qrInfo.expiresAt) {
      const expiryDate = new Date(qrInfo.expiresAt);
      if (expiryDate < new Date()) {
        return false;
      }
    }

    // Verificar según el tipo
    switch (qrInfo.type) {
      case 'coupon':
        // Verificar que el cupón siga activo
        return await this.validateCouponQR(qrInfo.data);
      
      case 'promotion':
        // Verificar que la promoción siga activa
        return await this.validatePromotionQR(qrInfo.data);
      
      default:
        return true;
    }
  }

  /**
   * Validar QR de cupón
   */
  async validateCouponQR(couponData) {
    // Aquí se implementaría la validación específica del cupón
    // Por ejemplo, verificar en la base de datos si el cupón sigue válido
    return true;
  }

  /**
   * Validar QR de promoción
   */
  async validatePromotionQR(promotionData) {
    // Aquí se implementaría la validación específica de la promoción
    return true;
  }

  /**
   * Almacenar información del QR
   */
  async storeQRInfo(qrId, info) {
    const key = `qr_info:${qrId}`;
    await redisClient.setex(key, 86400 * 30, JSON.stringify(info)); // 30 días
  }

  /**
   * Obtener información del QR
   */
  async getQRInfo(qrId) {
    const key = `qr_info:${qrId}`;
    const info = await redisClient.get(key);
    return info ? JSON.parse(info) : null;
  }

  /**
   * Remover información del QR
   */
  async removeQRInfo(qrId) {
    const key = `qr_info:${qrId}`;
    await redisClient.del(key);
  }

  /**
   * Sanitizar datos para QR
   */
  sanitizeQRData(data) {
    if (typeof data === 'string') {
      // Limitar longitud para QR
      return data.length > 1000 ? data.substring(0, 1000) : data;
    }
    
    if (typeof data === 'object') {
      // Remover campos sensibles
      const { password, secret, key, ...sanitized } = data;
      return sanitized;
    }
    
    return data;
  }

  /**
   * Generar ID único para QR
   */
  generateQRId() {
    return crypto.randomBytes(16).toString('hex');
  }

  /**
   * Generar URL de descarga
   */
  generateDownloadUrl(publicId) {
    return `${process.env.API_URL}/api/qr/download/${publicId}`;
  }

  /**
   * Limpiar QRs expirados
   */
  async cleanupExpiredQRs() {
    try {
      // Esta función se ejecutaría en un cron job
      const pattern = 'qr_info:*';
      const keys = await redisClient.keys(pattern);
      
      let cleaned = 0;
      for (const key of keys) {
        const info = await redisClient.get(key);
        if (info) {
          const qrInfo = JSON.parse(info);
          if (qrInfo.expiresAt && new Date(qrInfo.expiresAt) < new Date()) {
            await redisClient.del(key);
            // También eliminar la imagen si es necesario
            if (qrInfo.publicId) {
              try {
                await imageService.deleteImage(qrInfo.publicId);
              } catch (error) {
                // Log pero no fallar el cleanup completo
                console.warn(`Error eliminando imagen QR ${qrInfo.publicId}:`, error.message);
              }
            }
            cleaned++;
          }
        }
      }

      return { cleaned, total: keys.length };

    } catch (error) {
      throw CommonErrors.SERVICE_UNAVAILABLE('Error limpiando códigos QR expirados');
    }
  }
}

// Exportar instancia singleton
export default new QRService();