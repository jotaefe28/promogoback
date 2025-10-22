import swaggerJSDoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Configuración de Swagger para documentación de API
 */
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'PromoGo API',
      version: '1.0.0',
      description: 'API REST para PromoGo - Plataforma de cupones y promociones locales',
      contact: {
        name: 'Equipo PromoGo',
        email: 'dev@promogo.com',
        url: 'https://promogo.com'
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT'
      }
    },
    servers: [
      {
        url: process.env.BACKEND_URL || 'http://localhost:3000',
        description: 'Servidor de desarrollo'
      },
      {
        url: 'https://api.promogo.com',
        description: 'Servidor de producción'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Token JWT para autenticación'
        },
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'refreshToken',
          description: 'Cookie con refresh token'
        }
      },
      schemas: {
        // Esquemas de respuesta comunes
        ApiResponse: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              description: 'Indica si la operación fue exitosa'
            },
            message: {
              type: 'string',
              description: 'Mensaje descriptivo de la respuesta'
            },
            data: {
              type: 'object',
              description: 'Datos de respuesta'
            }
          }
        },
        ApiError: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              example: false
            },
            message: {
              type: 'string',
              description: 'Mensaje de error'
            },
            error: {
              type: 'string',
              description: 'Detalles del error'
            },
            code: {
              type: 'integer',
              description: 'Código de error HTTP'
            }
          }
        },
        PaginatedResponse: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              example: true
            },
            data: {
              type: 'array',
              items: {
                type: 'object'
              }
            },
            pagination: {
              type: 'object',
              properties: {
                page: {
                  type: 'integer',
                  description: 'Página actual'
                },
                limit: {
                  type: 'integer',
                  description: 'Elementos por página'
                },
                total: {
                  type: 'integer',
                  description: 'Total de elementos'
                },
                pages: {
                  type: 'integer',
                  description: 'Total de páginas'
                }
              }
            }
          }
        },
        
        // Esquemas de entidades
        User: {
          type: 'object',
          properties: {
            id: {
              type: 'integer',
              description: 'ID único del usuario'
            },
            email: {
              type: 'string',
              format: 'email',
              description: 'Email del usuario'
            },
            name: {
              type: 'string',
              description: 'Nombre completo del usuario'
            },
            phone: {
              type: 'string',
              description: 'Teléfono del usuario'
            },
            avatar: {
              type: 'string',
              description: 'URL del avatar del usuario'
            },
            role: {
              type: 'string',
              enum: ['user', 'business', 'admin'],
              description: 'Rol del usuario'
            },
            location: {
              type: 'object',
              properties: {
                latitude: { type: 'number' },
                longitude: { type: 'number' },
                address: { type: 'string' }
              }
            },
            preferences: {
              type: 'object',
              properties: {
                categories: {
                  type: 'array',
                  items: { type: 'integer' }
                },
                notifications: { type: 'boolean' },
                radius: { type: 'integer' }
              }
            },
            emailVerified: {
              type: 'boolean',
              description: 'Estado de verificación del email'
            },
            isActive: {
              type: 'boolean',
              description: 'Estado activo del usuario'
            },
            createdAt: {
              type: 'string',
              format: 'date-time'
            },
            updatedAt: {
              type: 'string',
              format: 'date-time'
            }
          }
        },
        
        Business: {
          type: 'object',
          properties: {
            id: {
              type: 'integer',
              description: 'ID único del negocio'
            },
            userId: {
              type: 'integer',
              description: 'ID del usuario propietario'
            },
            name: {
              type: 'string',
              description: 'Nombre del negocio'
            },
            description: {
              type: 'string',
              description: 'Descripción del negocio'
            },
            logo: {
              type: 'string',
              description: 'URL del logo'
            },
            images: {
              type: 'array',
              items: { type: 'string' },
              description: 'URLs de imágenes del negocio'
            },
            category: {
              type: 'string',
              description: 'Categoría del negocio'
            },
            location: {
              type: 'object',
              properties: {
                latitude: { type: 'number' },
                longitude: { type: 'number' },
                address: { type: 'string' },
                city: { type: 'string' },
                state: { type: 'string' },
                zipCode: { type: 'string' }
              }
            },
            contact: {
              type: 'object',
              properties: {
                phone: { type: 'string' },
                email: { type: 'string' },
                website: { type: 'string' },
                socialMedia: {
                  type: 'object',
                  properties: {
                    facebook: { type: 'string' },
                    instagram: { type: 'string' },
                    twitter: { type: 'string' }
                  }
                }
              }
            },
            hours: {
              type: 'object',
              description: 'Horarios de operación'
            },
            isVerified: {
              type: 'boolean',
              description: 'Estado de verificación del negocio'
            },
            isActive: {
              type: 'boolean',
              description: 'Estado activo del negocio'
            },
            rating: {
              type: 'number',
              description: 'Calificación promedio'
            },
            totalPromotions: {
              type: 'integer',
              description: 'Total de promociones activas'
            },
            createdAt: {
              type: 'string',
              format: 'date-time'
            },
            updatedAt: {
              type: 'string',
              format: 'date-time'
            }
          }
        },
        
        Promotion: {
          type: 'object',
          properties: {
            id: {
              type: 'integer',
              description: 'ID único de la promoción'
            },
            businessId: {
              type: 'integer',
              description: 'ID del negocio'
            },
            title: {
              type: 'string',
              description: 'Título de la promoción'
            },
            description: {
              type: 'string',
              description: 'Descripción detallada'
            },
            image: {
              type: 'string',
              description: 'URL de la imagen'
            },
            category: {
              type: 'string',
              description: 'Categoría de la promoción'
            },
            discountType: {
              type: 'string',
              enum: ['percentage', 'fixed', 'bogo', 'freebie'],
              description: 'Tipo de descuento'
            },
            discountValue: {
              type: 'number',
              description: 'Valor del descuento'
            },
            originalPrice: {
              type: 'number',
              description: 'Precio original'
            },
            finalPrice: {
              type: 'number',
              description: 'Precio final'
            },
            validFrom: {
              type: 'string',
              format: 'date-time',
              description: 'Fecha de inicio'
            },
            validUntil: {
              type: 'string',
              format: 'date-time',
              description: 'Fecha de vencimiento'
            },
            maxUses: {
              type: 'integer',
              description: 'Usos máximos'
            },
            usedCount: {
              type: 'integer',
              description: 'Usos actuales'
            },
            radius: {
              type: 'integer',
              description: 'Radio de alcance en metros'
            },
            status: {
              type: 'string',
              enum: ['draft', 'active', 'paused', 'expired', 'rejected'],
              description: 'Estado de la promoción'
            },
            termsAndConditions: {
              type: 'string',
              description: 'Términos y condiciones'
            },
            isApproved: {
              type: 'boolean',
              description: 'Estado de aprobación por admin'
            },
            isFeatured: {
              type: 'boolean',
              description: 'Promoción destacada'
            },
            business: {
              $ref: '#/components/schemas/Business'
            },
            distance: {
              type: 'number',
              description: 'Distancia en metros (en búsquedas por ubicación)'
            },
            createdAt: {
              type: 'string',
              format: 'date-time'
            },
            updatedAt: {
              type: 'string',
              format: 'date-time'
            }
          }
        },
        
        Coupon: {
          type: 'object',
          properties: {
            id: {
              type: 'integer',
              description: 'ID único del cupón'
            },
            code: {
              type: 'string',
              description: 'Código único del cupón'
            },
            promotionId: {
              type: 'integer',
              description: 'ID de la promoción asociada'
            },
            userId: {
              type: 'integer',
              description: 'ID del usuario que generó el cupón'
            },
            businessId: {
              type: 'integer',
              description: 'ID del negocio'
            },
            qrCode: {
              type: 'string',
              description: 'URL del código QR'
            },
            status: {
              type: 'string',
              enum: ['active', 'used', 'expired', 'cancelled'],
              description: 'Estado del cupón'
            },
            generatedAt: {
              type: 'string',
              format: 'date-time',
              description: 'Fecha de generación'
            },
            usedAt: {
              type: 'string',
              format: 'date-time',
              description: 'Fecha de uso'
            },
            expiresAt: {
              type: 'string',
              format: 'date-time',
              description: 'Fecha de expiración'
            },
            promotion: {
              $ref: '#/components/schemas/Promotion'
            },
            user: {
              $ref: '#/components/schemas/User'
            },
            business: {
              $ref: '#/components/schemas/Business'
            }
          }
        }
      },
      
      parameters: {
        PageParam: {
          name: 'page',
          in: 'query',
          description: 'Número de página',
          schema: {
            type: 'integer',
            minimum: 1,
            default: 1
          }
        },
        LimitParam: {
          name: 'limit',
          in: 'query',
          description: 'Elementos por página',
          schema: {
            type: 'integer',
            minimum: 1,
            maximum: 100,
            default: 20
          }
        },
        LatitudeParam: {
          name: 'lat',
          in: 'query',
          description: 'Latitud para búsqueda geográfica',
          required: true,
          schema: {
            type: 'number',
            minimum: -90,
            maximum: 90
          }
        },
        LongitudeParam: {
          name: 'lng',
          in: 'query',
          description: 'Longitud para búsqueda geográfica',
          required: true,
          schema: {
            type: 'number',
            minimum: -180,
            maximum: 180
          }
        },
        RadiusParam: {
          name: 'radius',
          in: 'query',
          description: 'Radio de búsqueda en metros',
          schema: {
            type: 'integer',
            minimum: 100,
            maximum: 50000,
            default: 10000
          }
        }
      },
      
      responses: {
        UnauthorizedError: {
          description: 'Token de acceso requerido o inválido',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/ApiError'
              },
              example: {
                success: false,
                message: 'Token de acceso requerido',
                error: 'Unauthorized',
                code: 401
              }
            }
          }
        },
        ForbiddenError: {
          description: 'Acceso denegado',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/ApiError'
              },
              example: {
                success: false,
                message: 'No tienes permisos para acceder a este recurso',
                error: 'Forbidden',
                code: 403
              }
            }
          }
        },
        NotFoundError: {
          description: 'Recurso no encontrado',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/ApiError'
              },
              example: {
                success: false,
                message: 'Recurso no encontrado',
                error: 'Not Found',
                code: 404
              }
            }
          }
        },
        ValidationError: {
          description: 'Error de validación',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/ApiError'
              },
              example: {
                success: false,
                message: 'Datos de entrada inválidos',
                error: 'Validation Error',
                code: 400
              }
            }
          }
        },
        RateLimitError: {
          description: 'Límite de solicitudes excedido',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/ApiError'
              },
              example: {
                success: false,
                message: 'Demasiadas solicitudes, intenta más tarde',
                error: 'Rate Limit Exceeded',
                code: 429
              }
            }
          }
        }
      }
    },
    
    security: [
      {
        bearerAuth: []
      }
    ],
    
    tags: [
      {
        name: 'Auth',
        description: 'Endpoints de autenticación y autorización'
      },
      {
        name: 'Users',
        description: 'Gestión de usuarios'
      },
      {
        name: 'Businesses',
        description: 'Gestión de negocios'
      },
      {
        name: 'Promotions',
        description: 'Gestión de promociones'
      },
      {
        name: 'Coupons',
        description: 'Gestión de cupones'
      },
      {
        name: 'Categories',
        description: 'Gestión de categorías'
      }
    ]
  },
  apis: [
    './src/routes/*.js',
    './src/controllers/*.js',
    './src/models/*.js'
  ]
};

// Generar especificación de Swagger
const swaggerSpec = swaggerJSDoc(swaggerOptions);

/**
 * Configurar Swagger UI con opciones personalizadas
 */
export const swaggerUiOptions = {
  customCss: `
    .swagger-ui .topbar { display: none }
    .swagger-ui .info { margin: 50px 0 }
    .swagger-ui .info .title { color: #3b82f6 }
  `,
  customSiteTitle: 'PromoGo API Documentation',
  customfavIcon: '/favicon.ico',
  swaggerOptions: {
    persistAuthorization: true,
    displayRequestDuration: true,
    docExpansion: 'none',
    filter: true,
    showExtensions: true,
    showCommonExtensions: true,
    defaultModelsExpandDepth: 2,
    defaultModelExpandDepth: 2
  }
};

/**
 * Middleware para servir documentación de Swagger
 */
export const setupSwagger = (app) => {
  // Servir documentación en /api-docs
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, swaggerUiOptions));
  
  // Endpoint para obtener el JSON de la especificación
  app.get('/api-docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });
};

export { swaggerSpec };
export default swaggerSpec;