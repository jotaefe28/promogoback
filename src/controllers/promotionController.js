import Promotion from '../models/Promotion.js';
import Business from '../models/Business.js';
import { CommonErrors, asyncHandler } from '../middleware/errorHandler.js';
import { businessLogger } from '../utils/logger.js';
import imageService from '../services/imageService.js';
import qrService from '../services/qrService.js';
import emailService from '../services/emailService.js';

/**
 * Controlador de promociones
 */
export class PromotionController {
  /**
   * Obtener todas las promociones
   * GET /api/promotions
   */
  static getPromotions = asyncHandler(async (req, res) => {
    const {
      page = 1,
      limit = 20,
      businessId,
      category,
      discountType,
      isActive,
      search,
      lat,
      lon,
      radius = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Construir filtros
    const filters = {};
    if (businessId) filters.businessId = businessId;
    if (category) filters.category = category;
    if (discountType) filters.discountType = discountType;
    if (isActive !== undefined) filters.isActive = isActive === 'true';

    // Solo promociones activas y no expiradas para usuarios normales
    if (req.user?.userType !== 'admin') {
      filters.isActive = true;
      filters.endDate = { $gte: new Date() };
    }

    const options = {
      page: parseInt(page),
      limit: Math.min(parseInt(limit), 100),
      sortBy,
      sortOrder: sortOrder.toLowerCase() === 'asc' ? 'asc' : 'desc'
    };

    let promotions;
    let total;

    // Si hay coordenadas, buscar por proximidad
    if (lat && lon) {
      const result = await Promotion.findNearby(
        parseFloat(lat),
        parseFloat(lon),
        parseFloat(radius),
        filters,
        options
      );
      promotions = result.promotions;
      total = result.total;
    } else if (search) {
      // Búsqueda por texto
      const result = await Promotion.search(search, filters, options);
      promotions = result.promotions;
      total = result.total;
    } else {
      // Listado normal
      const result = await Promotion.findAll(filters, options);
      promotions = result.promotions;
      total = result.total;
    }

    res.json({
      success: true,
      data: {
        promotions,
        pagination: {
          page: options.page,
          limit: options.limit,
          total,
          totalPages: Math.ceil(total / options.limit)
        }
      }
    });
  });

  /**
   * Crear nueva promoción
   * POST /api/promotions
   */
  static createPromotion = asyncHandler(async (req, res) => {
    const {
      businessId,
      title,
      description,
      discountType,
      discountValue,
      category,
      startDate,
      endDate,
      maxRedemptions,
      termsAndConditions,
      isActive = true
    } = req.body;

    const userId = req.user.id;

    // Verificar que el negocio existe y pertenece al usuario
    const business = await Business.findById(businessId);
    if (!business) {
      throw CommonErrors.NOT_FOUND('Negocio');
    }

    if (business.ownerId !== userId && req.user.userType !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para crear promociones en este negocio');
    }

    // Validar fechas
    const start = new Date(startDate);
    const end = new Date(endDate);
    const now = new Date();

    if (start >= end) {
      throw CommonErrors.VALIDATION_ERROR('La fecha de fin debe ser posterior a la fecha de inicio');
    }

    if (end <= now) {
      throw CommonErrors.VALIDATION_ERROR('La fecha de fin debe ser futura');
    }

    // Validar descuento
    if (discountType === 'percentage' && (discountValue <= 0 || discountValue > 100)) {
      throw CommonErrors.VALIDATION_ERROR('El descuento porcentual debe estar entre 1 y 100');
    }

    if (discountType === 'fixed' && discountValue <= 0) {
      throw CommonErrors.VALIDATION_ERROR('El descuento fijo debe ser mayor a 0');
    }

    // Crear promoción
    const promotionData = {
      businessId,
      title,
      description,
      discountType,
      discountValue,
      category,
      startDate: start,
      endDate: end,
      maxRedemptions: maxRedemptions || null,
      termsAndConditions,
      isActive,
      createdBy: userId
    };

    const promotion = await Promotion.create(promotionData);

    // Log de creación
    businessLogger.promotionCreated(businessId, promotion.id, userId);

    res.status(201).json({
      success: true,
      message: 'Promoción creada exitosamente',
      data: {
        promotion
      }
    });
  });

  /**
   * Obtener promoción por ID
   * GET /api/promotions/:id
   */
  static getPromotionById = asyncHandler(async (req, res) => {
    const { id } = req.params;

    const promotion = await Promotion.findById(id);
    if (!promotion) {
      throw CommonErrors.NOT_FOUND('Promoción');
    }

    // Obtener información del negocio
    const business = await Business.findById(promotion.businessId);
    if (business) {
      promotion.business = business;
    }

    res.json({
      success: true,
      data: {
        promotion
      }
    });
  });

  /**
   * Actualizar promoción
   * PUT /api/promotions/:id
   */
  static updatePromotion = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.userType;

    const promotion = await Promotion.findById(id);
    if (!promotion) {
      throw CommonErrors.NOT_FOUND('Promoción');
    }

    // Verificar permisos
    const business = await Business.findById(promotion.businessId);
    if (business.ownerId !== userId && userRole !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para actualizar esta promoción');
    }

    const {
      title,
      description,
      discountType,
      discountValue,
      category,
      startDate,
      endDate,
      maxRedemptions,
      termsAndConditions,
      isActive
    } = req.body;

    // Construir datos de actualización
    const updateData = {};
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (discountType !== undefined) updateData.discountType = discountType;
    if (discountValue !== undefined) updateData.discountValue = discountValue;
    if (category !== undefined) updateData.category = category;
    if (maxRedemptions !== undefined) updateData.maxRedemptions = maxRedemptions;
    if (termsAndConditions !== undefined) updateData.termsAndConditions = termsAndConditions;
    if (isActive !== undefined) updateData.isActive = isActive;

    // Validar fechas si se actualizan
    if (startDate !== undefined || endDate !== undefined) {
      const start = startDate ? new Date(startDate) : promotion.startDate;
      const end = endDate ? new Date(endDate) : promotion.endDate;

      if (start >= end) {
        throw CommonErrors.VALIDATION_ERROR('La fecha de fin debe ser posterior a la fecha de inicio');
      }

      if (startDate !== undefined) updateData.startDate = start;
      if (endDate !== undefined) updateData.endDate = end;
    }

    // Validar descuento si se actualiza
    const finalDiscountType = discountType || promotion.discountType;
    const finalDiscountValue = discountValue !== undefined ? discountValue : promotion.discountValue;

    if (finalDiscountType === 'percentage' && (finalDiscountValue <= 0 || finalDiscountValue > 100)) {
      throw CommonErrors.VALIDATION_ERROR('El descuento porcentual debe estar entre 1 y 100');
    }

    if (finalDiscountType === 'fixed' && finalDiscountValue <= 0) {
      throw CommonErrors.VALIDATION_ERROR('El descuento fijo debe ser mayor a 0');
    }

    const updatedPromotion = await Promotion.update(id, updateData);

    res.json({
      success: true,
      message: 'Promoción actualizada exitosamente',
      data: {
        promotion: updatedPromotion
      }
    });
  });

  /**
   * Eliminar promoción
   * DELETE /api/promotions/:id
   */
  static deletePromotion = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.userType;

    const promotion = await Promotion.findById(id);
    if (!promotion) {
      throw CommonErrors.NOT_FOUND('Promoción');
    }

    // Verificar permisos
    const business = await Business.findById(promotion.businessId);
    if (business.ownerId !== userId && userRole !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para eliminar esta promoción');
    }

    // Soft delete
    await Promotion.update(id, { 
      isActive: false, 
      deletedAt: new Date() 
    });

    res.json({
      success: true,
      message: 'Promoción eliminada exitosamente'
    });
  });

  /**
   * Subir imagen de promoción
   * POST /api/promotions/:id/image
   */
  static uploadImage = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    const promotion = await Promotion.findById(id);
    if (!promotion) {
      throw CommonErrors.NOT_FOUND('Promoción');
    }

    // Verificar permisos
    const business = await Business.findById(promotion.businessId);
    if (business.ownerId !== userId) {
      throw CommonErrors.FORBIDDEN('No tienes permisos para actualizar esta promoción');
    }

    if (!req.file) {
      throw CommonErrors.VALIDATION_ERROR('Archivo de imagen requerido');
    }

    // Eliminar imagen anterior si existe
    if (promotion.imagePublicId) {
      try {
        await imageService.deleteImage(promotion.imagePublicId);
      } catch (error) {
        console.warn('Error eliminando imagen anterior:', error.message);
      }
    }

    const uploadResult = req.file;

    const updatedPromotion = await Promotion.update(id, {
      imageUrl: uploadResult.path,
      imagePublicId: uploadResult.filename
    });

    res.json({
      success: true,
      message: 'Imagen actualizada exitosamente',
      data: {
        promotion: updatedPromotion,
        image: {
          url: uploadResult.path,
          publicId: uploadResult.filename
        }
      }
    });
  });

  /**
   * Subir galería de promoción
   * POST /api/promotions/:id/gallery
   */
  static uploadGallery = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    const promotion = await Promotion.findById(id);
    if (!promotion) {
      throw CommonErrors.NOT_FOUND('Promoción');
    }

    // Verificar permisos
    const business = await Business.findById(promotion.businessId);
    if (business.ownerId !== userId) {
      throw CommonErrors.FORBIDDEN('No tienes permisos para actualizar esta promoción');
    }

    if (!req.files || req.files.length === 0) {
      throw CommonErrors.VALIDATION_ERROR('Al menos una imagen es requerida');
    }

    // Procesar imágenes subidas
    const galleryImages = req.files.map(file => ({
      url: file.path,
      publicId: file.filename
    }));

    // Actualizar galería existente o crear nueva
    const currentGallery = promotion.gallery ? JSON.parse(promotion.gallery) : [];
    const updatedGallery = [...currentGallery, ...galleryImages];

    const updatedPromotion = await Promotion.update(id, {
      gallery: JSON.stringify(updatedGallery)
    });

    res.json({
      success: true,
      message: 'Galería actualizada exitosamente',
      data: {
        promotion: updatedPromotion,
        addedImages: galleryImages
      }
    });
  });

  /**
   * Generar código QR de promoción
   * POST /api/promotions/:id/qr
   */
  static generateQR = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    const promotion = await Promotion.findById(id);
    if (!promotion) {
      throw CommonErrors.NOT_FOUND('Promoción');
    }

    // Verificar permisos
    const business = await Business.findById(promotion.businessId);
    if (business.ownerId !== userId) {
      throw CommonErrors.FORBIDDEN('No tienes permisos para generar QR de esta promoción');
    }

    const qrResult = await qrService.generatePromotionQR(id, promotion.businessId);

    // Actualizar promoción con información del QR
    await Promotion.update(id, {
      qrCodeUrl: qrResult.imageUrl,
      qrCodePublicId: qrResult.publicId
    });

    res.json({
      success: true,
      message: 'Código QR generado exitosamente',
      data: {
        qr: qrResult
      }
    });
  });

  /**
   * Obtener promociones cercanas
   * GET /api/promotions/nearby
   */
  static getNearbyPromotions = asyncHandler(async (req, res) => {
    const { lat, lon, radius = 10, category, limit = 20 } = req.query;

    if (!lat || !lon) {
      throw CommonErrors.VALIDATION_ERROR('Latitud y longitud son requeridas');
    }

    const filters = { 
      isActive: true,
      endDate: { $gte: new Date() }
    };
    if (category) filters.category = category;

    const result = await Promotion.findNearby(
      parseFloat(lat),
      parseFloat(lon),
      parseFloat(radius),
      filters,
      { limit: parseInt(limit) }
    );

    res.json({
      success: true,
      data: {
        promotions: result.promotions,
        center: { latitude: parseFloat(lat), longitude: parseFloat(lon) },
        radius: parseFloat(radius)
      }
    });
  });

  /**
   * Obtener promociones por categoría
   * GET /api/promotions/categories/:category
   */
  static getPromotionsByCategory = asyncHandler(async (req, res) => {
    const { category } = req.params;
    const { page = 1, limit = 20 } = req.query;

    const filters = {
      category,
      isActive: true,
      endDate: { $gte: new Date() }
    };

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await Promotion.findAll(filters, options);

    res.json({
      success: true,
      data: {
        promotions: result.promotions,
        category,
        pagination: {
          page: options.page,
          limit: options.limit,
          total: result.total,
          totalPages: Math.ceil(result.total / options.limit)
        }
      }
    });
  });

  /**
   * Obtener promociones populares
   * GET /api/promotions/popular
   */
  static getPopularPromotions = asyncHandler(async (req, res) => {
    const { limit = 10 } = req.query;

    const promotions = await Promotion.findPopular(parseInt(limit));

    res.json({
      success: true,
      data: {
        promotions
      }
    });
  });

  /**
   * Obtener categorías de promociones
   * GET /api/promotions/categories
   */
  static getCategories = asyncHandler(async (req, res) => {
    const categories = await Promotion.getCategories();

    res.json({
      success: true,
      data: {
        categories
      }
    });
  });

  /**
   * Obtener estadísticas de promoción
   * GET /api/promotions/:id/stats
   */
  static getPromotionStats = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.userType;

    const promotion = await Promotion.findById(id);
    if (!promotion) {
      throw CommonErrors.NOT_FOUND('Promoción');
    }

    // Verificar permisos
    const business = await Business.findById(promotion.businessId);
    if (business.ownerId !== userId && userRole !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para ver las estadísticas de esta promoción');
    }

    const { period = '30d' } = req.query;
    const stats = await Promotion.getStats(id, period);

    res.json({
      success: true,
      data: {
        stats
      }
    });
  });

  /**
   * Obtener promociones del negocio
   * GET /api/promotions/business/:businessId
   */
  static getBusinessPromotions = asyncHandler(async (req, res) => {
    const { businessId } = req.params;
    const { page = 1, limit = 20, includeInactive = false } = req.query;

    // Verificar que el negocio existe
    const business = await Business.findById(businessId);
    if (!business) {
      throw CommonErrors.NOT_FOUND('Negocio');
    }

    const filters = { businessId };
    
    // Si no es el propietario o admin, solo mostrar promociones activas
    if (business.ownerId !== req.user?.id && req.user?.userType !== 'admin') {
      filters.isActive = true;
      filters.endDate = { $gte: new Date() };
    } else if (includeInactive !== 'true') {
      filters.isActive = true;
    }

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await Promotion.findAll(filters, options);

    res.json({
      success: true,
      data: {
        promotions: result.promotions,
        business: {
          id: business.id,
          name: business.name,
          logoUrl: business.logoUrl
        },
        pagination: {
          page: options.page,
          limit: options.limit,
          total: result.total,
          totalPages: Math.ceil(result.total / options.limit)
        }
      }
    });
  });

  /**
   * Notificar promoción a usuarios
   * POST /api/promotions/:id/notify
   */
  static notifyPromotion = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    const promotion = await Promotion.findById(id);
    if (!promotion) {
      throw CommonErrors.NOT_FOUND('Promoción');
    }

    // Verificar permisos
    const business = await Business.findById(promotion.businessId);
    if (business.ownerId !== userId) {
      throw CommonErrors.FORBIDDEN('No tienes permisos para notificar esta promoción');
    }

    // Esta funcionalidad requeriría obtener usuarios interesados
    // Por simplicidad, simulamos el envío
    const notificationsSent = 0; // await sendPromotionNotifications(promotion, business);

    res.json({
      success: true,
      message: `Notificación enviada a ${notificationsSent} usuarios`,
      data: {
        notificationsSent
      }
    });
  });

  /**
   * Activar/Desactivar promoción
   * PATCH /api/promotions/:id/status
   */
  static updatePromotionStatus = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { isActive } = req.body;
    const userId = req.user.id;
    const userRole = req.user.userType;

    if (typeof isActive !== 'boolean') {
      throw CommonErrors.VALIDATION_ERROR('isActive debe ser un valor booleano');
    }

    const promotion = await Promotion.findById(id);
    if (!promotion) {
      throw CommonErrors.NOT_FOUND('Promoción');
    }

    // Verificar permisos
    const business = await Business.findById(promotion.businessId);
    if (business.ownerId !== userId && userRole !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para cambiar el estado de esta promoción');
    }

    const updatedPromotion = await Promotion.update(id, { isActive });

    res.json({
      success: true,
      message: `Promoción ${isActive ? 'activada' : 'desactivada'} exitosamente`,
      data: {
        promotion: updatedPromotion
      }
    });
  });
}

export default PromotionController;