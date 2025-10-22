-- =====================================================
-- PromoGo Database Stored Procedures
-- Description: Complex operations and business logic
-- =====================================================

USE promogo;

DELIMITER $$

-- =====================================================
-- PROCEDURE: Get nearby businesses with promotions
-- =====================================================
DROP PROCEDURE IF EXISTS sp_get_nearby_businesses$$
CREATE PROCEDURE sp_get_nearby_businesses(
    IN p_latitude DECIMAL(10,8),
    IN p_longitude DECIMAL(11,8),
    IN p_radius_km DECIMAL(5,2),
    IN p_category VARCHAR(50),
    IN p_limit INT,
    IN p_offset INT
)
BEGIN
    DECLARE sql_query TEXT;
    
    SET sql_query = CONCAT(
        'SELECT b.*, ',
        '(6371 * acos(cos(radians(', p_latitude, ')) * cos(radians(b.latitude)) * ',
        'cos(radians(b.longitude) - radians(', p_longitude, ')) + ',
        'sin(radians(', p_latitude, ')) * sin(radians(b.latitude)))) AS distance, ',
        'COUNT(p.id) as active_promotions ',
        'FROM businesses b ',
        'LEFT JOIN promotions p ON b.id = p.business_id ',
        'AND p.is_active = TRUE AND p.expires_at > NOW() ',
        'WHERE b.is_active = TRUE AND b.is_verified = TRUE ',
        'AND b.latitude IS NOT NULL AND b.longitude IS NOT NULL '
    );
    
    IF p_category IS NOT NULL AND p_category != '' THEN
        SET sql_query = CONCAT(sql_query, 'AND b.category = "', p_category, '" ');
    END IF;
    
    SET sql_query = CONCAT(
        sql_query,
        'GROUP BY b.id ',
        'HAVING distance <= ', p_radius_km, ' ',
        'ORDER BY distance ASC, active_promotions DESC ',
        'LIMIT ', p_offset, ', ', p_limit
    );
    
    SET @sql = sql_query;
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
END$$

-- =====================================================
-- PROCEDURE: Get user statistics
-- =====================================================
DROP PROCEDURE IF EXISTS sp_get_user_stats$$
CREATE PROCEDURE sp_get_user_stats(
    IN p_user_id BIGINT,
    IN p_period_days INT
)
BEGIN
    DECLARE start_date DATETIME;
    SET start_date = DATE_SUB(NOW(), INTERVAL p_period_days DAY);
    
    SELECT 
        -- Coupon statistics
        COUNT(CASE WHEN c.status = 'active' THEN 1 END) as active_coupons,
        COUNT(CASE WHEN c.status = 'used' THEN 1 END) as used_coupons,
        COUNT(CASE WHEN c.status = 'expired' THEN 1 END) as expired_coupons,
        COUNT(CASE WHEN c.created_at >= start_date THEN 1 END) as coupons_this_period,
        
        -- Savings calculation
        COALESCE(SUM(CASE WHEN c.status = 'used' THEN c.discount_applied END), 0) as total_savings,
        COALESCE(SUM(CASE WHEN c.status = 'used' AND c.used_at >= start_date THEN c.discount_applied END), 0) as savings_this_period,
        
        -- Favorite counts
        COUNT(DISTINCT uf_b.business_id) as favorite_businesses,
        COUNT(DISTINCT uf_p.promotion_id) as favorite_promotions,
        
        -- Review count
        COUNT(DISTINCT br.id) as reviews_written
        
    FROM users u
    LEFT JOIN coupons c ON u.id = c.user_id
    LEFT JOIN user_favorites uf_b ON u.id = uf_b.user_id AND uf_b.favorite_type = 'business'
    LEFT JOIN user_favorites uf_p ON u.id = uf_p.user_id AND uf_p.favorite_type = 'promotion'
    LEFT JOIN business_reviews br ON u.id = br.user_id AND br.created_at >= start_date
    WHERE u.id = p_user_id
    GROUP BY u.id;
END$$

-- =====================================================
-- PROCEDURE: Get business analytics
-- =====================================================
DROP PROCEDURE IF EXISTS sp_get_business_analytics$$
CREATE PROCEDURE sp_get_business_analytics(
    IN p_business_id BIGINT,
    IN p_period_days INT
)
BEGIN
    DECLARE start_date DATETIME;
    SET start_date = DATE_SUB(NOW(), INTERVAL p_period_days DAY);
    
    SELECT 
        -- Promotion statistics
        COUNT(DISTINCT p.id) as total_promotions,
        COUNT(DISTINCT CASE WHEN p.is_active = TRUE AND p.expires_at > NOW() THEN p.id END) as active_promotions,
        COUNT(DISTINCT CASE WHEN p.created_at >= start_date THEN p.id END) as promotions_this_period,
        
        -- Coupon statistics
        COUNT(DISTINCT c.id) as total_coupons_issued,
        COUNT(DISTINCT CASE WHEN c.status = 'used' THEN c.id END) as total_coupons_redeemed,
        COUNT(DISTINCT CASE WHEN c.created_at >= start_date THEN c.id END) as coupons_issued_this_period,
        COUNT(DISTINCT CASE WHEN c.status = 'used' AND c.used_at >= start_date THEN c.id END) as coupons_redeemed_this_period,
        
        -- Revenue impact
        COALESCE(SUM(CASE WHEN c.status = 'used' THEN c.order_amount END), 0) as total_orders_value,
        COALESCE(SUM(CASE WHEN c.status = 'used' THEN c.discount_applied END), 0) as total_discounts_given,
        COALESCE(SUM(CASE WHEN c.status = 'used' AND c.used_at >= start_date THEN c.order_amount END), 0) as orders_value_this_period,
        
        -- Engagement metrics
        COALESCE(SUM(p.view_count), 0) as total_promotion_views,
        COALESCE(SUM(p.click_count), 0) as total_promotion_clicks,
        COALESCE(SUM(p.share_count), 0) as total_promotion_shares,
        
        -- Conversion rates
        CASE 
            WHEN COUNT(DISTINCT c.id) > 0 
            THEN ROUND((COUNT(DISTINCT CASE WHEN c.status = 'used' THEN c.id END) * 100.0 / COUNT(DISTINCT c.id)), 2)
            ELSE 0 
        END as redemption_rate,
        
        -- Customer metrics
        COUNT(DISTINCT c.user_id) as unique_customers,
        COUNT(DISTINCT CASE WHEN c.used_at >= start_date THEN c.user_id END) as new_customers_this_period
        
    FROM businesses b
    LEFT JOIN promotions p ON b.id = p.business_id
    LEFT JOIN coupons c ON b.id = c.business_id
    WHERE b.id = p_business_id
    GROUP BY b.id;
END$$

-- =====================================================
-- PROCEDURE: Clean expired data
-- =====================================================
DROP PROCEDURE IF EXISTS sp_cleanup_expired_data$$
CREATE PROCEDURE sp_cleanup_expired_data()
BEGIN
    DECLARE done INT DEFAULT FALSE;
    DECLARE cleanup_count INT DEFAULT 0;
    
    -- Start transaction
    START TRANSACTION;
    
    -- Expire old coupons
    UPDATE coupons 
    SET status = 'expired'
    WHERE status = 'active' 
    AND expires_at <= NOW();
    
    SET cleanup_count = ROW_COUNT();
    
    -- Deactivate expired promotions
    UPDATE promotions 
    SET is_active = FALSE
    WHERE is_active = TRUE 
    AND expires_at <= NOW();
    
    SET cleanup_count = cleanup_count + ROW_COUNT();
    
    -- Remove expired sessions
    DELETE FROM user_sessions 
    WHERE expires_at <= NOW();
    
    SET cleanup_count = cleanup_count + ROW_COUNT();
    
    -- Remove old password reset tokens
    UPDATE users 
    SET password_reset_token = NULL,
        password_reset_expires = NULL
    WHERE password_reset_expires <= NOW();
    
    SET cleanup_count = cleanup_count + ROW_COUNT();
    
    -- Remove old verification tokens
    UPDATE users 
    SET verification_token = NULL,
        verification_expires = NULL
    WHERE verification_expires <= NOW()
    AND is_verified = TRUE;
    
    SET cleanup_count = cleanup_count + ROW_COUNT();
    
    -- Clean old activity logs (keep last 90 days)
    DELETE FROM activity_logs 
    WHERE created_at < DATE_SUB(NOW(), INTERVAL 90 DAY);
    
    SET cleanup_count = cleanup_count + ROW_COUNT();
    
    -- Clean old analytics events (keep last 180 days)
    DELETE FROM analytics_events 
    WHERE created_at < DATE_SUB(NOW(), INTERVAL 180 DAY);
    
    SET cleanup_count = cleanup_count + ROW_COUNT();
    
    -- Commit transaction
    COMMIT;
    
    -- Return cleanup summary
    SELECT cleanup_count as items_cleaned, NOW() as cleanup_time;
END$$

-- =====================================================
-- PROCEDURE: Generate coupon code
-- =====================================================
DROP PROCEDURE IF EXISTS sp_generate_coupon_code$$
CREATE PROCEDURE sp_generate_coupon_code(
    OUT p_code VARCHAR(8)
)
BEGIN
    DECLARE done INT DEFAULT FALSE;
    DECLARE code_exists INT DEFAULT 1;
    DECLARE attempts INT DEFAULT 0;
    DECLARE max_attempts INT DEFAULT 100;
    
    WHILE code_exists = 1 AND attempts < max_attempts DO
        -- Generate 8-character alphanumeric code
        SET p_code = CONCAT(
            CHAR(65 + FLOOR(RAND() * 26)), -- A-Z
            CHAR(65 + FLOOR(RAND() * 26)), -- A-Z
            CHAR(48 + FLOOR(RAND() * 10)), -- 0-9
            CHAR(65 + FLOOR(RAND() * 26)), -- A-Z
            CHAR(48 + FLOOR(RAND() * 10)), -- 0-9
            CHAR(65 + FLOOR(RAND() * 26)), -- A-Z
            CHAR(48 + FLOOR(RAND() * 10)), -- 0-9
            CHAR(65 + FLOOR(RAND() * 26))  -- A-Z
        );
        
        -- Check if code already exists
        SELECT COUNT(*) INTO code_exists 
        FROM coupons 
        WHERE code = p_code;
        
        SET attempts = attempts + 1;
    END WHILE;
    
    -- If we couldn't generate a unique code, throw an error
    IF code_exists = 1 THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Unable to generate unique coupon code';
    END IF;
END$$

-- =====================================================
-- PROCEDURE: Get trending promotions
-- =====================================================
DROP PROCEDURE IF EXISTS sp_get_trending_promotions$$
CREATE PROCEDURE sp_get_trending_promotions(
    IN p_limit INT,
    IN p_category VARCHAR(50)
)
BEGIN
    DECLARE sql_query TEXT;
    
    SET sql_query = CONCAT(
        'SELECT p.*, b.name as business_name, b.category, ',
        '(p.view_count + p.click_count * 2 + p.share_count * 3 + ',
        ' COALESCE(c.coupon_count, 0) * 5) as trending_score ',
        'FROM promotions p ',
        'INNER JOIN businesses b ON p.business_id = b.id ',
        'LEFT JOIN (SELECT promotion_id, COUNT(*) as coupon_count ',
        '          FROM coupons WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) ',
        '          GROUP BY promotion_id) c ON p.id = c.promotion_id ',
        'WHERE p.is_active = TRUE ',
        'AND p.expires_at > NOW() ',
        'AND b.is_active = TRUE '
    );
    
    IF p_category IS NOT NULL AND p_category != '' THEN
        SET sql_query = CONCAT(sql_query, 'AND b.category = "', p_category, '" ');
    END IF;
    
    SET sql_query = CONCAT(
        sql_query,
        'ORDER BY trending_score DESC, p.created_at DESC ',
        'LIMIT ', p_limit
    );
    
    SET @sql = sql_query;
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
END$$

-- =====================================================
-- PROCEDURE: Validate and use coupon
-- =====================================================
DROP PROCEDURE IF EXISTS sp_use_coupon$$
CREATE PROCEDURE sp_use_coupon(
    IN p_code VARCHAR(8),
    IN p_user_id BIGINT,
    IN p_business_id BIGINT,
    IN p_order_amount DECIMAL(10,2),
    IN p_order_details JSON,
    OUT p_discount_applied DECIMAL(10,2),
    OUT p_result_message VARCHAR(255)
)
BEGIN
    DECLARE v_coupon_id BIGINT;
    DECLARE v_promotion_id BIGINT;
    DECLARE v_coupon_user_id BIGINT;
    DECLARE v_coupon_business_id BIGINT;
    DECLARE v_coupon_status VARCHAR(20);
    DECLARE v_expires_at TIMESTAMP;
    DECLARE v_discount_type VARCHAR(20);
    DECLARE v_discount_value DECIMAL(10,2);
    DECLARE v_min_purchase_amount DECIMAL(10,2);
    DECLARE v_max_discount_amount DECIMAL(10,2);
    DECLARE exit_handler_called BOOLEAN DEFAULT FALSE;
    
    -- Error handler
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_result_message = 'Database error occurred';
        SET p_discount_applied = 0;
    END;
    
    START TRANSACTION;
    
    -- Get coupon details
    SELECT c.id, c.user_id, c.business_id, c.promotion_id, c.status, c.expires_at,
           p.discount_type, p.discount_value, p.min_purchase_amount, p.max_discount_amount
    INTO v_coupon_id, v_coupon_user_id, v_coupon_business_id, v_promotion_id, 
         v_coupon_status, v_expires_at, v_discount_type, v_discount_value,
         v_min_purchase_amount, v_max_discount_amount
    FROM coupons c
    INNER JOIN promotions p ON c.promotion_id = p.id
    WHERE c.code = p_code
    FOR UPDATE;
    
    -- Validate coupon exists
    IF v_coupon_id IS NULL THEN
        SET p_result_message = 'Coupon not found';
        SET p_discount_applied = 0;
        ROLLBACK;
        LEAVE sp_use_coupon;
    END IF;
    
    -- Validate coupon belongs to user
    IF v_coupon_user_id != p_user_id THEN
        SET p_result_message = 'Coupon does not belong to this user';
        SET p_discount_applied = 0;
        ROLLBACK;
        LEAVE sp_use_coupon;
    END IF;
    
    -- Validate business
    IF v_coupon_business_id != p_business_id THEN
        SET p_result_message = 'Coupon not valid for this business';
        SET p_discount_applied = 0;
        ROLLBACK;
        LEAVE sp_use_coupon;
    END IF;
    
    -- Validate coupon status
    IF v_coupon_status != 'active' THEN
        SET p_result_message = CONCAT('Coupon is ', v_coupon_status);
        SET p_discount_applied = 0;
        ROLLBACK;
        LEAVE sp_use_coupon;
    END IF;
    
    -- Validate expiration
    IF v_expires_at <= NOW() THEN
        SET p_result_message = 'Coupon has expired';
        SET p_discount_applied = 0;
        ROLLBACK;
        LEAVE sp_use_coupon;
    END IF;
    
    -- Validate minimum purchase amount
    IF p_order_amount < v_min_purchase_amount THEN
        SET p_result_message = CONCAT('Minimum purchase amount is ', v_min_purchase_amount);
        SET p_discount_applied = 0;
        ROLLBACK;
        LEAVE sp_use_coupon;
    END IF;
    
    -- Calculate discount
    IF v_discount_type = 'percentage' THEN
        SET p_discount_applied = p_order_amount * (v_discount_value / 100);
    ELSEIF v_discount_type = 'fixed_amount' THEN
        SET p_discount_applied = v_discount_value;
    ELSE
        SET p_discount_applied = v_discount_value; -- Simplified for other types
    END IF;
    
    -- Apply maximum discount limit
    IF v_max_discount_amount IS NOT NULL AND p_discount_applied > v_max_discount_amount THEN
        SET p_discount_applied = v_max_discount_amount;
    END IF;
    
    -- Ensure discount doesn't exceed order amount
    IF p_discount_applied > p_order_amount THEN
        SET p_discount_applied = p_order_amount;
    END IF;
    
    -- Mark coupon as used
    UPDATE coupons 
    SET status = 'used',
        used_at = NOW(),
        used_by_user_id = p_user_id,
        order_amount = p_order_amount,
        discount_applied = p_discount_applied,
        order_details = p_order_details
    WHERE id = v_coupon_id;
    
    SET p_result_message = 'Coupon used successfully';
    
    COMMIT;
END$$

DELIMITER ;