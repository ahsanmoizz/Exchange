/**
 * Security Middleware for DLY Exchange Smart Contracts
 * Provides security checks and monitoring for contract interactions
 */

const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const { Web3 } = require('web3');

class SecurityMiddleware {
  constructor(config = {}) {
    this.config = {
      maxRequestsPerMinute: 60,
      whitelistedIPs: [],
      blacklistedIPs: [],
      ...config
    };

    this.web3 = new Web3(config.rpcUrl || 'http://localhost:8545');
    this.requestLogs = new Map();
    this.securityEvents = [];
  }

  /**
   * Rate limiting middleware
   */
  getRateLimiter() {
    return rateLimit({
      windowMs: 60 * 1000, // 1 minute
      max: this.config.maxRequestsPerMinute,
      message: 'Too many requests, please try again later.',
      standardHeaders: true,
      legacyHeaders: false,
      keyGenerator: (req) => {
        return req.ip || req.connection.remoteAddress;
      },
      skip: (req) => {
        const ip = req.ip || req.connection.remoteAddress;
        return this.config.whitelistedIPs.includes(ip);
      }
    });
  }

  /**
   * Helmet security headers middleware
   */
  getSecurityHeaders() {
    return helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'", "ws://localhost:8545", "wss://*"]
        }
      },
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true
      },
      frameguard: {
        action: 'deny'
      },
      noSniff: true,
      xssFilter: true
    });
  }

  /**
   * Input validation for contract calls
   */
  validateContractInput(input, schema) {
    const errors = [];

    // Check required fields
    for (const [field, rules] of Object.entries(schema)) {
      if (rules.required && !input[field]) {
        errors.push(`${field} is required`);
        continue;
      }

      if (input[field]) {
        // Type validation
        if (rules.type === 'address' && !this.web3.utils.isAddress(input[field])) {
          errors.push(`${field} must be a valid Ethereum address`);
        }

        if (rules.type === 'uint' && (isNaN(input[field]) || input[field] < 0)) {
          errors.push(`${field} must be a positive number`);
        }

        if (rules.type === 'string' && rules.maxLength && input[field].length > rules.maxLength) {
          errors.push(`${field} exceeds maximum length of ${rules.maxLength}`);
        }

        if (rules.type === 'bytes' && rules.maxSize && input[field].length > rules.maxSize) {
          errors.push(`${field} exceeds maximum size of ${rules.maxSize} bytes`);
        }

        // Pattern validation
        if (rules.pattern && !rules.pattern.test(input[field])) {
          errors.push(`${field} does not match required pattern`);
        }

        // Range validation
        if (rules.min !== undefined && input[field] < rules.min) {
          errors.push(`${field} must be at least ${rules.min}`);
        }

        if (rules.max !== undefined && input[field] > rules.max) {
          errors.push(`${field} must be at most ${rules.max}`);
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Reentrancy attack detection
   */
  async checkReentrancy(contractAddress, functionName, caller) {
    const recentCalls = this.requestLogs.get(`${contractAddress}:${caller}`) || [];
    const now = Date.now();

    // Check for multiple calls within short timeframe
    const suspiciousCalls = recentCalls.filter(
      call => call.function === functionName && (now - call.timestamp) < 1000
    );

    if (suspiciousCalls.length > 3) {
      this.logSecurityEvent('REENTRANCY_SUSPICION', {
        contractAddress,
        functionName,
        caller,
        callCount: suspiciousCalls.length
      });
      return false;
    }

    // Update call log
    recentCalls.push({ function: functionName, timestamp: now });
    this.requestLogs.set(`${contractAddress}:${caller}`, recentCalls.slice(-10)); // Keep last 10 calls

    return true;
  }

  /**
   * Gas price validation
   */
  async validateGasPrice(userGasPrice, maxMultiplier = 2) {
    try {
      const currentGasPrice = await this.web3.eth.getGasPrice();
      const currentGasPriceNum = parseInt(currentGasPrice);
      const userGasPriceNum = parseInt(userGasPrice);

      if (userGasPriceNum > currentGasPriceNum * maxMultiplier) {
        this.logSecurityEvent('EXCESSIVE_GAS_PRICE', {
          userGasPrice: userGasPriceNum,
          currentGasPrice: currentGasPriceNum,
          multiplier: (userGasPriceNum / currentGasPriceNum).toFixed(2)
        });
        return false;
      }

      return true;
    } catch (error) {
      console.error('Gas price validation error:', error);
      return false;
    }
  }

  /**
   * Contract bytecode verification
   */
  async verifyContractBytecode(address, expectedBytecodeHash) {
    try {
      const bytecode = await this.web3.eth.getCode(address);
      const actualHash = crypto.createHash('sha256').update(bytecode).digest('hex');

      if (actualHash !== expectedBytecodeHash) {
        this.logSecurityEvent('BYTECODE_MISMATCH', {
          address,
          expectedHash: expectedBytecodeHash,
          actualHash: actualHash
        });
        return false;
      }

      return true;
    } catch (error) {
      console.error('Bytecode verification error:', error);
      return false;
    }
  }

  /**
   * Transaction simulation
   */
  async simulateTransaction(from, to, data, value = '0x0') {
    try {
      const simulation = await this.web3.eth.call({
        from,
        to,
        data,
        value
      });

      // Check for revert reasons
      if (simulation.startsWith('0x08c379a0')) { // Error(string) selector
        const reason = this.web3.eth.abi.decodeParameter('string', '0x' + simulation.slice(10));
        return {
          success: false,
          error: `Transaction would revert: ${reason}`
        };
      }

      return {
        success: true,
        result: simulation
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Log security events
   */
  logSecurityEvent(type, data) {
    const event = {
      type,
      timestamp: new Date().toISOString(),
      data,
      severity: this.getEventSeverity(type)
    };

    this.securityEvents.push(event);

    // Keep only last 1000 events
    if (this.securityEvents.length > 1000) {
      this.securityEvents = this.securityEvents.slice(-1000);
    }

    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`[SECURITY] ${type}:`, data);
    }

    return event;
  }

  /**
   * Get event severity
   */
  getEventSeverity(type) {
    const severityMap = {
      'REENTRANCY_SUSPICION': 'HIGH',
      'EXCESSIVE_GAS_PRICE': 'MEDIUM',
      'BYTECODE_MISMATCH': 'HIGH',
      'RATE_LIMIT_EXCEEDED': 'LOW',
      'UNAUTHORIZED_ACCESS': 'HIGH'
    };

    return severityMap[type] || 'LOW';
  }

  /**
   * Get security statistics
   */
  getSecurityStats() {
    const now = Date.now();
    const lastHour = now - (60 * 60 * 1000);
    const lastDay = now - (24 * 60 * 60 * 1000);

    const recentEvents = this.securityEvents.filter(e =>
      new Date(e.timestamp).getTime() > lastDay
    );

    const stats = {
      totalEvents: this.securityEvents.length,
      eventsLastHour: this.securityEvents.filter(e =>
        new Date(e.timestamp).getTime() > lastHour
      ).length,
      eventsLastDay: recentEvents.length,
      bySeverity: {
        HIGH: recentEvents.filter(e => e.severity === 'HIGH').length,
        MEDIUM: recentEvents.filter(e => e.severity === 'MEDIUM').length,
        LOW: recentEvents.filter(e => e.severity === 'LOW').length
      },
      byType: {}
    };

    // Count by type
    recentEvents.forEach(event => {
      stats.byType[event.type] = (stats.byType[event.type] || 0) + 1;
    });

    return stats;
  }

  /**
   * IP filtering middleware
   */
  ipFilter() {
    return (req, res, next) => {
      const ip = req.ip || req.connection.remoteAddress;

      if (this.config.blacklistedIPs.includes(ip)) {
        this.logSecurityEvent('BLACKLISTED_IP_ACCESS', { ip });
        return res.status(403).json({ error: 'Access denied' });
      }

      next();
    };
  }

  /**
   * Request logging middleware
   */
  requestLogger() {
    return (req, res, next) => {
      const startTime = Date.now();
      const ip = req.ip || req.connection.remoteAddress;

      // Log response
      res.on('finish', () => {
        const duration = Date.now() - startTime;
        const logEntry = {
          timestamp: new Date().toISOString(),
          method: req.method,
          url: req.url,
          ip,
          statusCode: res.statusCode,
          duration,
          userAgent: req.get('User-Agent')
        };

        // Log slow requests
        if (duration > 5000) { // 5 seconds
          this.logSecurityEvent('SLOW_REQUEST', logEntry);
        }

        // Log error responses
        if (res.statusCode >= 400) {
          this.logSecurityEvent('ERROR_RESPONSE', logEntry);
        }
      });

      next();
    };
  }
}

module.exports = SecurityMiddleware;