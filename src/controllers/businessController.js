import Business from '../models/Business.js';
import User from '../models/User.js';
import { CommonErrors, asyncHandler } from '../middleware/errorHandler.js';
import { businessLogger } from '../utils/logger.js';
import imageService from '../services/imageService.js';
import geoService from '../services/geoService.js';
import qrService from '../services/qrService.js';

/**
 * Controlador de negocios
 */
export class BusinessController {
  /**
   * Obtener todos los negocios
   * GET /api/businesses
   */
  static getBusinesses = asyncHandler(async (req, res) => {
    const { 
      page = 1, 
      limit = 20, 
      category,
      isActive,
      isVerified,
      search,
      lat,
      lon,
      radius = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Construir filtros
    const filters = {};
    if (category) filters.category = category;
    if (isActive !== undefined) filters.isActive = isActive === 'true';
    if (isVerified !== undefined) filters.isVerified = isVerified === 'true';

    // Opciones de paginación y ordenamiento
    const options = {
      page: parseInt(page),
      limit: Math.min(parseInt(limit), 100),
      sortBy,
      sortOrder: sortOrder.toLowerCase() === 'asc' ? 'asc' : 'desc'
    };

    let businesses;
    let total;

    // Si hay coordenadas, buscar por proximidad
    if (lat && lon) {
      const userCoords = geoService.validateCoordinates(lat, lon);
      const result = await Business.findNearby(
        userCoords.latitude, 
        userCoords.longitude, 
        parseFloat(radius),
        filters,
        options
      );
      businesses = result.businesses;
      total = result.total;
    } else if (search) {
      // Búsqueda por texto
      const result = await Business.search(search, filters, options);
      businesses = result.businesses;
      total = result.total;
    } else {
      // Listado normal
      const result = await Business.findAll(filters, options);
      businesses = result.businesses;
      total = result.total;
    }

    res.json({
      success: true,
      data: {
        businesses,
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
   * Crear nuevo negocio
   * POST /api/businesses
   */
  static createBusiness = asyncHandler(async (req, res) => {
    const {
      name,
      description,
      category,
      address,
      latitude,
      longitude,
      phone,
      email,
      website,
      openingHours,
      socialMedia
    } = req.body;

    const ownerId = req.user.id;

    // Verificar que el usuario puede crear negocios
    if (req.user.userType !== 'business_owner' && req.user.userType !== 'admin') {
      throw CommonErrors.FORBIDDEN('Solo los dueños de negocio pueden crear negocios');
    }

    // Validar coordenadas si se proporcionan
    let validatedCoords = null;
    if (latitude && longitude) {
      validatedCoords = geoService.validateCoordinates(latitude, longitude);
    } else if (address) {
      // Geocodificar dirección
      try {
        const geocoded = await geoService.geocodeAddress(address);
        validatedCoords = {
          latitude: geocoded.latitude,
          longitude: geocoded.longitude
        };
      } catch (error) {
        console.warn('Error geocodificando dirección:', error.message);
      }
    }

    // Crear negocio
    const businessData = {
      name,
      description,
      category,
      address,
      latitude: validatedCoords?.latitude,
      longitude: validatedCoords?.longitude,
      phone,
      email,
      website,
      openingHours: JSON.stringify(openingHours),
      socialMedia: JSON.stringify(socialMedia),
      ownerId,
      isActive: true,
      isVerified: false
    };

    const business = await Business.create(businessData);

    // Log de creación
    businessLogger.businessRegistered(business.id, ownerId);

    res.status(201).json({
      success: true,
      message: 'Negocio creado exitosamente',
      data: {
        business
      }
    });
  });

  /**
   * Obtener negocio por ID
   * GET /api/businesses/:id
   */
  static getBusinessById = asyncHandler(async (req, res) => {
    const { id } = req.params;

    const business = await Business.findById(id);
    if (!business) {
      throw CommonErrors.NOT_FOUND('Negocio');
    }

    // Obtener información del propietario (datos públicos)
    const owner = await User.findById(business.ownerId);
    if (owner) {
      business.owner = {
        id: owner.id,
        firstName: owner.firstName,
        lastName: owner.lastName,
        avatarUrl: owner.avatarUrl
      };
    }

    res.json({
      success: true,
      data: {
        business
      }
    });
  });

  /**
   * Actualizar negocio
   * PUT /api/businesses/:id
   */
  static updateBusiness = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.userType;

    const business = await Business.findById(id);
    if (!business) {
      throw CommonErrors.NOT_FOUND('Negocio');
    }

    // Verificar permisos
    if (business.ownerId !== userId && userRole !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para actualizar este negocio');
    }

    const {
      name,
      description,
      category,
      address,
      latitude,
      longitude,
      phone,
      email,
      website,
      openingHours,
      socialMedia,
      isActive,
      isVerified
    } = req.body;

    // Construir datos de actualización
    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (category !== undefined) updateData.category = category;
    if (address !== undefined) updateData.address = address;
    if (phone !== undefined) updateData.phone = phone;
    if (email !== undefined) updateData.email = email;
    if (website !== undefined) updateData.website = website;
    if (openingHours !== undefined) updateData.openingHours = JSON.stringify(openingHours);
    if (socialMedia !== undefined) updateData.socialMedia = JSON.stringify(socialMedia);

    // Validar y actualizar coordenadas
    if (latitude !== undefined && longitude !== undefined) {
      const validatedCoords = geoService.validateCoordinates(latitude, longitude);
      updateData.latitude = validatedCoords.latitude;
      updateData.longitude = validatedCoords.longitude;
    } else if (address !== undefined && (!business.latitude || !business.longitude)) {
      // Geocodificar nueva dirección si no hay coordenadas
      try {
        const geocoded = await geoService.geocodeAddress(address);
        updateData.latitude = geocoded.latitude;
        updateData.longitude = geocoded.longitude;
      } catch (error) {
        console.warn('Error geocodificando dirección:', error.message);
      }
    }

    // Solo admin puede cambiar estado y verificación
    if (userRole === 'admin') {
      if (isActive !== undefined) updateData.isActive = isActive;
      if (isVerified !== undefined) updateData.isVerified = isVerified;
    }

    const updatedBusiness = await Business.update(id, updateData);

    res.json({
      success: true,
      message: 'Negocio actualizado exitosamente',
      data: {
        business: updatedBusiness
      }
    });
  });

  /**
   * Eliminar negocio
   * DELETE /api/businesses/:id
   */
  static deleteBusiness = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.userType;

    const business = await Business.findById(id);
    if (!business) {
      throw CommonErrors.NOT_FOUND('Negocio');
    }

    // Verificar permisos
    if (business.ownerId !== userId && userRole !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para eliminar este negocio');
    }

    // Soft delete
    await Business.update(id, { 
      isActive: false, 
      deletedAt: new Date() 
    });

    res.json({
      success: true,
      message: 'Negocio eliminado exitosamente'
    });
  });

  /**
   * Subir logo del negocio
   * POST /api/businesses/:id/logo
   */
  static uploadLogo = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    const business = await Business.findById(id);
    if (!business) {
      throw CommonErrors.NOT_FOUND('Negocio');
    }

    // Verificar permisos
    if (business.ownerId !== userId) {
      throw CommonErrors.FORBIDDEN('No tienes permisos para actualizar este negocio');
    }

    if (!req.file) {
      throw CommonErrors.VALIDATION_ERROR('Archivo de imagen requerido');
    }

    // Eliminar logo anterior si existe
    if (business.logoPublicId) {
      try {
        await imageService.deleteImage(business.logoPublicId);
      } catch (error) {
        console.warn('Error eliminando logo anterior:', error.message);
      }
    }

    // El archivo ya fue subido por el middleware
    const uploadResult = req.file;

    // Actualizar negocio
    const updatedBusiness = await Business.update(id, {
      logoUrl: uploadResult.path,
      logoPublicId: uploadResult.filename
    });

    res.json({
      success: true,
      message: 'Logo actualizado exitosamente',
      data: {
        business: updatedBusiness,
        logo: {
          url: uploadResult.path,
          publicId: uploadResult.filename
        }
      }
    });
  });

  /**
   * Subir imagen de portada del negocio
   * POST /api/businesses/:id/cover
   */
  static uploadCover = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    const business = await Business.findById(id);
    if (!business) {
      throw CommonErrors.NOT_FOUND('Negocio');
    }

    // Verificar permisos
    if (business.ownerId !== userId) {
      throw CommonErrors.FORBIDDEN('No tienes permisos para actualizar este negocio');
    }

    if (!req.file) {
      throw CommonErrors.VALIDATION_ERROR('Archivo de imagen requerido');
    }

    // Eliminar portada anterior si existe
    if (business.coverPublicId) {
      try {
        await imageService.deleteImage(business.coverPublicId);
      } catch (error) {
        console.warn('Error eliminando portada anterior:', error.message);
      }
    }

    const uploadResult = req.file;

    const updatedBusiness = await Business.update(id, {
      coverUrl: uploadResult.path,
      coverPublicId: uploadResult.filename
    });

    res.json({
      success: true,
      message: 'Portada actualizada exitosamente',
      data: {
        business: updatedBusiness,
        cover: {
          url: uploadResult.path,
          publicId: uploadResult.filename
        }
      }
    });
  });

  /**
   * Generar código QR del negocio
   * POST /api/businesses/:id/qr
   */
  static generateQR = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    const business = await Business.findById(id);
    if (!business) {
      throw CommonErrors.NOT_FOUND('Negocio');
    }

    // Verificar permisos
    if (business.ownerId !== userId) {
      throw CommonErrors.FORBIDDEN('No tienes permisos para generar QR de este negocio');
    }

    const qrResult = await qrService.generateBusinessQR(id, {
      name: business.name,
      phone: business.phone,
      address: business.address
    });

    // Actualizar negocio con información del QR
    await Business.update(id, {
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
   * Buscar negocios cercanos
   * GET /api/businesses/nearby
   */
  static getNearbyBusinesses = asyncHandler(async (req, res) => {
    const { lat, lon, radius = 10, category, limit = 20 } = req.query;

    if (!lat || !lon) {
      throw CommonErrors.VALIDATION_ERROR('Latitud y longitud son requeridas');
    }

    const userCoords = geoService.validateCoordinates(lat, lon);
    
    const filters = { isActive: true };
    if (category) filters.category = category;

    const result = await Business.findNearby(
      userCoords.latitude,
      userCoords.longitude,
      parseFloat(radius),
      filters,
      { limit: parseInt(limit) }
    );

    res.json({
      success: true,
      data: {
        businesses: result.businesses,
        center: userCoords,
        radius: parseFloat(radius)
      }
    });
  });

  /**
   * Obtener categorías de negocios
   * GET /api/businesses/categories
   */
  static getCategories = asyncHandler(async (req, res) => {
    const categories = await Business.getCategories();

    res.json({
      success: true,
      data: {
        categories
      }
    });
  });

  /**
   * Obtener estadísticas del negocio
   * GET /api/businesses/:id/stats
   */
  static getBusinessStats = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.userType;

    const business = await Business.findById(id);
    if (!business) {
      throw CommonErrors.NOT_FOUND('Negocio');
    }

    // Verificar permisos
    if (business.ownerId !== userId && userRole !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para ver las estadísticas de este negocio');
    }

    const { period = '30d' } = req.query;
    const stats = await Business.getStats(id, period);

    res.json({
      success: true,
      data: {
        stats
      }
    });
  });

  /**
   * Obtener negocios del usuario autenticado
   * GET /api/businesses/my-businesses
   */
  static getMyBusinesses = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const { page = 1, limit = 20 } = req.query;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit)
    };

    const result = await Business.findByOwner(userId, options);

    res.json({
      success: true,
      data: {
        businesses: result.businesses,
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
   * Verificar negocio (solo admin)
   * PATCH /api/businesses/:id/verify
   */
  static verifyBusiness = asyncHandler(async (req, res) => {
    const { id } = req.params;

    const business = await Business.findById(id);
    if (!business) {
      throw CommonErrors.NOT_FOUND('Negocio');
    }

    const updatedBusiness = await Business.update(id, { isVerified: true });

    businessLogger.businessVerified(id, req.user.id);

    res.json({
      success: true,
      message: 'Negocio verificado exitosamente',
      data: {
        business: updatedBusiness
      }
    });
  });

  /**
   * Activar/Desactivar negocio (solo admin o propietario)
   * PATCH /api/businesses/:id/status
   */
  static updateBusinessStatus = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { isActive } = req.body;
    const userId = req.user.id;
    const userRole = req.user.userType;

    if (typeof isActive !== 'boolean') {
      throw CommonErrors.VALIDATION_ERROR('isActive debe ser un valor booleano');
    }

    const business = await Business.findById(id);
    if (!business) {
      throw CommonErrors.NOT_FOUND('Negocio');
    }

    // Verificar permisos
    if (business.ownerId !== userId && userRole !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para cambiar el estado de este negocio');
    }

    const updatedBusiness = await Business.update(id, { isActive });

    res.json({
      success: true,
      message: `Negocio ${isActive ? 'activado' : 'desactivado'} exitosamente`,
      data: {
        business: updatedBusiness
      }
    });
  });
}

export default BusinessController;