-- =====================================================
-- PromoGo Database Triggers
-- Description: Triggers for automatic operations
-- =====================================================

USE promogo;

DELIMITER $$

-- =====================================================
-- TRIGGER: Update business stats when promotion is created
-- =====================================================
DROP TRIGGER IF EXISTS tr_promotion_insert$$
CREATE TRIGGER tr_promotion_insert
    AFTER INSERT ON promotions
    FOR EACH ROW
BEGIN
    UPDATE businesses 
    SET total_promotions = total_promotions + 1,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = NEW.business_id;
END$$

-- =====================================================
-- TRIGGER: Update business stats when promotion is deleted
-- =====================================================
DROP TRIGGER IF EXISTS tr_promotion_delete$$
CREATE TRIGGER tr_promotion_delete
    AFTER DELETE ON promotions
    FOR EACH ROW
BEGIN
    UPDATE businesses 
    SET total_promotions = GREATEST(total_promotions - 1, 0),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = OLD.business_id;
END$$

-- =====================================================
-- TRIGGER: Update promotion usage count when coupon is used
-- =====================================================
DROP TRIGGER IF EXISTS tr_coupon_used$$
CREATE TRIGGER tr_coupon_used
    AFTER UPDATE ON coupons
    FOR EACH ROW
BEGIN
    IF OLD.status != 'used' AND NEW.status = 'used' THEN
        UPDATE promotions 
        SET usage_count = usage_count + 1,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = NEW.promotion_id;
        
        UPDATE businesses 
        SET total_coupons_redeemed = total_coupons_redeemed + 1,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = NEW.business_id;
    END IF;
END$$

-- =====================================================
-- TRIGGER: Update business stats when coupon is created
-- =====================================================
DROP TRIGGER IF EXISTS tr_coupon_insert$$
CREATE TRIGGER tr_coupon_insert
    AFTER INSERT ON coupons
    FOR EACH ROW
BEGIN
    UPDATE businesses 
    SET total_coupons_issued = total_coupons_issued + 1,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = NEW.business_id;
END$$

-- =====================================================
-- TRIGGER: Update business rating when review is added
-- =====================================================
DROP TRIGGER IF EXISTS tr_review_insert$$
CREATE TRIGGER tr_review_insert
    AFTER INSERT ON business_reviews
    FOR EACH ROW
BEGIN
    UPDATE businesses 
    SET 
        total_reviews = total_reviews + 1,
        average_rating = (
            SELECT ROUND(AVG(rating), 2) 
            FROM business_reviews 
            WHERE business_id = NEW.business_id 
            AND is_hidden = FALSE
        ),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = NEW.business_id;
END$$

-- =====================================================
-- TRIGGER: Update business rating when review is updated
-- =====================================================
DROP TRIGGER IF EXISTS tr_review_update$$
CREATE TRIGGER tr_review_update
    AFTER UPDATE ON business_reviews
    FOR EACH ROW
BEGIN
    UPDATE businesses 
    SET 
        average_rating = (
            SELECT ROUND(AVG(rating), 2) 
            FROM business_reviews 
            WHERE business_id = NEW.business_id 
            AND is_hidden = FALSE
        ),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = NEW.business_id;
END$$

-- =====================================================
-- TRIGGER: Update business rating when review is deleted
-- =====================================================
DROP TRIGGER IF EXISTS tr_review_delete$$
CREATE TRIGGER tr_review_delete
    AFTER DELETE ON business_reviews
    FOR EACH ROW
BEGIN
    UPDATE businesses 
    SET 
        total_reviews = GREATEST(total_reviews - 1, 0),
        average_rating = COALESCE((
            SELECT ROUND(AVG(rating), 2) 
            FROM business_reviews 
            WHERE business_id = OLD.business_id 
            AND is_hidden = FALSE
        ), 0.00),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = OLD.business_id;
END$$

-- =====================================================
-- TRIGGER: Soft delete related data when user is deleted
-- =====================================================
DROP TRIGGER IF EXISTS tr_user_soft_delete$$
CREATE TRIGGER tr_user_soft_delete
    AFTER UPDATE ON users
    FOR EACH ROW
BEGIN
    IF OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
        -- Deactivate user's businesses
        UPDATE businesses 
        SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP 
        WHERE owner_id = NEW.id;
        
        -- Deactivate user's sessions
        UPDATE user_sessions 
        SET is_active = FALSE 
        WHERE user_id = NEW.id;
        
        -- Cancel active coupons
        UPDATE coupons 
        SET status = 'cancelled', 
            cancellation_reason = 'User account deleted',
            cancelled_at = CURRENT_TIMESTAMP
        WHERE user_id = NEW.id AND status = 'active';
    END IF;
END$$

-- =====================================================
-- TRIGGER: Auto-expire coupons (called by scheduled job)
-- =====================================================
DROP TRIGGER IF EXISTS tr_coupon_auto_expire$$
CREATE TRIGGER tr_coupon_auto_expire
    BEFORE UPDATE ON coupons
    FOR EACH ROW
BEGIN
    IF NEW.expires_at <= CURRENT_TIMESTAMP AND OLD.status = 'active' THEN
        SET NEW.status = 'expired';
    END IF;
END$$

-- =====================================================
-- TRIGGER: Log activity for important actions
-- =====================================================
DROP TRIGGER IF EXISTS tr_user_login_log$$
CREATE TRIGGER tr_user_login_log
    AFTER UPDATE ON users
    FOR EACH ROW
BEGIN
    IF OLD.last_login_at != NEW.last_login_at THEN
        INSERT INTO activity_logs (
            user_id, entity_type, entity_id, action, 
            description, ip_address, created_at
        ) VALUES (
            NEW.id, 'user', NEW.id, 'login',
            CONCAT('User logged in from IP: ', NEW.last_login_ip),
            NEW.last_login_ip, CURRENT_TIMESTAMP
        );
    END IF;
END$$

-- =====================================================
-- TRIGGER: Validate promotion dates
-- =====================================================
DROP TRIGGER IF EXISTS tr_promotion_validate_dates$$
CREATE TRIGGER tr_promotion_validate_dates
    BEFORE INSERT ON promotions
    FOR EACH ROW
BEGIN
    IF NEW.expires_at <= NEW.starts_at THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Promotion expiration date must be after start date';
    END IF;
    
    IF NEW.starts_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 1 DAY) THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Promotion start date cannot be more than 1 day in the past';
    END IF;
END$$

-- =====================================================
-- TRIGGER: Validate coupon expiration
-- =====================================================
DROP TRIGGER IF EXISTS tr_coupon_validate_expiration$$
CREATE TRIGGER tr_coupon_validate_expiration
    BEFORE INSERT ON coupons
    FOR EACH ROW
BEGIN
    IF NEW.expires_at <= CURRENT_TIMESTAMP THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Coupon expiration date must be in the future';
    END IF;
END$$

DELIMITER ;