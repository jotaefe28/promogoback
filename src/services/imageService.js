import { v2 as cloudinary } from 'cloudinary';
import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import sharp from 'sharp';
import { CommonErrors } from '../middleware/errorHandler.js';
import { serviceLogger } from '../utils/logger.js';
import crypto from 'crypto';
import path from 'path';

/**
 * Servicio de gestión de imágenes con Cloudinary
 */
export class ImageService {
  constructor() {
    // Configurar Cloudinary
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true
    });

    // Configurar Multer con Cloudinary Storage
    this.storage = new CloudinaryStorage({
      cloudinary: cloudinary,
      params: async (req, file) => {
        return {
          folder: this.getUploadFolder(file.fieldname),
          public_id: this.generatePublicId(file),
          format: this.getOptimalFormat(file.mimetype),
          transformation: await this.getTransformation(file.fieldname)
        };
      }
    });

    // Configuración de Multer
    this.upload = multer({
      storage: this.storage,
      limits: {
        fileSize: this.getMaxFileSize(),
        files: 10 // Máximo 10 archivos por request
      },
      fileFilter: this.fileFilter.bind(this)
    });

    // Configuraciones de transformación por tipo
    this.transformations = {
      avatar: {
        width: 400,
        height: 400,
        crop: 'fill',
        gravity: 'face',
        quality: 'auto:good',
        format: 'webp'
      },
      business_logo: {
        width: 300,
        height: 300,
        crop: 'fit',
        quality: 'auto:good',
        format: 'webp',
        background: 'white'
      },
      business_cover: {
        width: 1200,
        height: 400,
        crop: 'fill',
        quality: 'auto:good',
        format: 'webp'
      },
      promotion_image: {
        width: 800,
        height: 600,
        crop: 'fill',
        quality: 'auto:good',
        format: 'webp'
      },
      promotion_gallery: {
        width: 600,
        height: 400,
        crop: 'fill',
        quality: 'auto:good',
        format: 'webp'
      },
      qr_code: {
        width: 300,
        height: 300,
        crop: 'fit',
        quality: 'auto:best',
        format: 'png'
      }
    };
  }

  /**
   * Middleware para subida de avatar de usuario
   */
  uploadAvatar() {
    return this.upload.single('avatar');
  }

  /**
   * Middleware para subida de logo de negocio
   */
  uploadBusinessLogo() {
    return this.upload.single('logo');
  }

  /**
   * Middleware para subida de imagen de portada de negocio
   */
  uploadBusinessCover() {
    return this.upload.single('cover');
  }

  /**
   * Middleware para subida de imagen de promoción
   */
  uploadPromotionImage() {
    return this.upload.single('image');
  }

  /**
   * Middleware para subida de galería de promoción
   */
  uploadPromotionGallery() {
    return this.upload.array('gallery', 5);
  }

  /**
   * Middleware para subida múltiple de imágenes
   */
  uploadMultiple(fieldName, maxCount = 5) {
    return this.upload.array(fieldName, maxCount);
  }

  /**
   * Subir imagen desde buffer o base64
   */
  async uploadFromBuffer(buffer, options = {}) {
    try {
      const {
        folder = 'general',
        transformation = {},
        public_id = null,
        format = 'webp'
      } = options;

      const uploadOptions = {
        folder: `promogo/${folder}`,
        public_id: public_id || this.generateUniqueId(),
        format,
        quality: 'auto:good',
        ...transformation
      };

      const startTime = Date.now();
      const result = await cloudinary.uploader.upload(
        `data:image/jpeg;base64,${buffer.toString('base64')}`,
        uploadOptions
      );

      const responseTime = Date.now() - startTime;
      
      serviceLogger.upload(
        result.public_id,
        result.bytes,
        true,
        null
      );

      return this.formatUploadResult(result);

    } catch (error) {
      serviceLogger.upload(
        options.public_id || 'unknown',
        0,
        false,
        error
      );

      throw CommonErrors.EXTERNAL_SERVICE_ERROR('subida de imagen', error.message);
    }
  }

  /**
   * Subir imagen desde URL
   */
  async uploadFromUrl(imageUrl, options = {}) {
    try {
      const {
        folder = 'general',
        transformation = {},
        public_id = null
      } = options;

      const uploadOptions = {
        folder: `promogo/${folder}`,
        public_id: public_id || this.generateUniqueId(),
        quality: 'auto:good',
        ...transformation
      };

      const startTime = Date.now();
      const result = await cloudinary.uploader.upload(imageUrl, uploadOptions);
      const responseTime = Date.now() - startTime;

      serviceLogger.upload(
        result.public_id,
        result.bytes,
        true,
        null
      );

      return this.formatUploadResult(result);

    } catch (error) {
      serviceLogger.upload(
        options.public_id || 'unknown',
        0,
        false,
        error
      );

      throw CommonErrors.EXTERNAL_SERVICE_ERROR('subida de imagen desde URL', error.message);
    }
  }

  /**
   * Generar QR code y subirlo
   */
  async generateAndUploadQR(data, options = {}) {
    try {
      const QRCode = await import('qrcode');
      
      const qrOptions = {
        width: 300,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        },
        ...options.qrOptions
      };

      // Generar QR como buffer
      const qrBuffer = await QRCode.toBuffer(data, qrOptions);

      // Subir a Cloudinary
      const uploadResult = await this.uploadFromBuffer(qrBuffer, {
        folder: 'qr_codes',
        transformation: this.transformations.qr_code,
        public_id: options.public_id,
        format: 'png'
      });

      return uploadResult;

    } catch (error) {
      throw CommonErrors.SERVICE_UNAVAILABLE('Error generando código QR');
    }
  }

  /**
   * Optimizar imagen existente
   */
  async optimizeImage(publicId, transformations = {}) {
    try {
      const optimizedUrl = cloudinary.url(publicId, {
        quality: 'auto:good',
        fetch_format: 'auto',
        ...transformations
      });

      return {
        originalUrl: cloudinary.url(publicId),
        optimizedUrl,
        publicId
      };

    } catch (error) {
      throw CommonErrors.EXTERNAL_SERVICE_ERROR('optimización de imagen');
    }
  }

  /**
   * Redimensionar imagen
   */
  async resizeImage(publicId, width, height, cropMode = 'fill') {
    try {
      const resizedUrl = cloudinary.url(publicId, {
        width,
        height,
        crop: cropMode,
        quality: 'auto:good',
        fetch_format: 'auto'
      });

      return {
        url: resizedUrl,
        width,
        height,
        publicId
      };

    } catch (error) {
      throw CommonErrors.EXTERNAL_SERVICE_ERROR('redimensionado de imagen');
    }
  }

  /**
   * Crear múltiples variaciones de una imagen
   */
  async createImageVariations(publicId) {
    const variations = {
      thumbnail: cloudinary.url(publicId, {
        width: 150,
        height: 150,
        crop: 'fill',
        quality: 'auto:good'
      }),
      medium: cloudinary.url(publicId, {
        width: 400,
        height: 300,
        crop: 'fill',
        quality: 'auto:good'
      }),
      large: cloudinary.url(publicId, {
        width: 800,
        height: 600,
        crop: 'fill',
        quality: 'auto:good'
      }),
      original: cloudinary.url(publicId, {
        quality: 'auto:good'
      })
    };

    return variations;
  }

  /**
   * Eliminar imagen
   */
  async deleteImage(publicId) {
    try {
      const result = await cloudinary.uploader.destroy(publicId);
      
      if (result.result === 'ok') {
        serviceLogger.external('cloudinary', 'delete', 0, true);
        return { success: true, publicId };
      } else {
        throw new Error(`Error eliminando imagen: ${result.result}`);
      }

    } catch (error) {
      serviceLogger.external('cloudinary', 'delete', 0, false, error);
      throw CommonErrors.EXTERNAL_SERVICE_ERROR('eliminación de imagen');
    }
  }

  /**
   * Eliminar múltiples imágenes
   */
  async deleteMultipleImages(publicIds) {
    try {
      const result = await cloudinary.api.delete_resources(publicIds);
      
      const deleted = [];
      const failed = [];

      for (const [publicId, status] of Object.entries(result.deleted)) {
        if (status === 'deleted') {
          deleted.push(publicId);
        } else {
          failed.push({ publicId, error: status });
        }
      }

      return { deleted, failed };

    } catch (error) {
      throw CommonErrors.EXTERNAL_SERVICE_ERROR('eliminación múltiple de imágenes');
    }
  }

  /**
   * Obtener información de imagen
   */
  async getImageInfo(publicId) {
    try {
      const result = await cloudinary.api.resource(publicId);
      
      return {
        publicId: result.public_id,
        url: result.secure_url,
        width: result.width,
        height: result.height,
        format: result.format,
        size: result.bytes,
        created: result.created_at,
        tags: result.tags
      };

    } catch (error) {
      if (error.error?.http_code === 404) {
        throw CommonErrors.NOT_FOUND('Imagen');
      }
      throw CommonErrors.EXTERNAL_SERVICE_ERROR('consulta de imagen');
    }
  }

  /**
   * Listar imágenes de una carpeta
   */
  async listImages(folder, maxResults = 20) {
    try {
      const result = await cloudinary.search
        .expression(`folder:promogo/${folder}`)
        .max_results(maxResults)
        .sort_by([['created_at', 'desc']])
        .execute();

      return result.resources.map(resource => ({
        publicId: resource.public_id,
        url: resource.secure_url,
        width: resource.width,
        height: resource.height,
        format: resource.format,
        size: resource.bytes,
        created: resource.created_at
      }));

    } catch (error) {
      throw CommonErrors.EXTERNAL_SERVICE_ERROR('listado de imágenes');
    }
  }

  /**
   * Agregar marca de agua
   */
  async addWatermark(publicId, watermarkOptions = {}) {
    try {
      const {
        text = 'PromoGo',
        position = 'bottom_right',
        opacity = 70,
        fontSize = 20
      } = watermarkOptions;

      const watermarkedUrl = cloudinary.url(publicId, {
        overlay: {
          text,
          font_family: 'Arial',
          font_size: fontSize,
          font_weight: 'bold'
        },
        color: 'white',
        opacity,
        gravity: position,
        x: 10,
        y: 10
      });

      return watermarkedUrl;

    } catch (error) {
      throw CommonErrors.EXTERNAL_SERVICE_ERROR('marca de agua');
    }
  }

  /**
   * Filtro de archivos para Multer
   */
  fileFilter(req, file, cb) {
    const allowedTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/gif'
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(CommonErrors.INVALID_FILE_TYPE(
        ['jpg', 'jpeg', 'png', 'webp', 'gif'],
        'Solo se permiten imágenes en formato JPG, PNG, WebP o GIF'
      ));
    }

    // Validar tamaño mínimo mediante el nombre del archivo
    const minSizes = {
      avatar: { width: 100, height: 100 },
      logo: { width: 100, height: 100 },
      cover: { width: 400, height: 200 },
      image: { width: 300, height: 200 }
    };

    cb(null, true);
  }

  /**
   * Obtener carpeta de subida según el campo
   */
  getUploadFolder(fieldname) {
    const folderMap = {
      avatar: 'avatars',
      logo: 'business/logos',
      cover: 'business/covers',
      image: 'promotions/images',
      gallery: 'promotions/gallery',
      qr: 'qr_codes'
    };

    return `promogo/${folderMap[fieldname] || 'general'}`;
  }

  /**
   * Generar ID público único
   */
  generatePublicId(file) {
    const timestamp = Date.now();
    const random = crypto.randomBytes(8).toString('hex');
    const name = file?.originalname?.split('.')[0]?.slice(0, 20) || 'image';
    return `${name}_${timestamp}_${random}`;
  }

  /**
   * Generar ID único simple
   */
  generateUniqueId() {
    return `${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
  }

  /**
   * Obtener formato óptimo
   */
  getOptimalFormat(mimetype) {
    // Para imágenes con transparencia, mantener PNG
    if (mimetype === 'image/png') {
      return 'png';
    }
    
    // Para el resto, usar WebP para mejor compresión
    return 'webp';
  }

  /**
   * Obtener transformación según el tipo
   */
  async getTransformation(fieldname) {
    return this.transformations[fieldname] || {
      quality: 'auto:good',
      fetch_format: 'auto'
    };
  }

  /**
   * Obtener tamaño máximo de archivo
   */
  getMaxFileSize() {
    const maxSizes = {
      development: 10 * 1024 * 1024, // 10MB
      production: 5 * 1024 * 1024    // 5MB
    };

    return maxSizes[process.env.NODE_ENV] || maxSizes.production;
  }

  /**
   * Formatear resultado de subida
   */
  formatUploadResult(result) {
    return {
      publicId: result.public_id,
      url: result.secure_url,
      width: result.width,
      height: result.height,
      format: result.format,
      size: result.bytes,
      created: result.created_at,
      version: result.version,
      signature: result.signature
    };
  }

  /**
   * Obtener estadísticas de uso de Cloudinary
   */
  async getUsageStats() {
    try {
      const result = await cloudinary.api.usage();
      
      return {
        credits: result.credits,
        bandwidth: result.bandwidth,
        storage: result.storage,
        requests: result.requests,
        transformations: result.transformations
      };

    } catch (error) {
      throw CommonErrors.EXTERNAL_SERVICE_ERROR('estadísticas de uso');
    }
  }

  /**
   * Validar imagen antes de procesar
   */
  async validateImage(file) {
    try {
      const metadata = await sharp(file.buffer).metadata();
      
      const validations = {
        minWidth: 100,
        minHeight: 100,
        maxWidth: 4000,
        maxHeight: 4000,
        maxSize: this.getMaxFileSize()
      };

      if (metadata.width < validations.minWidth || metadata.height < validations.minHeight) {
        throw CommonErrors.VALIDATION_ERROR(
          `La imagen debe tener al menos ${validations.minWidth}x${validations.minHeight} píxeles`
        );
      }

      if (metadata.width > validations.maxWidth || metadata.height > validations.maxHeight) {
        throw CommonErrors.VALIDATION_ERROR(
          `La imagen no puede ser mayor a ${validations.maxWidth}x${validations.maxHeight} píxeles`
        );
      }

      return {
        valid: true,
        metadata: {
          width: metadata.width,
          height: metadata.height,
          format: metadata.format,
          size: metadata.size,
          channels: metadata.channels,
          hasAlpha: metadata.hasAlpha
        }
      };

    } catch (error) {
      if (error.isOperational) {
        throw error;
      }
      throw CommonErrors.VALIDATION_ERROR('Archivo de imagen inválido');
    }
  }
}

// Exportar instancia singleton
export default new ImageService();