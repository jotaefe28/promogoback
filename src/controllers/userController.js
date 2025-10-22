import User from '../models/User.js';
import { CommonErrors, asyncHandler } from '../middleware/errorHandler.js';
import { businessLogger } from '../utils/logger.js';
import imageService from '../services/imageService.js';

/**
 * Controlador de usuarios
 */
export class UserController {
  /**
   * Obtener todos los usuarios (solo admin)
   * GET /api/users
   */
  static getUsers = asyncHandler(async (req, res) => {
    const { 
      page = 1, 
      limit = 20, 
      userType, 
      isActive, 
      isVerified,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Construir filtros
    const filters = {};
    if (userType) filters.userType = userType;
    if (isActive !== undefined) filters.isActive = isActive === 'true';
    if (isVerified !== undefined) filters.isVerified = isVerified === 'true';

    // Opciones de paginación y ordenamiento
    const options = {
      page: parseInt(page),
      limit: Math.min(parseInt(limit), 100), // Máximo 100 por página
      sortBy,
      sortOrder: sortOrder.toLowerCase() === 'asc' ? 'asc' : 'desc'
    };

    let users;
    let total;

    if (search) {
      // Búsqueda por nombre o email
      const searchResult = await User.search(search, filters, options);
      users = searchResult.users;
      total = searchResult.total;
    } else {
      // Listado normal con filtros
      const result = await User.findAll(filters, options);
      users = result.users;
      total = result.total;
    }

    // Remover datos sensibles
    const sanitizedUsers = users.map(user => {
      const { password, ...userWithoutPassword } = user;
      return userWithoutPassword;
    });

    res.json({
      success: true,
      data: {
        users: sanitizedUsers,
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
   * Obtener usuario por ID
   * GET /api/users/:id
   */
  static getUserById = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const requestingUserId = req.user.id;
    const userRole = req.user.userType;

    // Solo el propio usuario o un admin puede ver los detalles completos
    if (id !== requestingUserId && userRole !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para ver este usuario');
    }

    const user = await User.findById(id);
    if (!user) {
      throw CommonErrors.NOT_FOUND('Usuario');
    }

    // Remover datos sensibles
    const { password, ...userProfile } = user;

    res.json({
      success: true,
      data: {
        user: userProfile
      }
    });
  });

  /**
   * Actualizar usuario por ID (admin o propio usuario)
   * PUT /api/users/:id
   */
  static updateUser = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const requestingUserId = req.user.id;
    const userRole = req.user.userType;

    // Solo el propio usuario o un admin pueden actualizar
    if (id !== requestingUserId && userRole !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para actualizar este usuario');
    }

    const { 
      firstName, 
      lastName, 
      phone, 
      dateOfBirth, 
      isActive, 
      isVerified,
      userType 
    } = req.body;

    // Verificar que el usuario existe
    const existingUser = await User.findById(id);
    if (!existingUser) {
      throw CommonErrors.NOT_FOUND('Usuario');
    }

    // Construir objeto de actualización
    const updateData = {};
    
    // Campos que cualquier usuario puede actualizar
    if (firstName !== undefined) updateData.firstName = firstName;
    if (lastName !== undefined) updateData.lastName = lastName;
    if (phone !== undefined) updateData.phone = phone;
    if (dateOfBirth !== undefined) updateData.dateOfBirth = dateOfBirth;

    // Campos que solo admin puede actualizar
    if (userRole === 'admin') {
      if (isActive !== undefined) updateData.isActive = isActive;
      if (isVerified !== undefined) updateData.isVerified = isVerified;
      if (userType !== undefined) updateData.userType = userType;
    }

    const updatedUser = await User.update(id, updateData);

    // Remover datos sensibles
    const { password, ...userProfile } = updatedUser;

    res.json({
      success: true,
      message: 'Usuario actualizado exitosamente',
      data: {
        user: userProfile
      }
    });
  });

  /**
   * Eliminar usuario (solo admin)
   * DELETE /api/users/:id
   */
  static deleteUser = asyncHandler(async (req, res) => {
    const { id } = req.params;

    const user = await User.findById(id);
    if (!user) {
      throw CommonErrors.NOT_FOUND('Usuario');
    }

    // Soft delete
    await User.update(id, { 
      isActive: false, 
      deletedAt: new Date(),
      email: `deleted_${Date.now()}_${user.email}`
    });

    res.json({
      success: true,
      message: 'Usuario eliminado exitosamente'
    });
  });

  /**
   * Subir avatar del usuario
   * POST /api/users/:id/avatar
   */
  static uploadAvatar = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const requestingUserId = req.user.id;

    // Solo el propio usuario puede subir su avatar
    if (id !== requestingUserId) {
      throw CommonErrors.FORBIDDEN('No puedes actualizar el avatar de otro usuario');
    }

    if (!req.file) {
      throw CommonErrors.VALIDATION_ERROR('Archivo de imagen requerido');
    }

    // Obtener usuario actual
    const user = await User.findById(id);
    if (!user) {
      throw CommonErrors.NOT_FOUND('Usuario');
    }

    // Eliminar avatar anterior si existe
    if (user.avatarPublicId) {
      try {
        await imageService.deleteImage(user.avatarPublicId);
      } catch (error) {
        // Log pero no fallar la operación
        console.warn('Error eliminando avatar anterior:', error.message);
      }
    }

    // El archivo ya fue subido por el middleware de multer
    const uploadResult = req.file;

    // Actualizar usuario con nueva información del avatar
    const updatedUser = await User.update(id, {
      avatarUrl: uploadResult.path,
      avatarPublicId: uploadResult.filename
    });

    // Remover datos sensibles
    const { password, ...userProfile } = updatedUser;

    res.json({
      success: true,
      message: 'Avatar actualizado exitosamente',
      data: {
        user: userProfile,
        avatar: {
          url: uploadResult.path,
          publicId: uploadResult.filename
        }
      }
    });
  });

  /**
   * Eliminar avatar del usuario
   * DELETE /api/users/:id/avatar
   */
  static deleteAvatar = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const requestingUserId = req.user.id;

    // Solo el propio usuario puede eliminar su avatar
    if (id !== requestingUserId) {
      throw CommonErrors.FORBIDDEN('No puedes eliminar el avatar de otro usuario');
    }

    const user = await User.findById(id);
    if (!user) {
      throw CommonErrors.NOT_FOUND('Usuario');
    }

    if (!user.avatarPublicId) {
      throw CommonErrors.NOT_FOUND('Avatar', 'El usuario no tiene avatar');
    }

    // Eliminar imagen de Cloudinary
    await imageService.deleteImage(user.avatarPublicId);

    // Actualizar usuario
    const updatedUser = await User.update(id, {
      avatarUrl: null,
      avatarPublicId: null
    });

    // Remover datos sensibles
    const { password, ...userProfile } = updatedUser;

    res.json({
      success: true,
      message: 'Avatar eliminado exitosamente',
      data: {
        user: userProfile
      }
    });
  });

  /**
   * Obtener estadísticas de usuarios (solo admin)
   * GET /api/users/stats
   */
  static getUserStats = asyncHandler(async (req, res) => {
    const { period = '30d' } = req.query;

    const stats = await User.getStats(period);

    res.json({
      success: true,
      data: {
        stats
      }
    });
  });

  /**
   * Activar/Desactivar usuario (solo admin)
   * PATCH /api/users/:id/status
   */
  static updateUserStatus = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { isActive } = req.body;

    if (typeof isActive !== 'boolean') {
      throw CommonErrors.VALIDATION_ERROR('isActive debe ser un valor booleano');
    }

    const user = await User.findById(id);
    if (!user) {
      throw CommonErrors.NOT_FOUND('Usuario');
    }

    const updatedUser = await User.update(id, { isActive });

    businessLogger.userStatusChanged(id, isActive, req.user.id);

    // Remover datos sensibles
    const { password, ...userProfile } = updatedUser;

    res.json({
      success: true,
      message: `Usuario ${isActive ? 'activado' : 'desactivado'} exitosamente`,
      data: {
        user: userProfile
      }
    });
  });

  /**
   * Verificar email de usuario (solo admin)
   * PATCH /api/users/:id/verify
   */
  static verifyUser = asyncHandler(async (req, res) => {
    const { id } = req.params;

    const user = await User.findById(id);
    if (!user) {
      throw CommonErrors.NOT_FOUND('Usuario');
    }

    if (user.isVerified) {
      return res.json({
        success: true,
        message: 'El usuario ya está verificado'
      });
    }

    const updatedUser = await User.update(id, { isVerified: true });

    businessLogger.userVerified(id, req.user.id);

    // Remover datos sensibles
    const { password, ...userProfile } = updatedUser;

    res.json({
      success: true,
      message: 'Usuario verificado exitosamente',
      data: {
        user: userProfile
      }
    });
  });

  /**
   * Buscar usuarios
   * GET /api/users/search
   */
  static searchUsers = asyncHandler(async (req, res) => {
    const { 
      q, 
      userType, 
      page = 1, 
      limit = 20 
    } = req.query;

    if (!q || q.trim().length < 2) {
      throw CommonErrors.VALIDATION_ERROR('La búsqueda debe tener al menos 2 caracteres');
    }

    const filters = {};
    if (userType) filters.userType = userType;

    const options = {
      page: parseInt(page),
      limit: Math.min(parseInt(limit), 50)
    };

    const result = await User.search(q.trim(), filters, options);

    // Remover datos sensibles
    const sanitizedUsers = result.users.map(user => {
      const { password, email, phone, ...publicUser } = user;
      return publicUser;
    });

    res.json({
      success: true,
      data: {
        users: sanitizedUsers,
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
   * Obtener perfil público de usuario
   * GET /api/users/:id/public
   */
  static getPublicProfile = asyncHandler(async (req, res) => {
    const { id } = req.params;

    const user = await User.findById(id);
    if (!user || !user.isActive) {
      throw CommonErrors.NOT_FOUND('Usuario');
    }

    // Solo datos públicos
    const publicProfile = {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      avatarUrl: user.avatarUrl,
      userType: user.userType,
      createdAt: user.createdAt
    };

    res.json({
      success: true,
      data: {
        user: publicProfile
      }
    });
  });

  /**
   * Obtener actividad reciente del usuario
   * GET /api/users/:id/activity
   */
  static getUserActivity = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const requestingUserId = req.user.id;
    const userRole = req.user.userType;

    // Solo el propio usuario o admin pueden ver la actividad
    if (id !== requestingUserId && userRole !== 'admin') {
      throw CommonErrors.FORBIDDEN('No tienes permisos para ver la actividad de este usuario');
    }

    const { limit = 20 } = req.query;

    const activity = await User.getActivity(id, parseInt(limit));

    res.json({
      success: true,
      data: {
        activity
      }
    });
  });

  /**
   * Exportar usuarios (solo admin)
   * GET /api/users/export
   */
  static exportUsers = asyncHandler(async (req, res) => {
    const { format = 'json', userType, status, from, to } = req.query;

    // Construir filtros
    const filters = {};
    if (userType) filters.userType = userType;
    if (status) filters.isActive = status === 'active';
    if (from || to) {
      filters.createdAt = {};
      if (from) filters.createdAt.gte = new Date(from);
      if (to) filters.createdAt.lte = new Date(to);
    }

    // Obtener usuarios
    const users = await User.findAll({
      where: filters,
      attributes: ['id', 'email', 'firstName', 'lastName', 'userType', 'isActive', 'createdAt'],
      order: [['createdAt', 'DESC']]
    });

    // Formatear datos para exportación
    const exportData = users.map(user => ({
      id: user.id,
      email: user.email,
      nombre: `${user.firstName} ${user.lastName}`,
      tipo: user.userType,
      estado: user.isActive ? 'Activo' : 'Inactivo',
      fechaRegistro: user.createdAt
    }));

    if (format === 'csv') {
      // Convertir a CSV
      const csvHeaders = 'ID,Email,Nombre,Tipo,Estado,Fecha Registro\n';
      const csvData = exportData.map(user => 
        `${user.id},"${user.email}","${user.nombre}","${user.tipo}","${user.estado}","${user.fechaRegistro}"`
      ).join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="usuarios.csv"');
      res.send(csvHeaders + csvData);
    } else {
      // Formato JSON por defecto
      res.json({
        success: true,
        data: {
          users: exportData,
          total: exportData.length,
          exportedAt: new Date().toISOString(),
          filters: filters
        }
      });
    }
  });
}

export default UserController;