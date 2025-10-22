import nodemailer from 'nodemailer';
import handlebars from 'handlebars';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { CommonErrors } from '../middleware/errorHandler.js';
import { serviceLogger } from '../utils/logger.js';
import redisClient from '../config/redis.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Servicio de envío de emails
 */
export class EmailService {
  constructor() {
    this.transporter = null;
    this.templates = new Map();
    this.initialize();
  }

  /**
   * Inicializar servicio de email
   */
  async initialize() {
    await this.createTransporter();
    await this.loadTemplates();
  }

  /**
   * Crear transporter de nodemailer
   */
  async createTransporter() {
    try {
      // Configuración para diferentes proveedores
      const emailConfig = this.getEmailConfig();
      
      this.transporter = nodemailer.createTransporter(emailConfig);

      // Verificar conexión
      await this.transporter.verify();
      
      serviceLogger.external('email', 'connection', 0, true);
      
    } catch (error) {
      serviceLogger.external('email', 'connection', 0, false, error);
      throw CommonErrors.EXTERNAL_SERVICE_ERROR('servicio de email', 'Error conectando al servidor de email');
    }
  }

  /**
   * Obtener configuración de email según el proveedor
   */
  getEmailConfig() {
    const provider = process.env.EMAIL_PROVIDER || 'smtp';

    switch (provider) {
      case 'gmail':
        return {
          service: 'gmail',
          auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_APP_PASSWORD // App password, no contraseña normal
          }
        };

      case 'outlook':
        return {
          service: 'hotmail',
          auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASSWORD
          }
        };

      case 'sendgrid':
        return {
          host: 'smtp.sendgrid.net',
          port: 587,
          secure: false,
          auth: {
            user: 'apikey',
            pass: process.env.SENDGRID_API_KEY
          }
        };

      case 'mailgun':
        return {
          host: 'smtp.mailgun.org',
          port: 587,
          secure: false,
          auth: {
            user: process.env.MAILGUN_SMTP_LOGIN,
            pass: process.env.MAILGUN_SMTP_PASSWORD
          }
        };

      case 'smtp':
      default:
        return {
          host: process.env.SMTP_HOST,
          port: parseInt(process.env.SMTP_PORT) || 587,
          secure: process.env.SMTP_SECURE === 'true',
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASSWORD
          },
          tls: {
            rejectUnauthorized: process.env.NODE_ENV === 'production'
          }
        };
    }
  }

  /**
   * Cargar plantillas de email
   */
  async loadTemplates() {
    const templatesDir = path.join(process.cwd(), 'src', 'templates', 'emails');
    
    try {
      await fs.access(templatesDir);
    } catch (error) {
      // Crear directorio de templates si no existe
      await fs.mkdir(templatesDir, { recursive: true });
      await this.createDefaultTemplates(templatesDir);
    }

    try {
      const templateFiles = await fs.readdir(templatesDir);
      
      for (const file of templateFiles) {
        if (file.endsWith('.hbs') || file.endsWith('.handlebars')) {
          const templateName = path.basename(file, path.extname(file));
          const templatePath = path.join(templatesDir, file);
          const templateContent = await fs.readFile(templatePath, 'utf-8');
          
          this.templates.set(templateName, handlebars.compile(templateContent));
        }
      }

      serviceLogger.external('email', 'templates-loaded', 0, true);
      
    } catch (error) {
      serviceLogger.external('email', 'templates-load', 0, false, error);
      console.warn('No se pudieron cargar las plantillas de email:', error.message);
    }
  }

  /**
   * Crear plantillas por defecto
   */
  async createDefaultTemplates(templatesDir) {
    const templates = {
      'verification.hbs': `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Verifica tu cuenta - PromoGo</title>
    <style>
        .container { max-width: 600px; margin: 0 auto; font-family: Arial, sans-serif; }
        .header { background: #007bff; color: white; padding: 20px; text-align: center; }
        .content { padding: 30px 20px; }
        .button { display: inline-block; background: #007bff; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { background: #f8f9fa; padding: 20px; text-align: center; font-size: 14px; color: #666; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>PromoGo</h1>
        </div>
        <div class="content">
            <h2>¡Hola {{firstName}}!</h2>
            <p>Gracias por registrarte en PromoGo. Para completar tu registro, por favor verifica tu dirección de email haciendo clic en el botón de abajo:</p>
            
            <a href="{{verificationUrl}}" class="button">Verificar Email</a>
            
            <p>Si no puedes hacer clic en el botón, copia y pega este enlace en tu navegador:</p>
            <p><a href="{{verificationUrl}}">{{verificationUrl}}</a></p>
            
            <p>Este enlace expirará en 24 horas por motivos de seguridad.</p>
            
            <p>Si no te registraste en PromoGo, puedes ignorar este email.</p>
        </div>
        <div class="footer">
            <p>&copy; 2024 PromoGo. Todos los derechos reservados.</p>
        </div>
    </div>
</body>
</html>`,

      'password-reset.hbs': `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Restablece tu contraseña - PromoGo</title>
    <style>
        .container { max-width: 600px; margin: 0 auto; font-family: Arial, sans-serif; }
        .header { background: #dc3545; color: white; padding: 20px; text-align: center; }
        .content { padding: 30px 20px; }
        .button { display: inline-block; background: #dc3545; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { background: #f8f9fa; padding: 20px; text-align: center; font-size: 14px; color: #666; }
        .warning { background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 20px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>PromoGo</h1>
        </div>
        <div class="content">
            <h2>¡Hola {{firstName}}!</h2>
            <p>Hemos recibido una solicitud para restablecer la contraseña de tu cuenta en PromoGo.</p>
            
            <a href="{{resetUrl}}" class="button">Restablecer Contraseña</a>
            
            <p>Si no puedes hacer clic en el botón, copia y pega este enlace en tu navegador:</p>
            <p><a href="{{resetUrl}}">{{resetUrl}}</a></p>
            
            <div class="warning">
                <strong>⚠️ Importante:</strong>
                <ul>
                    <li>Este enlace expirará en 1 hora por motivos de seguridad</li>
                    <li>Solo funciona una vez</li>
                    <li>Si no solicitaste este cambio, ignora este email</li>
                </ul>
            </div>
        </div>
        <div class="footer">
            <p>&copy; 2024 PromoGo. Todos los derechos reservados.</p>
        </div>
    </div>
</body>
</html>`,

      'welcome.hbs': `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>¡Bienvenido a PromoGo!</title>
    <style>
        .container { max-width: 600px; margin: 0 auto; font-family: Arial, sans-serif; }
        .header { background: #28a745; color: white; padding: 20px; text-align: center; }
        .content { padding: 30px 20px; }
        .button { display: inline-block; background: #28a745; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { background: #f8f9fa; padding: 20px; text-align: center; font-size: 14px; color: #666; }
        .features { background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>¡Bienvenido a PromoGo!</h1>
        </div>
        <div class="content">
            <h2>¡Hola {{firstName}}!</h2>
            <p>¡Tu cuenta ha sido verificada exitosamente! Ya puedes disfrutar de todas las promociones y descuentos que PromoGo tiene para ti.</p>
            
            <div class="features">
                <h3>¿Qué puedes hacer ahora?</h3>
                <ul>
                    <li>✅ Descubrir promociones cerca de ti</li>
                    <li>✅ Canjear cupones de descuento</li>
                    <li>✅ Seguir tus negocios favoritos</li>
                    <li>✅ Recibir notificaciones de nuevas ofertas</li>
                </ul>
            </div>
            
            <a href="{{appUrl}}" class="button">Comenzar a Explorar</a>
            
            <p>Si tienes alguna pregunta, no dudes en contactarnos. ¡Estamos aquí para ayudarte!</p>
        </div>
        <div class="footer">
            <p>&copy; 2024 PromoGo. Todos los derechos reservados.</p>
        </div>
    </div>
</body>
</html>`,

      'promotion-notification.hbs': `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Nueva promoción disponible - PromoGo</title>
    <style>
        .container { max-width: 600px; margin: 0 auto; font-family: Arial, sans-serif; }
        .header { background: #17a2b8; color: white; padding: 20px; text-align: center; }
        .content { padding: 30px 20px; }
        .button { display: inline-block; background: #17a2b8; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { background: #f8f9fa; padding: 20px; text-align: center; font-size: 14px; color: #666; }
        .promotion { background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #17a2b8; }
        .discount { font-size: 24px; font-weight: bold; color: #17a2b8; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎉 Nueva Promoción</h1>
        </div>
        <div class="content">
            <h2>¡Hola {{firstName}}!</h2>
            <p>Hay una nueva promoción disponible que te puede interesar:</p>
            
            <div class="promotion">
                <h3>{{promotionTitle}}</h3>
                <div class="discount">{{discount}}</div>
                <p>{{description}}</p>
                <p><strong>📍 {{businessName}}</strong></p>
                <p><strong>⏰ Válida hasta:</strong> {{expiryDate}}</p>
            </div>
            
            <a href="{{promotionUrl}}" class="button">Ver Promoción</a>
            
            <p>¡No dejes pasar esta oportunidad!</p>
        </div>
        <div class="footer">
            <p>&copy; 2024 PromoGo. Todos los derechos reservados.</p>
            <p><a href="{{unsubscribeUrl}}">Cancelar suscripción</a></p>
        </div>
    </div>
</body>
</html>`
    };

    for (const [filename, content] of Object.entries(templates)) {
      await fs.writeFile(path.join(templatesDir, filename), content.trim());
    }
  }

  /**
   * Enviar email
   */
  async sendEmail({ to, subject, template, context = {}, attachments = [] }) {
    try {
      // Verificar rate limiting por usuario
      await this.checkEmailRateLimit(to);

      let html = '';
      let text = '';

      // Si es una plantilla, compilarla
      if (template && this.templates.has(template)) {
        const compiledTemplate = this.templates.get(template);
        html = compiledTemplate({
          ...context,
          appUrl: process.env.FRONTEND_URL,
          supportEmail: process.env.SUPPORT_EMAIL,
          unsubscribeUrl: `${process.env.FRONTEND_URL}/unsubscribe?email=${encodeURIComponent(to)}`
        });
        text = this.htmlToText(html);
      } else if (context.html) {
        html = context.html;
        text = context.text || this.htmlToText(html);
      } else {
        text = context.text || context.message || '';
      }

      const mailOptions = {
        from: {
          name: process.env.EMAIL_FROM_NAME || 'PromoGo',
          address: process.env.EMAIL_FROM || process.env.EMAIL_USER
        },
        to,
        subject,
        text,
        html,
        attachments
      };

      const startTime = Date.now();
      const info = await this.transporter.sendMail(mailOptions);
      const responseTime = Date.now() - startTime;

      // Incrementar contador de rate limiting
      await this.incrementEmailCounter(to);

      serviceLogger.email(to, subject, true);
      
      return {
        messageId: info.messageId,
        accepted: info.accepted,
        rejected: info.rejected,
        success: true
      };

    } catch (error) {
      serviceLogger.email(to, subject, false, error);
      
      if (error.code === 'EAUTH') {
        throw CommonErrors.EXTERNAL_SERVICE_ERROR('autenticación de email', 'Credenciales de email inválidas');
      }
      
      if (error.code === 'ECONNECTION') {
        throw CommonErrors.SERVICE_UNAVAILABLE('Servicio de email temporalmente no disponible');
      }
      
      throw CommonErrors.EXTERNAL_SERVICE_ERROR('envío de email', error.message);
    }
  }

  /**
   * Enviar email de verificación
   */
  async sendVerificationEmail(user, verificationToken) {
    const verificationUrl = `${process.env.FRONTEND_URL}/verify-email?token=${verificationToken}`;
    
    return await this.sendEmail({
      to: user.email,
      subject: 'Verifica tu cuenta en PromoGo',
      template: 'verification',
      context: {
        firstName: user.firstName,
        verificationUrl
      }
    });
  }

  /**
   * Enviar email de bienvenida
   */
  async sendWelcomeEmail(user) {
    return await this.sendEmail({
      to: user.email,
      subject: '¡Bienvenido a PromoGo!',
      template: 'welcome',
      context: {
        firstName: user.firstName
      }
    });
  }

  /**
   * Enviar email de reset de contraseña
   */
  async sendPasswordResetEmail(user, resetToken) {
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;
    
    return await this.sendEmail({
      to: user.email,
      subject: 'Restablece tu contraseña - PromoGo',
      template: 'password-reset',
      context: {
        firstName: user.firstName,
        resetUrl
      }
    });
  }

  /**
   * Enviar notificación de nueva promoción
   */
  async sendPromotionNotification(user, promotion, business) {
    const promotionUrl = `${process.env.FRONTEND_URL}/promotions/${promotion.id}`;
    
    return await this.sendEmail({
      to: user.email,
      subject: `Nueva promoción: ${promotion.title}`,
      template: 'promotion-notification',
      context: {
        firstName: user.firstName,
        promotionTitle: promotion.title,
        discount: promotion.discount,
        description: promotion.description,
        businessName: business.name,
        expiryDate: new Date(promotion.endDate).toLocaleDateString('es-MX'),
        promotionUrl
      }
    });
  }

  /**
   * Enviar email masivo (con rate limiting)
   */
  async sendBulkEmails(emails, delayMs = 1000) {
    const results = [];
    
    for (let i = 0; i < emails.length; i++) {
      try {
        const result = await this.sendEmail(emails[i]);
        results.push({ ...emails[i], success: true, result });
        
        // Delay entre emails para evitar límites
        if (i < emails.length - 1) {
          await new Promise(resolve => setTimeout(resolve, delayMs));
        }
        
      } catch (error) {
        results.push({ 
          ...emails[i], 
          success: false, 
          error: error.message 
        });
      }
    }
    
    return results;
  }

  /**
   * Verificar rate limiting de emails por usuario
   */
  async checkEmailRateLimit(email) {
    const key = `email_rate_limit:${email}`;
    const count = await redisClient.get(key) || 0;
    
    // Límite: 10 emails por hora por usuario
    if (parseInt(count) >= 10) {
      throw CommonErrors.RATE_LIMIT_EXCEEDED('Límite de emails por hora excedido');
    }
  }

  /**
   * Incrementar contador de rate limiting
   */
  async incrementEmailCounter(email) {
    const key = `email_rate_limit:${email}`;
    const current = await redisClient.incr(key);
    
    if (current === 1) {
      await redisClient.expire(key, 3600); // 1 hora
    }
  }

  /**
   * Convertir HTML a texto plano
   */
  htmlToText(html) {
    return html
      .replace(/<[^>]*>/g, '') // Remover tags HTML
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Validar dirección de email
   */
  validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Obtener estadísticas de envío
   */
  async getEmailStats(period = '24h') {
    const key = `email_stats:${period}`;
    const stats = await redisClient.get(key);
    
    return stats ? JSON.parse(stats) : {
      sent: 0,
      failed: 0,
      delivered: 0,
      bounced: 0
    };
  }

  /**
   * Verificar estado del servicio
   */
  async healthCheck() {
    try {
      await this.transporter.verify();
      return { status: 'healthy', message: 'Servicio de email funcionando correctamente' };
    } catch (error) {
      return { status: 'unhealthy', message: error.message };
    }
  }

  /**
   * Recargar plantillas
   */
  async reloadTemplates() {
    this.templates.clear();
    await this.loadTemplates();
    return { message: 'Plantillas recargadas exitosamente' };
  }
}

// Instancia singleton
const emailService = new EmailService();

// Función de conveniencia para envío rápido
export const sendEmail = async (options) => {
  return await emailService.sendEmail(options);
};

export default emailService;