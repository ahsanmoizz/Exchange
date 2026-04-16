import { dbPool, redisClient } from '../db';
import { PriceOracleService } from './PriceOracleService';
import { OrderMatchingEngine } from './OrderMatchingEngine';
import { StakingService } from './StakingService';
import { KYCService } from './KYCService';
import { Web3Service } from './Web3Service';
import { OnRampService } from './OnRampService';
import { PortfolioService } from './PortfolioService';
import { FeeService } from './FeeService';
import { NotificationService } from './NotificationService';

// Service instances
export let priceOracleService: PriceOracleService;
export let orderMatchingEngine: OrderMatchingEngine;
export let stakingService: StakingService;
export let kycService: KYCService;
export let web3Service: Web3Service;
export let onRampService: OnRampService;
export let portfolioService: PortfolioService;
export let feeService: FeeService;
export let notificationService: NotificationService;

// Initialize all services
export async function initializeServices(): Promise<void> {
  console.log('🚀 Initializing services...');

  // Initialize Price Oracle Service
  priceOracleService = new PriceOracleService(dbPool, redisClient);
  await priceOracleService.start();
  console.log('✅ PriceOracleService initialized');

  // Initialize Order Matching Engine
  orderMatchingEngine = new OrderMatchingEngine(dbPool, redisClient);
  await orderMatchingEngine.start();
  console.log('✅ OrderMatchingEngine initialized');

  // Initialize Staking Service
  stakingService = new StakingService(dbPool, redisClient);
  await stakingService.start();
  console.log('✅ StakingService initialized');

  // Initialize KYC Service
  kycService = new KYCService(dbPool, redisClient);
  await kycService.start();
  console.log('✅ KYCService initialized');

  // Initialize Web3 Service
  web3Service = new Web3Service();
  await web3Service.initialize();
  console.log('✅ Web3Service initialized');

  // Initialize OnRamp Service
  onRampService = new OnRampService(dbPool, redisClient);
  await onRampService.start();
  console.log('✅ OnRampService initialized');

  // Initialize Portfolio Service
  portfolioService = new PortfolioService(dbPool, redisClient, priceOracleService);
  await portfolioService.start();
  console.log('✅ PortfolioService initialized');

  // Initialize Fee Service
  feeService = new FeeService(dbPool, redisClient);
  await feeService.start();
  console.log('✅ FeeService initialized');

  // Initialize Notification Service
  notificationService = new NotificationService(dbPool, redisClient);
  await notificationService.start();
  console.log('✅ NotificationService initialized');

  console.log('🎉 All services initialized successfully');
}

// Stop all services
export async function stopServices(): Promise<void> {
  console.log('🛑 Stopping services...');

  try {
    await priceOracleService.stop();
    console.log('✅ PriceOracleService stopped');
  } catch (error) {
    console.error('Error stopping PriceOracleService:', error);
  }

  try {
    await orderMatchingEngine.stop();
    console.log('✅ OrderMatchingEngine stopped');
  } catch (error) {
    console.error('Error stopping OrderMatchingEngine:', error);
  }

  try {
    await stakingService.stop();
    console.log('✅ StakingService stopped');
  } catch (error) {
    console.error('Error stopping StakingService:', error);
  }

  try {
    await kycService.stop();
    console.log('✅ KYCService stopped');
  } catch (error) {
    console.error('Error stopping KYCService:', error);
  }

  try {
    await onRampService.stop();
    console.log('✅ OnRampService stopped');
  } catch (error) {
    console.error('Error stopping OnRampService:', error);
  }

  try {
    await portfolioService.stop();
    console.log('✅ PortfolioService stopped');
  } catch (error) {
    console.error('Error stopping PortfolioService:', error);
  }

  try {
    await feeService.stop();
    console.log('✅ FeeService stopped');
  } catch (error) {
    console.error('Error stopping FeeService:', error);
  }

  try {
    await notificationService.stop();
    console.log('✅ NotificationService stopped');
  } catch (error) {
    console.error('Error stopping NotificationService:', error);
  }

  console.log('🎉 All services stopped');
}

// Alias for shutdownServices (used by server.ts)
export const shutdownServices = stopServices;

// Get service status
export function getServiceStatus(): {
  priceOracle: boolean;
  orderMatching: boolean;
  staking: boolean;
  kyc: boolean;
  onRamp: boolean;
  portfolio: boolean;
  fee: boolean;
  notifications: boolean;
} {
  return {
    priceOracle: priceOracleService ? true : false,
    orderMatching: orderMatchingEngine ? true : false,
    staking: stakingService ? true : false,
    kyc: kycService ? true : false,
    onRamp: onRampService ? true : false,
    portfolio: portfolioService ? true : false,
    fee: feeService ? true : false,
    notifications: notificationService ? true : false,
  };
}