-- =====================================================
-- PromoGo Database Migration Script
-- Description: Complete database setup script
-- Version: 1.0.0
-- =====================================================

-- This script will:
-- 1. Create the database schema
-- 2. Create triggers for automatic operations
-- 3. Create stored procedures for complex operations
-- 4. Insert initial system data and sample content

SET @OLD_FOREIGN_KEY_CHECKS = @@FOREIGN_KEY_CHECKS;
SET @OLD_SQL_MODE = @@SQL_MODE;

-- Set safe mode
SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = 'STRICT_TRANS_TABLES,NO_ZERO_DATE,NO_ZERO_IN_DATE,ERROR_FOR_DIVISION_BY_ZERO';

-- =====================================================
-- 1. CREATE SCHEMA
-- =====================================================
SOURCE schema.sql;

-- =====================================================
-- 2. CREATE TRIGGERS
-- =====================================================
SOURCE triggers.sql;

-- =====================================================
-- 3. CREATE STORED PROCEDURES
-- =====================================================
SOURCE procedures.sql;

-- =====================================================
-- 4. INSERT INITIAL DATA
-- =====================================================
SOURCE seeds.sql;

-- =====================================================
-- RESTORE SETTINGS
-- =====================================================
SET FOREIGN_KEY_CHECKS = @OLD_FOREIGN_KEY_CHECKS;
SET SQL_MODE = @OLD_SQL_MODE;

-- =====================================================
-- VERIFY INSTALLATION
-- =====================================================
SELECT 
    'PromoGo Database Migration Completed Successfully!' as status,
    NOW() as completed_at,
    (SELECT COUNT(*) FROM users) as total_users,
    (SELECT COUNT(*) FROM businesses) as total_businesses,
    (SELECT COUNT(*) FROM promotions) as total_promotions,
    (SELECT COUNT(*) FROM coupons) as total_coupons,
    (SELECT COUNT(*) FROM system_settings) as system_settings;