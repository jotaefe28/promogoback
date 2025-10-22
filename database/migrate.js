#!/usr/bin/env node

/**
 * PromoGo Database Migration Tool
 * Executes database schema, triggers, procedures, and seeds
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import { config } from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
config({ path: path.join(__dirname, '../.env') });

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  multipleStatements: true,
  charset: 'utf8mb4'
};

async function executeSQL(connection, filePath, description) {
  try {
    console.log(`\n📁 ${description}...`);
    const sql = fs.readFileSync(filePath, 'utf8');
    
    // Split by delimiter if it contains stored procedures
    const statements = sql.split(/(?:^|\n)DELIMITER\s+\$\$\s*\n/);
    
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i].trim();
      if (!statement) continue;
      
      // Handle procedure/trigger sections
      if (statement.includes('$$')) {
        const procedureSQL = statement.replace(/\$\$[\s\S]*?DELIMITER\s*;/g, '');
        if (procedureSQL.trim()) {
          await connection.execute(procedureSQL);
        }
      } else {
        // Regular SQL
        if (statement.trim()) {
          await connection.execute(statement);
        }
      }
    }
    
    console.log(`✅ ${description} completed successfully`);
  } catch (error) {
    console.error(`❌ Error in ${description}:`, error.message);
    throw error;
  }
}

async function createDatabase() {
  try {
    console.log('\n🚀 Starting PromoGo Database Migration...\n');
    
    // Connect without database to create it
    const connection = await mysql.createConnection({
      ...dbConfig,
      database: undefined
    });
    
    // Create database if not exists
    console.log('📦 Creating database...');
    await connection.execute(`
      CREATE DATABASE IF NOT EXISTS promogo 
      CHARACTER SET utf8mb4 
      COLLATE utf8mb4_unicode_ci
    `);
    console.log('✅ Database created/verified');
    
    await connection.end();
    
    // Connect to the database
    const dbConnection = await mysql.createConnection({
      ...dbConfig,
      database: 'promogo'
    });
    
    // Execute migration files in order
    const migrationFiles = [
      {
        file: path.join(__dirname, 'schema.sql'),
        description: 'Creating database schema'
      },
      {
        file: path.join(__dirname, 'triggers.sql'),
        description: 'Creating database triggers'
      },
      {
        file: path.join(__dirname, 'procedures.sql'),
        description: 'Creating stored procedures'
      },
      {
        file: path.join(__dirname, 'seeds.sql'),
        description: 'Inserting initial data'
      }
    ];
    
    for (const migration of migrationFiles) {
      if (fs.existsSync(migration.file)) {
        await executeSQL(dbConnection, migration.file, migration.description);
      } else {
        console.warn(`⚠️  File not found: ${migration.file}`);
      }
    }
    
    // Verify installation
    console.log('\n🔍 Verifying installation...');
    const [rows] = await dbConnection.execute(`
      SELECT 
        (SELECT COUNT(*) FROM users) as total_users,
        (SELECT COUNT(*) FROM businesses) as total_businesses,
        (SELECT COUNT(*) FROM promotions) as total_promotions,
        (SELECT COUNT(*) FROM coupons) as total_coupons,
        (SELECT COUNT(*) FROM system_settings) as system_settings
    `);
    
    const stats = rows[0];
    console.log('\n📊 Installation Summary:');
    console.log(`   Users: ${stats.total_users}`);
    console.log(`   Businesses: ${stats.total_businesses}`);
    console.log(`   Promotions: ${stats.total_promotions}`);
    console.log(`   Coupons: ${stats.total_coupons}`);
    console.log(`   System Settings: ${stats.system_settings}`);
    
    await dbConnection.end();
    
    console.log('\n🎉 PromoGo Database Migration completed successfully!');
    console.log('\n📝 Default Accounts Created:');
    console.log('   Admin: admin@promogo.com (password: Admin123!)');
    console.log('   Business Owner: carlos.restaurant@email.com (password: Business123!)');
    console.log('   Customer: customer1@email.com (password: Customer123!)');
    
  } catch (error) {
    console.error('\n💥 Migration failed:', error.message);
    process.exit(1);
  }
}

async function dropDatabase() {
  try {
    console.log('\n🗑️  Dropping PromoGo database...');
    
    const connection = await mysql.createConnection({
      ...dbConfig,
      database: undefined
    });
    
    await connection.execute('DROP DATABASE IF EXISTS promogo');
    await connection.end();
    
    console.log('✅ Database dropped successfully');
  } catch (error) {
    console.error('❌ Error dropping database:', error.message);
    process.exit(1);
  }
}

async function resetDatabase() {
  await dropDatabase();
  await createDatabase();
}

// Handle command line arguments
const command = process.argv[2];

switch (command) {
  case 'create':
  case 'migrate':
    createDatabase();
    break;
  case 'drop':
    dropDatabase();
    break;
  case 'reset':
    resetDatabase();
    break;
  default:
    console.log(`
PromoGo Database Migration Tool

Usage:
  node migrate.js create   - Create database and run migrations
  node migrate.js drop     - Drop the database
  node migrate.js reset    - Drop and recreate database

Environment Variables Required:
  DB_HOST     - Database host (default: localhost)
  DB_PORT     - Database port (default: 3306)
  DB_USER     - Database user (default: root)
  DB_PASSWORD - Database password

Make sure your .env file is configured properly before running migrations.
    `);
    process.exit(0);
}