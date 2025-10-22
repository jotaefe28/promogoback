import Coupon from '../models/Coupon.js';
import Promotion from '../models/Promotion.js';
import Business from '../models/Business.js';
import User from '../models/User.js';
import { CommonErrors, asyncHandler } from '../middleware/errorHandler.js';
import { businessLogger } from '../utils/logger.js';
import qrService from '../services/qrService.js';
import emailService from '../services/emailService.js';

/**
 * Controlador de cupones
 */
export class CouponController {
  /**
   * Obtener todos los cupones
   * GET /api/coupons
   */
  static getCoupons = asyncHandler(async (req, res) => {
    const {
      page = 1,
      limit = 20,
      promotionId,
      businessId,
      userId,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const requestingUserId = req.user.id;
    const userRole = req.user.userType;

    // Construir filtros
    const filters = {};
    if (promotionId) filters.promotionId = promotionId;
    if (businessId) filters.businessId = businessId;
    if (status) filters.status = status;

    // Los usuarios normales solo pueden ver sus propios cupones
    if (userRole !== 'admin') {
      if (userId && userId !== requestingUserId) {
        throw CommonErrors.FORBIDDEN('No puedes ver cupones de otros usuarios');
      }
      filters.userId = requestingUserId;
    } else if (userId) {
      filters.userId = userId;
    }

    const options = {
      page: parseInt(page),
      limit: Math.min(parseInt(limit), 100),
      sortBy,
      sortOrder: sortOrder.toLowerCase() === 'asc' ? 'asc' : 'desc'
    };

    const result = await Coupon.findAll(filters, options);

    res.json({
      success: true,
      data: {
        coupons: result.coupons,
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
   * Generar cupón para una promoción
   * POST /api/coupons/generate
   */
  static generateCoupon = asyncHandler(async (req, res) => {
    const { promotionId } = req.body;
    const userId = req.user.id;

    // Verificar que la promoción existe y está activa
    const promotion = await Promotion.findById(promotionId);
    if (!promotion) {
      throw CommonErrors.NOT_FOUND('Promoción');
    }

    if (!promotion.isActive) {
      throw CommonErrors.BUSINESS_RULE_VIOLATION('La promoción no está activa');
    }

    // Verificar que la promoción no ha expirado
    const now = new Date();
    if (promotion.endDate <= now) {
      throw CommonErrors.BUSINESS_RULE_VIOLATION('La promoción ha expirado');
    }

    if (promotion.startDate > now) {
      throw CommonErrors.BUSINESS_RULE_VIOLATION('La promoción aún no ha comenzado');
    }

    // Verificar límites de redención
    if (promotion.maxRedemptions) {
      const currentRedemptions = await Coupon.countByPromotion(promotionId);
      if (currentRedemptions >= promotion.maxRedemptions) {
        throw CommonErrors.BUSINESS_RULE_VIOLATION('Se ha alcanzado el límite máximo de cupones para esta promoción');
      }
    }

    // Verificar si el usuario ya tiene un cupón activo para esta promoción
    const existingCoupon = await Coupon.findActiveByUserAndPromotion(userId, promotionId);
    if (existingCoupon) {
      throw CommonErrors.BUSINESS_RULE_VIOLATION('Ya tienes un cupón activo para esta promoción');
    }

    // Obtener información del negocio
    const business = await Business.findById(promotion.businessId);
    if (!business) {
      throw CommonErrors.NOT_FOUND('Negocio asociado a la promoción');
    }

    // Generar código único
    const couponCode = Coupon.generateCouponCode();

    // Crear cupón
    const couponData = {
      code: couponCode,
      promotionId,
      businessId: promotion.businessId,
      userId,
      status: 'active',
      generatedAt: new Date(),
      expiresAt: promotion.endDate
    };

    const coupon = await Coupon.create(couponData);

    // Generar código QR
    try {
      const qrResult = await qrService.generateCouponQR(
        couponCode,
        promotionId,
        promotion.businessId
      );

      // Actualizar cupón con información del QR
      await Coupon.update(coupon.id, {
        qrCodeUrl: qrResult.imageUrl,
        qrCodePublicId: qrResult.publicId
      });

      coupon.qrCodeUrl = qrResult.imageUrl;
      coupon.qrCodePublicId = qrResult.publicId;
    } catch (error) {
      console.warn('Error generando QR para cupón:', error.message);
    }

    // Log de generación
    businessLogger.couponGenerated(promotionId, userId, couponCode);

    // Enviar email con el cupón (opcional)
    try {
      const user = await User.findById(userId);
      if (user && user.email) {
        await this.sendCouponEmail(user, coupon, promotion, business);
      }
    } catch (error) {
      console.warn('Error enviando email de cupón:', error.message);
    }

    res.status(201).json({
      success: true,
      message: 'Cupón generado exitosamente',
      data: {
        coupon: {
          ...coupon,
          promotion: {
            id: promotion.id,
            title: promotion.title,
            discountType: promotion.discountType,
            discountValue: promotion.discountValue
          },
          business: {
            id: business.id,
            name: business.name,
            logoUrl: business.logoUrl
          }
        }
      }
    });
  });

  /**
   * Obtener cupón por código
   * GET /api/coupons/:code
   */
  static getCouponByCode = asyncHandler(async (req, res) => {
    const { code } = req.params;
    const userId = req.user.id;
    const userRole = req.user.userType;

    const coupon = await Coupon.findByCode(code);
    if (!coupon) {
      throw CommonErrors.NOT_FOUND('Cupón');
    }

    // Los usuarios normales solo pueden ver sus propios cupones
    if (userRole !== 'admin' && userRole !== 'business_owner' && coupon.userId !== userId) {
      throw CommonErrors.FORBIDDEN('No tienes permisos para ver este cupón');
    }

    // Obtener información adicional
    const promotion = await Promotion.findById(coupon.promotionId);
    const business = await Business.findById(coupon.businessId);
    const user = await User.findById(coupon.userId);

    res.json({
      success: true,
      data: {
        coupon: {
          ...coupon,
          promotion,
          business,
          user: user ? {
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email
          } : null
        }
      }
    });
  });

  /**
   * Validar cupón
   * POST /api/coupons/:code/validate
   */
  static validateCoupon = asyncHandler(async (req, res) => {
    const { code } = req.params;
    const userId = req.user.id;

    const validation = await Coupon.validateCoupon(code, userId);

    res.json({
      success: true,
      data: {
        validation
      }
    });
  });

  /**
   * Redimir cupón
   * POST /api/coupons/:code/redeem
   */
  static redeemCoupon = asyncHandler(async (req, res) => {
    const { code } = req.params;
    const { businessUserId } = req.body; // ID del empleado/dueño del negocio que redime
    const redeemerId = businessUserId || req.user.id;

    const coupon = await Coupon.findByCode(code);
    if (!coupon) {
      throw CommonErrors.NOT_FOUND('Cupón');
    }

    // Verificar que el cupón está activo
    if (coupon.status !== 'active') {
      throw CommonErrors.BUSINESS_RULE_VIOLATION(`El cupón está ${coupon.status}`);
    }

    // Verificar que no ha expirado
    if (coupon.expiresAt && new Date() > coupon.expiresAt) {
      // Marcar como expirado
      await Coupon.update(coupon.id, { status: 'expired' });
      throw CommonErrors.BUSINESS_RULE_VIOLATION('El cupón ha expirado');
    }

    // Verificar que el usuario que redime tiene permisos en el negocio
    const business = await Business.findById(coupon.businessId);
    if (business.ownerId !== req.user.id && req.user.userType !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para redimir cupones de este negocio');
    }

    // Verificar que la promoción sigue activa
    const promotion = await Promotion.findById(coupon.promotionId);
    if (!promotion || !promotion.isActive) {
      throw CommonErrors.BUSINESS_RULE_VIOLATION('La promoción asociada no está activa');
    }

    // Redimir cupón
    const redeemedCoupon = await Coupon.update(coupon.id, {
      status: 'redeemed',
      redeemedAt: new Date(),
      redeemedBy: redeemerId
    });

    // Log de redención
    businessLogger.couponRedeemed(code, coupon.businessId, coupon.userId);

    // Obtener información completa para la respuesta
    const user = await User.findById(coupon.userId);

    res.json({
      success: true,
      message: 'Cupón redimido exitosamente',
      data: {
        coupon: {
          ...redeemedCoupon,
          promotion: {
            id: promotion.id,
            title: promotion.title,
            discountType: promotion.discountType,
            discountValue: promotion.discountValue
          },
          business: {
            id: business.id,
            name: business.name
          },
          user: user ? {
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName
          } : null
        }
      }
    });
  });

  /**
   * Cancelar cupón
   * POST /api/coupons/:code/cancel
   */
  static cancelCoupon = asyncHandler(async (req, res) => {
    const { code } = req.params;
    const userId = req.user.id;
    const userRole = req.user.userType;

    const coupon = await Coupon.findByCode(code);
    if (!coupon) {
      throw CommonErrors.NOT_FOUND('Cupón');
    }

    // Solo el propietario del cupón o admin puede cancelarlo
    if (coupon.userId !== userId && userRole !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para cancelar este cupón');
    }

    // Solo se pueden cancelar cupones activos
    if (coupon.status !== 'active') {
      throw CommonErrors.BUSINESS_RULE_VIOLATION(`No se puede cancelar un cupón ${coupon.status}`);
    }

    const cancelledCoupon = await Coupon.update(coupon.id, {
      status: 'cancelled',
      cancelledAt: new Date()
    });

    res.json({
      success: true,
      message: 'Cupón cancelado exitosamente',
      data: {
        coupon: cancelledCoupon
      }
    });
  });

  /**
   * Obtener cupones del usuario autenticado
   * GET /api/coupons/my-coupons
   */
  static getMyCoupons = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const { 
      page = 1, 
      limit = 20, 
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const filters = { userId };
    if (status) filters.status = status;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sortBy,
      sortOrder
    };

    const result = await Coupon.findAll(filters, options);

    // Agregar información de promociones y negocios
    const couponsWithDetails = await Promise.all(
      result.coupons.map(async (coupon) => {
        const [promotion, business] = await Promise.all([
          Promotion.findById(coupon.promotionId),
          Business.findById(coupon.businessId)
        ]);

        return {
          ...coupon,
          promotion: promotion ? {
            id: promotion.id,
            title: promotion.title,
            discountType: promotion.discountType,
            discountValue: promotion.discountValue,
            imageUrl: promotion.imageUrl
          } : null,
          business: business ? {
            id: business.id,
            name: business.name,
            logoUrl: business.logoUrl,
            address: business.address
          } : null
        };
      })
    );

    res.json({
      success: true,
      data: {
        coupons: couponsWithDetails,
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
   * Obtener cupones de un negocio
   * GET /api/coupons/business/:businessId
   */
  static getBusinessCoupons = asyncHandler(async (req, res) => {
    const { businessId } = req.params;
    const userId = req.user.id;
    const userRole = req.user.userType;
    const { 
      page = 1, 
      limit = 20, 
      status,
      userId: filterUserId
    } = req.query;

    // Verificar permisos
    const business = await Business.findById(businessId);
    if (!business) {
      throw CommonErrors.NOT_FOUND('Negocio');
    }

    if (business.ownerId !== userId && userRole !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para ver cupones de este negocio');
    }

    const filters = { businessId };
    if (status) filters.status = status;
    if (filterUserId) filters.userId = filterUserId;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await Coupon.findAll(filters, options);

    res.json({
      success: true,
      data: {
        coupons: result.coupons,
        business: {
          id: business.id,
          name: business.name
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
   * Obtener estadísticas de cupones
   * GET /api/coupons/stats
   */
  static getCouponStats = asyncHandler(async (req, res) => {
    const { businessId, promotionId, period = '30d' } = req.query;
    const userId = req.user.id;
    const userRole = req.user.userType;

    // Verificar permisos si se especifica businessId
    if (businessId) {
      const business = await Business.findById(businessId);
      if (business && business.ownerId !== userId && userRole !== 'admin') {
        throw CommonErrors.FORBIDDEN('No tienes permisos para ver estadísticas de este negocio');
      }
    }

    const filters = {};
    if (businessId) filters.businessId = businessId;
    if (promotionId) filters.promotionId = promotionId;
    if (userRole !== 'admin' && !businessId) {
      // Los usuarios normales solo ven sus propias estadísticas
      filters.userId = userId;
    }

    const stats = await Coupon.getStats(filters, period);

    res.json({
      success: true,
      data: {
        stats
      }
    });
  });

  /**
   * Reenviar QR del cupón por email
   * POST /api/coupons/:code/resend-qr
   */
  static resendQR = asyncHandler(async (req, res) => {
    const { code } = req.params;
    const userId = req.user.id;

    const coupon = await Coupon.findByCode(code);
    if (!coupon) {
      throw CommonErrors.NOT_FOUND('Cupón');
    }

    // Solo el propietario puede reenviar su QR
    if (coupon.userId !== userId) {
      throw CommonErrors.FORBIDDEN('No tienes permisos para reenviar este cupón');
    }

    if (coupon.status !== 'active') {
      throw CommonErrors.BUSINESS_RULE_VIOLATION('Solo se pueden reenviar cupones activos');
    }

    // Obtener información adicional
    const [user, promotion, business] = await Promise.all([
      User.findById(userId),
      Promotion.findById(coupon.promotionId),
      Business.findById(coupon.businessId)
    ]);

    if (!user || !user.email) {
      throw CommonErrors.VALIDATION_ERROR('No se puede enviar email: usuario sin email válido');
    }

    // Enviar email
    await this.sendCouponEmail(user, coupon, promotion, business);

    res.json({
      success: true,
      message: 'QR del cupón reenviado por email exitosamente'
    });
  });

  /**
   * Método auxiliar para enviar email con cupón
   */
  static async sendCouponEmail(user, coupon, promotion, business) {
    try {
      await emailService.sendEmail({
        to: user.email,
        subject: `Tu cupón para ${business.name} - PromoGo`,
        template: 'coupon',
        context: {
          firstName: user.firstName,
          businessName: business.name,
          promotionTitle: promotion.title,
          couponCode: coupon.code,
          discountType: promotion.discountType,
          discountValue: promotion.discountValue,
          expiresAt: coupon.expiresAt,
          qrCodeUrl: coupon.qrCodeUrl,
          businessAddress: business.address,
          termsAndConditions: promotion.termsAndConditions
        }
      });
    } catch (error) {
      console.warn('Error enviando email de cupón:', error.message);
      throw error;
    }
  }

  /**
   * Exportar cupones a CSV (para negocios)
   * GET /api/coupons/business/:businessId/export
   */
  static exportBusinessCoupons = asyncHandler(async (req, res) => {
    const { businessId } = req.params;
    const userId = req.user.id;
    const userRole = req.user.userType;

    // Verificar permisos
    const business = await Business.findById(businessId);
    if (!business) {
      throw CommonErrors.NOT_FOUND('Negocio');
    }

    if (business.ownerId !== userId && userRole !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para exportar cupones de este negocio');
    }

    const { status, startDate, endDate } = req.query;

    const filters = { businessId };
    if (status) filters.status = status;
    if (startDate) filters.createdAt = { $gte: new Date(startDate) };
    if (endDate) {
      filters.createdAt = filters.createdAt || {};
      filters.createdAt.$lte = new Date(endDate);
    }

    const coupons = await Coupon.findAll(filters, { limit: 10000 });

    // Generar CSV
    const csvData = await this.generateCouponsCSV(coupons.coupons);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="cupones_${businessId}_${Date.now()}.csv"`);
    res.send(csvData);
  });

  /**
   * Método auxiliar para generar CSV
   */
  static async generateCouponsCSV(coupons) {
    const headers = [
      'Código',
      'Estado',
      'Usuario',
      'Email',
      'Promoción',
      'Descuento',
      'Generado',
      'Redimido',
      'Expira'
    ].join(',');

    const rows = await Promise.all(
      coupons.map(async (coupon) => {
        const [user, promotion] = await Promise.all([
          User.findById(coupon.userId),
          Promotion.findById(coupon.promotionId)
        ]);

        return [
          coupon.code,
          coupon.status,
          user ? `"${user.firstName} ${user.lastName}"` : '',
          user ? user.email : '',
          promotion ? `"${promotion.title}"` : '',
          promotion ? `${promotion.discountValue}${promotion.discountType === 'percentage' ? '%' : '$'}` : '',
          coupon.generatedAt ? new Date(coupon.generatedAt).toLocaleDateString() : '',
          coupon.redeemedAt ? new Date(coupon.redeemedAt).toLocaleDateString() : '',
          coupon.expiresAt ? new Date(coupon.expiresAt).toLocaleDateString() : ''
        ].join(',');
      })
    );

    return [headers, ...rows].join('\n');
  }
}

export default CouponController;