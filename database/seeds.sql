-- =====================================================
-- PromoGo Database Initial Data
-- Description: Initial system data and sample content
-- =====================================================

USE promogo;

-- Disable foreign key checks temporarily
SET FOREIGN_KEY_CHECKS = 0;

-- =====================================================
-- SYSTEM SETTINGS
-- =====================================================
INSERT INTO system_settings (setting_key, setting_value, setting_type, description, is_public, category) VALUES
('app_name', 'PromoGo', 'string', 'Application name', true, 'general'),
('app_version', '1.0.0', 'string', 'Application version', true, 'general'),
('app_description', 'Platform de promociones y cupones para negocios locales', 'string', 'Application description', true, 'general'),

-- Security settings
('jwt_access_expires', '15m', 'string', 'JWT access token expiration time', false, 'security'),
('jwt_refresh_expires', '7d', 'string', 'JWT refresh token expiration time', false, 'security'),
('password_min_length', '8', 'number', 'Minimum password length', true, 'security'),
('max_login_attempts', '5', 'number', 'Maximum login attempts before lockout', false, 'security'),
('lockout_duration', '15', 'number', 'Account lockout duration in minutes', false, 'security'),

-- Business rules
('max_businesses_per_owner', '10', 'number', 'Maximum businesses per business owner', false, 'business'),
('max_promotions_per_business', '50', 'number', 'Maximum active promotions per business', false, 'business'),
('max_coupons_per_user', '100', 'number', 'Maximum active coupons per user', false, 'business'),
('coupon_code_length', '8', 'number', 'Length of generated coupon codes', false, 'business'),

-- Rate limiting
('rate_limit_auth', '10', 'number', 'Rate limit for auth endpoints (per minute)', false, 'rate_limiting'),
('rate_limit_api', '100', 'number', 'Rate limit for API endpoints (per minute)', false, 'rate_limiting'),
('rate_limit_strict', '5', 'number', 'Rate limit for sensitive endpoints (per minute)', false, 'rate_limiting'),

-- Email settings
('email_from_name', 'PromoGo', 'string', 'Default email sender name', false, 'email'),
('email_from_address', 'noreply@promogo.com', 'string', 'Default email sender address', false, 'email'),
('email_verification_expires', '24h', 'string', 'Email verification token expiration', false, 'email'),

-- File upload settings
('max_file_size', '5242880', 'number', 'Maximum file size in bytes (5MB)', false, 'upload'),
('allowed_image_types', '["jpg", "jpeg", "png", "webp"]', 'json', 'Allowed image file types', false, 'upload'),
('max_images_per_business', '10', 'number', 'Maximum images per business', false, 'upload'),

-- Geolocation settings
('default_search_radius', '10', 'number', 'Default search radius in kilometers', true, 'geo'),
('max_search_radius', '100', 'number', 'Maximum search radius in kilometers', true, 'geo'),

-- Notification settings
('enable_email_notifications', 'true', 'boolean', 'Enable email notifications', false, 'notifications'),
('enable_push_notifications', 'true', 'boolean', 'Enable push notifications', false, 'notifications'),
('enable_sms_notifications', 'false', 'boolean', 'Enable SMS notifications', false, 'notifications'),

-- Analytics settings
('analytics_retention_days', '365', 'number', 'Analytics data retention in days', false, 'analytics'),
('enable_analytics', 'true', 'boolean', 'Enable analytics tracking', false, 'analytics'),

-- Social media links
('social_facebook', 'https://facebook.com/promogo', 'string', 'Facebook page URL', true, 'social'),
('social_twitter', 'https://twitter.com/promogo', 'string', 'Twitter profile URL', true, 'social'),
('social_instagram', 'https://instagram.com/promogo', 'string', 'Instagram profile URL', true, 'social'),

-- Legal settings
('privacy_policy_url', '/privacy-policy', 'string', 'Privacy policy URL', true, 'legal'),
('terms_of_service_url', '/terms-of-service', 'string', 'Terms of service URL', true, 'legal'),
('support_email', 'support@promogo.com', 'string', 'Support email address', true, 'support'),
('support_phone', '+1-555-PROMOGO', 'string', 'Support phone number', true, 'support');

-- =====================================================
-- ADMIN USER
-- =====================================================
INSERT INTO users (
    email, password_hash, first_name, last_name, user_type, 
    is_active, is_verified, email_verified_at, created_at
) VALUES (
    'admin@promogo.com', 
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LeYF6K8VPytnb7HMG', -- password: Admin123!
    'System', 
    'Administrator', 
    'admin', 
    true, 
    true, 
    NOW(), 
    NOW()
);

-- =====================================================
-- SAMPLE BUSINESS OWNERS
-- =====================================================
INSERT INTO users (
    email, password_hash, first_name, last_name, user_type, phone,
    is_active, is_verified, email_verified_at, created_at
) VALUES 
(
    'carlos.restaurant@email.com',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LeYF6K8VPytnb7HMG', -- password: Business123!
    'Carlos', 'García', 'business_owner', '+57-300-123-4567',
    true, true, NOW(), NOW()
),
(
    'maria.salon@email.com',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LeYF6K8VPytnb7HMG',
    'María', 'López', 'business_owner', '+57-301-234-5678',
    true, true, NOW(), NOW()
),
(
    'juan.gym@email.com',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LeYF6K8VPytnb7HMG',
    'Juan', 'Rodríguez', 'business_owner', '+57-302-345-6789',
    true, true, NOW(), NOW()
),
(
    'ana.store@email.com',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LeYF6K8VPytnb7HMG',
    'Ana', 'Martínez', 'business_owner', '+57-303-456-7890',
    true, true, NOW(), NOW()
);

-- =====================================================
-- SAMPLE CUSTOMERS
-- =====================================================
INSERT INTO users (
    email, password_hash, first_name, last_name, user_type, phone,
    date_of_birth, is_active, is_verified, email_verified_at, created_at
) VALUES 
(
    'customer1@email.com',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LeYF6K8VPytnb7HMG', -- password: Customer123!
    'Sofia', 'González', 'customer', '+57-310-111-2222',
    '1995-03-15', true, true, NOW(), NOW()
),
(
    'customer2@email.com',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LeYF6K8VPytnb7HMG',
    'Diego', 'Vargas', 'customer', '+57-311-333-4444',
    '1988-07-22', true, true, NOW(), NOW()
),
(
    'customer3@email.com',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LeYF6K8VPytnb7HMG',
    'Laura', 'Torres', 'customer', '+57-312-555-6666',
    '1992-11-08', true, true, NOW(), NOW()
);

-- =====================================================
-- SAMPLE BUSINESSES
-- =====================================================
INSERT INTO businesses (
    owner_id, name, description, category, address, 
    latitude, longitude, phone, email, website,
    opening_hours, social_media, is_active, is_verified, verified_at
) VALUES 
(
    2, -- Carlos García
    'El Buen Sabor Restaurante',
    'Restaurante de comida tradicional colombiana con más de 20 años de experiencia. Especialistas en bandeja paisa, sancocho y carnes a la parrilla. Ambiente familiar y precios accesibles.',
    'restaurants',
    'Carrera 70 #45-32, Medellín, Colombia',
    6.2442, -75.5812,
    '+57-4-444-5555', 'info@elbuensabor.com', 'https://elbuensabor.com',
    JSON_OBJECT(
        'monday', JSON_OBJECT('open', '11:00', 'close', '22:00', 'closed', false),
        'tuesday', JSON_OBJECT('open', '11:00', 'close', '22:00', 'closed', false),
        'wednesday', JSON_OBJECT('open', '11:00', 'close', '22:00', 'closed', false),
        'thursday', JSON_OBJECT('open', '11:00', 'close', '22:00', 'closed', false),
        'friday', JSON_OBJECT('open', '11:00', 'close', '23:00', 'closed', false),
        'saturday', JSON_OBJECT('open', '11:00', 'close', '23:00', 'closed', false),
        'sunday', JSON_OBJECT('open', '11:00', 'close', '21:00', 'closed', false)
    ),
    JSON_OBJECT(
        'facebook', 'https://facebook.com/elbuensabor',
        'instagram', 'https://instagram.com/elbuensabor',
        'whatsapp', '+57-300-123-4567'
    ),
    true, true, NOW()
),
(
    3, -- María López
    'Belleza Total Salon & Spa',
    'Salón de belleza completo con servicios de peluquería, manicure, pedicure, tratamientos faciales y masajes relajantes. Personal altamente capacitado y productos de primera calidad.',
    'beauty',
    'Calle 33 #70-45, Medellín, Colombia',
    6.2518, -75.5648,
    '+57-4-555-6666', 'citas@bellezatotal.com', 'https://bellezatotal.com',
    JSON_OBJECT(
        'monday', JSON_OBJECT('open', '09:00', 'close', '18:00', 'closed', false),
        'tuesday', JSON_OBJECT('open', '09:00', 'close', '18:00', 'closed', false),
        'wednesday', JSON_OBJECT('open', '09:00', 'close', '18:00', 'closed', false),
        'thursday', JSON_OBJECT('open', '09:00', 'close', '18:00', 'closed', false),
        'friday', JSON_OBJECT('open', '09:00', 'close', '19:00', 'closed', false),
        'saturday', JSON_OBJECT('open', '08:00', 'close', '17:00', 'closed', false),
        'sunday', JSON_OBJECT('closed', true)
    ),
    JSON_OBJECT(
        'facebook', 'https://facebook.com/bellezatotal',
        'instagram', 'https://instagram.com/bellezatotal'
    ),
    true, true, NOW()
),
(
    4, -- Juan Rodríguez
    'PowerFit Gym',
    'Gimnasio moderno con equipos de última tecnología, clases grupales, entrenadores personales certificados y planes nutricionales. Enfocados en ayudarte a alcanzar tus metas fitness.',
    'fitness',
    'Avenida 80 #30-15, Medellín, Colombia',
    6.2476, -75.5431,
    '+57-4-666-7777', 'info@powerfit.com', 'https://powerfit.com',
    JSON_OBJECT(
        'monday', JSON_OBJECT('open', '05:00', 'close', '22:00', 'closed', false),
        'tuesday', JSON_OBJECT('open', '05:00', 'close', '22:00', 'closed', false),
        'wednesday', JSON_OBJECT('open', '05:00', 'close', '22:00', 'closed', false),
        'thursday', JSON_OBJECT('open', '05:00', 'close', '22:00', 'closed', false),
        'friday', JSON_OBJECT('open', '05:00', 'close', '22:00', 'closed', false),
        'saturday', JSON_OBJECT('open', '06:00', 'close', '20:00', 'closed', false),
        'sunday', JSON_OBJECT('open', '07:00', 'close', '18:00', 'closed', false)
    ),
    JSON_OBJECT(
        'facebook', 'https://facebook.com/powerfit',
        'instagram', 'https://instagram.com/powerfit',
        'tiktok', 'https://tiktok.com/@powerfit'
    ),
    true, true, NOW()
),
(
    5, -- Ana Martínez
    'Moda & Estilo Boutique',
    'Boutique de ropa femenina con las últimas tendencias de la moda. Ofrecemos prendas exclusivas, accesorios y asesoría de imagen personalizada para que siempre luzcas espectacular.',
    'retail',
    'Centro Comercial Santafé, Local 205, Medellín, Colombia',
    6.2308, -75.5906,
    '+57-4-777-8888', 'ventas@modayestilo.com', 'https://modayestilo.com',
    JSON_OBJECT(
        'monday', JSON_OBJECT('open', '10:00', 'close', '21:00', 'closed', false),
        'tuesday', JSON_OBJECT('open', '10:00', 'close', '21:00', 'closed', false),
        'wednesday', JSON_OBJECT('open', '10:00', 'close', '21:00', 'closed', false),
        'thursday', JSON_OBJECT('open', '10:00', 'close', '21:00', 'closed', false),
        'friday', JSON_OBJECT('open', '10:00', 'close', '22:00', 'closed', false),
        'saturday', JSON_OBJECT('open', '10:00', 'close', '22:00', 'closed', false),
        'sunday', JSON_OBJECT('open', '11:00', 'close', '20:00', 'closed', false)
    ),
    JSON_OBJECT(
        'facebook', 'https://facebook.com/modayestilo',
        'instagram', 'https://instagram.com/modayestilo'
    ),
    true, true, NOW()
);

-- =====================================================
-- SAMPLE PROMOTIONS
-- =====================================================
INSERT INTO promotions (
    business_id, title, description, discount_type, discount_value,
    promotion_type, target_audience, min_purchase_amount, max_discount_amount,
    max_usages, max_usages_per_user, starts_at, expires_at,
    terms_and_conditions, tags, is_active, is_featured
) VALUES 
(
    1, -- El Buen Sabor
    '50% de descuento en bandeja paisa',
    'Disfruta de nuestra deliciosa bandeja paisa con un 50% de descuento. Incluye frijoles, arroz, carne molida, chicharrón, chorizo, morcilla, huevo frito, arepa y aguacate. ¡Una tradición que no puedes perderte!',
    'percentage', 50.00,
    'limited_time', 'all', 30000.00, 25000.00,
    100, 1, NOW(), DATE_ADD(NOW(), INTERVAL 30 DAY),
    'Válido únicamente para bandeja paisa tradicional. No acumulable con otras promociones. Válido de lunes a viernes.',
    JSON_ARRAY('comida', 'tradicional', 'bandeja-paisa', 'descuento'),
    true, true
),
(
    1, -- El Buen Sabor
    'Almuerzo ejecutivo por $15.000',
    'Almuerzo completo con sopa, plato fuerte, jugo natural y postre por solo $15.000. Disponible de lunes a viernes de 12:00 PM a 3:00 PM.',
    'fixed_amount', 15000.00,
    'loyalty', 'returning_customers', 0.00, NULL,
    200, 5, NOW(), DATE_ADD(NOW(), INTERVAL 60 DAY),
    'Aplica solo en horario de almuerzo. Plato fuerte sujeto a disponibilidad del día.',
    JSON_ARRAY('almuerzo', 'ejecutivo', 'menu-dia'),
    true, false
),
(
    2, -- Belleza Total
    'Manicure + Pedicure por $35.000',
    'Consiente tus manos y pies con nuestro combo especial. Incluye limado, cutícula, esmaltado tradicional y masaje hidratante. ¡Perfecto para cualquier ocasión!',
    'fixed_amount', 35000.00,
    'welcome', 'new_customers', 0.00, NULL,
    50, 1, NOW(), DATE_ADD(NOW(), INTERVAL 45 DAY),
    'Válido únicamente para clientes nuevos. Incluye esmaltado tradicional. Gel polish tiene costo adicional.',
    JSON_ARRAY('manicure', 'pedicure', 'combo', 'nuevos-clientes'),
    true, true
),
(
    2, -- Belleza Total
    '30% descuento en tratamientos faciales',
    'Renueva tu piel con nuestros tratamientos faciales profesionales. Limpieza profunda, hidratación y rejuvenecimiento con productos de alta calidad.',
    'percentage', 30.00,
    'seasonal', 'all', 50000.00, 50000.00,
    75, 2, NOW(), DATE_ADD(NOW(), INTERVAL 90 DAY),
    'Aplica para todos los tratamientos faciales. Requiere cita previa. No incluye productos para llevar.',
    JSON_ARRAY('facial', 'tratamiento', 'piel', 'descuento'),
    true, false
),
(
    3, -- PowerFit Gym
    'Membresía 3 meses por $120.000',
    'Entrena sin límites con nuestra membresía especial de 3 meses. Incluye acceso completo al gimnasio, clases grupales y evaluación física inicial.',
    'fixed_amount', 120000.00,
    'welcome', 'new_customers', 0.00, NULL,
    30, 1, NOW(), DATE_ADD(NOW(), INTERVAL 30 DAY),
    'Válido solo para miembros nuevos. Incluye inducción y plan de entrenamiento básico. No incluye entrenador personal.',
    JSON_ARRAY('membresia', 'gimnasio', 'fitness', 'nuevos'),
    true, true
),
(
    3, -- PowerFit Gym
    'Lleva 2 amigas y paga 1 en clases grupales',
    'Invita a tus amigas a ejercitarse contigo. Por cada 2 amigas que traigas, tú no pagas la clase grupal. ¡Válido para yoga, pilates, zumba y spinning!',
    'buy_x_get_y', 2.00,
    'loyalty', 'returning_customers', 0.00, NULL,
    100, 3, NOW(), DATE_ADD(NOW(), INTERVAL 60 DAY),
    'Las amigas deben ser nuevas en el gimnasio. Aplica solo una vez por día. Requiere reserva previa.',
    JSON_ARRAY('clases-grupales', 'amigos', 'gratis', 'ejercicio'),
    true, false
),
(
    4, -- Moda & Estilo
    'Segunda prenda al 70% de descuento',
    'Compra una prenda y llévate la segunda con 70% de descuento. ¡Renueva tu guardarropa con las últimas tendencias de la moda!',
    'buy_x_get_y', 1.00,
    'clearance', 'all', 80000.00, 200000.00,
    150, 2, NOW(), DATE_ADD(NOW(), INTERVAL 21 DAY),
    'El descuento aplica sobre la prenda de menor valor. No aplica en prendas ya rebajadas o de diseñador.',
    JSON_ARRAY('ropa', 'moda', 'segunda-prenda', 'descuento'),
    true, true
),
(
    4, -- Moda & Estilo
    '25% descuento para estudiantes',
    'Estudiantes universitarios obtienen 25% de descuento en toda la tienda. ¡Presenta tu carnet vigente y luce increíble sin gastar de más!',
    'percentage', 25.00,
    'loyalty', 'students', 0.00, 100000.00,
    200, 1, NOW(), DATE_ADD(NOW(), INTERVAL 180 DAY),
    'Válido únicamente con carnet universitario vigente. No acumulable con otras promociones.',
    JSON_ARRAY('estudiantes', 'descuento', 'universitarios', 'carnet'),
    true, false
);

-- =====================================================
-- SAMPLE COUPONS
-- =====================================================
INSERT INTO coupons (
    code, user_id, business_id, promotion_id, 
    expires_at, metadata
) VALUES 
('ABC12345', 6, 1, 1, DATE_ADD(NOW(), INTERVAL 30 DAY), 
 JSON_OBJECT('source', 'promotion_claim', 'notes', 'Cupón generado automáticamente')),
('DEF67890', 7, 2, 3, DATE_ADD(NOW(), INTERVAL 45 DAY),
 JSON_OBJECT('source', 'promotion_claim', 'notes', 'Cliente nuevo - combo manicure/pedicure')),
('GHI11111', 8, 3, 5, DATE_ADD(NOW(), INTERVAL 30 DAY),
 JSON_OBJECT('source', 'promotion_claim', 'notes', 'Membresía gimnasio 3 meses')),
('JKL22222', 6, 4, 7, DATE_ADD(NOW(), INTERVAL 21 DAY),
 JSON_OBJECT('source', 'promotion_claim', 'notes', 'Segunda prenda con descuento')),
('MNO33333', 7, 1, 2, DATE_ADD(NOW(), INTERVAL 60 DAY),
 JSON_OBJECT('source', 'loyalty_reward', 'notes', 'Cliente frecuente - almuerzo ejecutivo'));

-- =====================================================
-- SAMPLE BUSINESS REVIEWS
-- =====================================================
INSERT INTO business_reviews (
    business_id, user_id, rating, review, is_verified
) VALUES 
(1, 6, 5, 'Excelente comida tradicional. La bandeja paisa es deliciosa y las porciones son muy generosas. El servicio es rápido y el ambiente muy acogedor. ¡Totalmente recomendado!', true),
(1, 7, 4, 'Muy buena comida casera. Los precios son justos y la atención es amable. El sancocho de los fines de semana es espectacular.', true),
(2, 8, 5, 'El mejor salón de belleza de la zona. Las chicas son muy profesionales y siempre quedan hermosas las uñas. Totalmente recomendado para mimarse.', true),
(2, 6, 5, 'Excelente servicio. El tratamiento facial que me hicieron dejó mi piel radiante. El lugar es muy limpio y el personal muy capacitado.', true),
(3, 7, 4, 'Buen gimnasio con equipos modernos. Las clases grupales son dinámicas y los entrenadores muy motivadores. Solo le falta un poco más de ventilación.', true),
(4, 8, 5, 'Hermosa ropa y muy buena calidad. La atención es personalizada y te ayudan a combinar las prendas. Los precios son accesibles para la calidad que ofrecen.', true);

-- =====================================================
-- SAMPLE USER FAVORITES
-- =====================================================
INSERT INTO user_favorites (user_id, business_id, favorite_type) VALUES 
(6, 1, 'business'),
(6, 2, 'business'),
(7, 1, 'business'),
(7, 3, 'business'),
(8, 2, 'business'),
(8, 4, 'business');

INSERT INTO user_favorites (user_id, promotion_id, favorite_type) VALUES 
(6, 1, 'promotion'),
(6, 3, 'promotion'),
(7, 2, 'promotion'),
(7, 5, 'promotion'),
(8, 4, 'promotion'),
(8, 7, 'promotion');

-- =====================================================
-- SAMPLE ANALYTICS EVENTS
-- =====================================================
INSERT INTO analytics_events (
    user_id, event_name, event_category, business_id, promotion_id,
    properties, created_at
) VALUES 
(6, 'promotion_view', 'engagement', 1, 1, JSON_OBJECT('source', 'mobile_app'), DATE_SUB(NOW(), INTERVAL 2 DAY)),
(7, 'promotion_click', 'engagement', 1, 1, JSON_OBJECT('source', 'web'), DATE_SUB(NOW(), INTERVAL 1 DAY)),
(8, 'business_view', 'engagement', 2, NULL, JSON_OBJECT('source', 'mobile_app'), DATE_SUB(NOW(), INTERVAL 3 HOUR)),
(6, 'coupon_claim', 'conversion', 1, 1, JSON_OBJECT('code', 'ABC12345'), DATE_SUB(NOW(), INTERVAL 1 DAY)),
(7, 'coupon_claim', 'conversion', 2, 3, JSON_OBJECT('code', 'DEF67890'), DATE_SUB(NOW(), INTERVAL 2 HOUR));

-- Re-enable foreign key checks
SET FOREIGN_KEY_CHECKS = 1;

-- =====================================================
-- UPDATE STATISTICS
-- =====================================================
-- Update business statistics based on sample data
UPDATE businesses b SET 
    total_promotions = (SELECT COUNT(*) FROM promotions p WHERE p.business_id = b.id),
    total_coupons_issued = (SELECT COUNT(*) FROM coupons c WHERE c.business_id = b.id),
    average_rating = COALESCE((SELECT ROUND(AVG(rating), 2) FROM business_reviews br WHERE br.business_id = b.id AND br.is_hidden = FALSE), 0.00),
    total_reviews = (SELECT COUNT(*) FROM business_reviews br WHERE br.business_id = b.id);

-- Update promotion view counts based on analytics
UPDATE promotions p SET 
    view_count = (SELECT COUNT(*) FROM analytics_events ae WHERE ae.promotion_id = p.id AND ae.event_name = 'promotion_view'),
    click_count = (SELECT COUNT(*) FROM analytics_events ae WHERE ae.promotion_id = p.id AND ae.event_name = 'promotion_click');

SELECT 'Database seeded successfully!' as message;