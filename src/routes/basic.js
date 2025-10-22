import express from 'express';

const router = express.Router();

// Ruta de prueba simple
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'PromoGo API is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Información del API
router.get('/info', (req, res) => {
  res.json({
    success: true,
    data: {
      name: 'PromoGo API',
      description: 'Backend para plataforma de cupones y promociones locales',
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      endpoints: {
        health: '/api/health',
        docs: '/api-docs'
      }
    }
  });
});

export default router;