import { v2 as cloudinary } from 'cloudinary';
import dotenv from 'dotenv';
import logger from '../utils/logger.js';
import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';

dotenv.config();

/**
 * Configuración de Cloudinary
 */
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true
});

/**
 * Verificar configuración de Cloudinary
 */
export const testCloudinaryConnection = async () => {
  try {
    const result = await cloudinary.api.ping();
    if (result.status === 'ok') {
      logger.info('✅ Cloudinary configurado correctamente');
      return true;
    }
    return false;
  } catch (error) {
    logger.error('❌ Error en configuración de Cloudinary:', error.message);
    return false;
  }
};

/**
 * Configuraciones de upload por tipo
 */
const uploadConfigs = {
  // Imágenes de promociones
  promotions: {
    folder: 'promogo/promotions',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [
      { width: 800, height: 600, crop: 'limit', quality: 'auto:good' },
      { fetch_format: 'auto' }
    ],
    max_file_size: 5 * 1024 * 1024, // 5MB
  },
  
  // Logos de negocios
  business_logos: {
    folder: 'promogo/business/logos',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [
      { width: 300, height: 300, crop: 'limit', quality: 'auto:good' },
      { fetch_format: 'auto' }
    ],
    max_file_size: 2 * 1024 * 1024, // 2MB
  },
  
  // Avatares de usuarios
  user_avatars: {
    folder: 'promogo/users/avatars',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [
      { width: 200, height: 200, crop: 'fill', gravity: 'face', quality: 'auto:good' },
      { fetch_format: 'auto' }
    ],
    max_file_size: 1 * 1024 * 1024, // 1MB
  },
  
  // Imágenes de negocios (galería)
  business_gallery: {
    folder: 'promogo/business/gallery',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [
      { width: 1200, height: 800, crop: 'limit', quality: 'auto:good' },
      { fetch_format: 'auto' }
    ],
    max_file_size: 8 * 1024 * 1024, // 8MB
  }
};

/**
 * Crear storage de Multer para Cloudinary
 */
export const createCloudinaryStorage = (type = 'promotions') => {
  const config = uploadConfigs[type] || uploadConfigs.promotions;
  
  return new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
      folder: config.folder,
      allowed_formats: config.allowed_formats,
      transformation: config.transformation,
      public_id: (req, file) => {
        const timestamp = Date.now();
        const randomString = Math.random().toString(36).substring(2, 15);
        return `${timestamp}_${randomString}`;
      }
    }
  });
};

/**
 * Middleware de Multer configurado para diferentes tipos
 */
export const createUploadMiddleware = (type = 'promotions', fieldName = 'image') => {
  const config = uploadConfigs[type] || uploadConfigs.promotions;
  const storage = createCloudinaryStorage(type);
  
  return multer({
    storage: storage,
    fileFilter: (req, file, cb) => {
      // Verificar tipo de archivo
      if (!file.mimetype.startsWith('image/')) {
        return cb(new Error('Solo se permiten archivos de imagen'), false);
      }
      
      // Verificar formato específico
      const fileExtension = file.originalname.split('.').pop().toLowerCase();
      if (!config.allowed_formats.includes(fileExtension)) {
        return cb(new Error(`Formato no permitido. Formatos válidos: ${config.allowed_formats.join(', ')}`), false);
      }
      
      cb(null, true);
    },
    limits: {
      fileSize: config.max_file_size,
      files: 1
    }
  }).single(fieldName);
};

/**
 * Subir imagen directamente (sin Multer)
 */
export const uploadImageDirect = async (imageBuffer, type = 'promotions', customOptions = {}) => {
  try {
    const config = uploadConfigs[type] || uploadConfigs.promotions;
    
    const uploadOptions = {
      folder: config.folder,
      transformation: config.transformation,
      public_id: `${Date.now()}_${Math.random().toString(36).substring(2, 15)}`,
      ...customOptions
    };
    
    const result = await cloudinary.uploader.upload(
      `data:image/jpeg;base64,${imageBuffer.toString('base64')}`,
      uploadOptions
    );
    
    return {
      success: true,
      data: {
        public_id: result.public_id,
        url: result.secure_url,
        width: result.width,
        height: result.height,
        format: result.format,
        bytes: result.bytes
      }
    };
  } catch (error) {
    logger.error('Error subiendo imagen a Cloudinary:', error.message);
    return {
      success: false,
      error: error.message
    };
  }
};

/**
 * Eliminar imagen de Cloudinary
 */
export const deleteImage = async (publicId) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    
    if (result.result === 'ok') {
      logger.info(`Imagen eliminada: ${publicId}`);
      return { success: true };
    }
    
    return { success: false, error: 'No se pudo eliminar la imagen' };
  } catch (error) {
    logger.error('Error eliminando imagen:', error.message);
    return { success: false, error: error.message };
  }
};

/**
 * Optimizar URL de imagen
 */
export const optimizeImageUrl = (url, width = null, height = null, quality = 'auto:good') => {
  try {
    if (!url || !url.includes('cloudinary.com')) {
      return url;
    }
    
    let transformation = `f_auto,q_${quality}`;
    
    if (width) {
      transformation += `,w_${width}`;
    }
    
    if (height) {
      transformation += `,h_${height}`;
    }
    
    // Insertar transformación en la URL
    const urlParts = url.split('/upload/');
    if (urlParts.length === 2) {
      return `${urlParts[0]}/upload/${transformation}/${urlParts[1]}`;
    }
    
    return url;
  } catch (error) {
    logger.error('Error optimizando URL de imagen:', error.message);
    return url;
  }
};

/**
 * Generar múltiples tamaños de imagen
 */
export const generateImageSizes = (baseUrl) => {
  if (!baseUrl || !baseUrl.includes('cloudinary.com')) {
    return { original: baseUrl };
  }
  
  return {
    original: baseUrl,
    large: optimizeImageUrl(baseUrl, 800, 600),
    medium: optimizeImageUrl(baseUrl, 400, 300),
    small: optimizeImageUrl(baseUrl, 200, 150),
    thumbnail: optimizeImageUrl(baseUrl, 100, 100)
  };
};

/**
 * Obtener información de imagen
 */
export const getImageInfo = async (publicId) => {
  try {
    const result = await cloudinary.api.resource(publicId);
    return {
      success: true,
      data: {
        public_id: result.public_id,
        url: result.secure_url,
        width: result.width,
        height: result.height,
        format: result.format,
        bytes: result.bytes,
        created_at: result.created_at
      }
    };
  } catch (error) {
    logger.error('Error obteniendo información de imagen:', error.message);
    return { success: false, error: error.message };
  }
};

/**
 * Listar imágenes por carpeta
 */
export const listImagesByFolder = async (folder, maxResults = 100) => {
  try {
    const result = await cloudinary.search
      .expression(`folder:${folder}`)
      .sort_by([['created_at', 'desc']])
      .max_results(maxResults)
      .execute();
    
    return {
      success: true,
      data: result.resources.map(resource => ({
        public_id: resource.public_id,
        url: resource.secure_url,
        width: resource.width,
        height: resource.height,
        format: resource.format,
        bytes: resource.bytes,
        created_at: resource.created_at
      }))
    };
  } catch (error) {
    logger.error('Error listando imágenes:', error.message);
    return { success: false, error: error.message };
  }
};

export { cloudinary };
export default cloudinary;