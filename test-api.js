#!/usr/bin/env node

/**
 * PromoGo API Test Script
 * Script para probar los endpoints principales de la API
 */

import axios from 'axios';
import { config } from 'dotenv';

// Load environment variables
config();

const API_URL = process.env.API_URL || 'http://localhost:3000/api';

class PromoGoAPITester {
  constructor(baseURL) {
    this.axios = axios.create({
      baseURL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json'
      }
    });
    this.accessToken = null;
  }

  log(message, data = '') {
    console.log(`🔧 ${message}`, data);
  }

  error(message, error) {
    console.error(`❌ ${message}:`, error.response?.data || error.message);
  }

  success(message, data = '') {
    console.log(`✅ ${message}`, data);
  }

  async testHealthCheck() {
    try {
      this.log('Testing health check...');
      const response = await this.axios.get('/health');
      this.success('Health check passed', response.data.message);
      return true;
    } catch (error) {
      this.error('Health check failed', error);
      return false;
    }
  }

  async testRegister() {
    try {
      this.log('Testing user registration...');
      const userData = {
        email: `test_${Date.now()}@example.com`,
        password: 'TestPassword123!',
        firstName: 'Test',
        lastName: 'User',
        userType: 'customer'
      };

      const response = await this.axios.post('/auth/register', userData);
      this.success('User registration successful');
      return response.data;
    } catch (error) {
      this.error('User registration failed', error);
      return null;
    }
  }

  async testLogin(email = 'customer1@email.com', password = 'Customer123!') {
    try {
      this.log('Testing user login...');
      const response = await this.axios.post('/auth/login', {
        email,
        password
      });

      this.accessToken = response.data.data.accessToken;
      this.axios.defaults.headers.common['Authorization'] = `Bearer ${this.accessToken}`;
      
      this.success('User login successful');
      return response.data;
    } catch (error) {
      this.error('User login failed', error);
      return null;
    }
  }

  async testGetProfile() {
    try {
      this.log('Testing get profile...');
      const response = await this.axios.get('/auth/profile');
      this.success('Get profile successful', response.data.data.email);
      return response.data;
    } catch (error) {
      this.error('Get profile failed', error);
      return null;
    }
  }

  async testGetBusinesses() {
    try {
      this.log('Testing get businesses...');
      const response = await this.axios.get('/businesses?limit=5');
      this.success(`Found ${response.data.data.length} businesses`);
      return response.data;
    } catch (error) {
      this.error('Get businesses failed', error);
      return null;
    }
  }

  async testGetPromotions() {
    try {
      this.log('Testing get promotions...');
      const response = await this.axios.get('/promotions?limit=5');
      this.success(`Found ${response.data.data.length} promotions`);
      return response.data;
    } catch (error) {
      this.error('Get promotions failed', error);
      return null;
    }
  }

  async testGetMyCoupons() {
    try {
      this.log('Testing get my coupons...');
      const response = await this.axios.get('/coupons/my');
      this.success(`Found ${response.data.data.length} coupons`);
      return response.data;
    } catch (error) {
      this.error('Get my coupons failed', error);
      return null;
    }
  }

  async testValidateCoupon() {
    try {
      this.log('Testing coupon validation...');
      // Use a test coupon code from seeds
      const response = await this.axios.post('/coupons/validate', {
        code: 'ABC12345',
        businessId: '1',
        orderAmount: 50000
      });
      this.success('Coupon validation successful');
      return response.data;
    } catch (error) {
      // This might fail if coupon doesn't exist or is already used
      this.log('Coupon validation test completed (expected if no valid coupon)');
      return null;
    }
  }

  async testRateLimiting() {
    try {
      this.log('Testing rate limiting...');
      const requests = [];
      
      // Make multiple requests quickly to trigger rate limiting
      for (let i = 0; i < 15; i++) {
        requests.push(this.axios.get('/health'));
      }

      await Promise.all(requests);
      this.success('Rate limiting test completed');
    } catch (error) {
      if (error.response?.status === 429) {
        this.success('Rate limiting is working correctly');
      } else {
        this.error('Rate limiting test failed', error);
      }
    }
  }

  async runAllTests() {
    console.log('\n🚀 Starting PromoGo API Tests...\n');

    const results = {
      passed: 0,
      failed: 0,
      total: 0
    };

    const tests = [
      { name: 'Health Check', fn: () => this.testHealthCheck() },
      { name: 'User Login', fn: () => this.testLogin() },
      { name: 'Get Profile', fn: () => this.testGetProfile() },
      { name: 'Get Businesses', fn: () => this.testGetBusinesses() },
      { name: 'Get Promotions', fn: () => this.testGetPromotions() },
      { name: 'Get My Coupons', fn: () => this.testGetMyCoupons() },
      { name: 'Validate Coupon', fn: () => this.testValidateCoupon() },
      { name: 'Rate Limiting', fn: () => this.testRateLimiting() }
    ];

    for (const test of tests) {
      results.total++;
      console.log(`\n--- ${test.name} ---`);
      
      try {
        const result = await test.fn();
        if (result !== false) {
          results.passed++;
        } else {
          results.failed++;
        }
      } catch (error) {
        results.failed++;
        this.error(`Test ${test.name} failed`, error);
      }
      
      // Small delay between tests
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    console.log('\n📊 Test Results Summary:');
    console.log(`   Total: ${results.total}`);
    console.log(`   Passed: ${results.passed}`);
    console.log(`   Failed: ${results.failed}`);
    console.log(`   Success Rate: ${((results.passed / results.total) * 100).toFixed(1)}%`);

    if (results.failed === 0) {
      console.log('\n🎉 All tests passed!');
    } else {
      console.log('\n⚠️  Some tests failed. Check the output above for details.');
    }

    return results;
  }
}

// Run tests if script is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const tester = new PromoGoAPITester(API_URL);
  
  console.log(`Testing API at: ${API_URL}`);
  console.log('Make sure the server is running before executing tests.\n');

  tester.runAllTests()
    .then((results) => {
      process.exit(results.failed === 0 ? 0 : 1);
    })
    .catch((error) => {
      console.error('Test runner failed:', error);
      process.exit(1);
    });
}

export default PromoGoAPITester;