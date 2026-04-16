import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';

class ApiClient {
  private client: AxiosInstance;
  private baseURL: string;

  constructor() {
    this.baseURL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

    this.client = axios.create({
      baseURL: this.baseURL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        // Add auth token if available
        const token = this.getAuthToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        // Handle common errors
        if (error.response) {
          const { status, data } = error.response;

          switch (status) {
            case 401:
              // Clear auth token on 401
              this.clearAuthToken();
              window.location.href = '/login';
              break;
            case 403:
              console.error('Forbidden:', data);
              break;
            case 404:
              console.error('Not found:', data);
              break;
            case 429:
              console.error('Rate limited:', data);
              break;
            case 500:
              console.error('Server error:', data);
              break;
          }
        } else if (error.request) {
          console.error('Network error:', error.request);
        } else {
          console.error('Request error:', error.message);
        }

        return Promise.reject(error);
      }
    );
  }

  private getAuthToken(): string | null {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('auth_token');
    }
    return null;
  }

  private clearAuthToken(): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('auth_token');
    }
  }

  setAuthToken(token: string): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem('auth_token', token);
    }
  }

  async get<T = any>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return this.client.get(url, config);
  }

  async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return this.client.post(url, data, config);
  }

  async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return this.client.put(url, data, config);
  }

  async patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return this.client.patch(url, data, config);
  }

  async delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return this.client.delete(url, config);
  }

  // Web3 specific methods
  async generateNonce(walletAddress: string): Promise<string> {
    const response = await this.post<{ nonce: string }>('/api/web3/nonce', { walletAddress });
    return response.data.nonce;
  }

  async verifySignature(walletAddress: string, signature: string, nonce: string): Promise<boolean> {
    const response = await this.post<{ valid: boolean }>('/api/web3/verify', {
      walletAddress,
      signature,
      nonce,
    });
    return response.data.valid;
  }

  async getTokenBalance(currency: string): Promise<string> {
    const response = await this.get<{ balance: string }>('/api/web3/balance', {
      params: { currency },
    });
    return response.data.balance;
  }

  async stakeTokens(poolId: string, amount: string): Promise<string> {
    const response = await this.post<{ transactionHash: string }>('/api/web3/stake', {
      poolId,
      amount,
    });
    return response.data.transactionHash;
  }

  async unstakeTokens(positionId: string): Promise<string> {
    const response = await this.post<{ transactionHash: string }>('/api/web3/unstake', {
      positionId,
    });
    return response.data.transactionHash;
  }

  async claimRewards(positionId: string): Promise<string> {
    const response = await this.post<{ transactionHash: string }>('/api/web3/rewards/claim', {
      positionId,
    });
    return response.data.transactionHash;
  }

  async transferTokens(recipientAddress: string, amount: string): Promise<string> {
    const response = await this.post<{ transactionHash: string }>('/api/web3/transfer', {
      recipientAddress,
      amount,
    });
    return response.data.transactionHash;
  }

  async createEscrow(
    recipientAddress: string,
    amount: string,
    unlockTime: number,
    description?: string
  ): Promise<string> {
    const response = await this.post<{ transactionHash: string }>('/api/web3/escrow/create', {
      recipientAddress,
      amount,
      unlockTime,
      description,
    });
    return response.data.transactionHash;
  }

  async releaseEscrow(escrowId: string): Promise<string> {
    const response = await this.post<{ transactionHash: string }>('/api/web3/escrow/release', {
      escrowId,
    });
    return response.data.transactionHash;
  }

  async cancelEscrow(escrowId: string): Promise<string> {
    const response = await this.post<{ transactionHash: string }>('/api/web3/escrow/cancel', {
      escrowId,
    });
    return response.data.transactionHash;
  }

  async getGasPrice(speed: 'slow' | 'standard' | 'fast' | 'urgent' = 'standard'): Promise<string> {
    const response = await this.get<{ gasPrice: string }>('/api/web3/gas/price', {
      params: { speed },
    });
    return response.data.gasPrice;
  }

  async estimateGas(to: string, data: string, value?: string): Promise<string> {
    const response = await this.post<{ gasEstimate: string }>('/api/web3/gas/estimate', {
      to,
      data,
      value,
    });
    return response.data.gasEstimate;
  }

  async getTransaction(txHash: string): Promise<any> {
    const response = await this.get<{ transaction: any }>('/api/web3/transaction', {
      params: { txHash },
    });
    return response.data.transaction;
  }

  async getContractEvents(
    contractAddress: string,
    eventName: string,
    fromBlock?: number,
    toBlock?: number
  ): Promise<any[]> {
    const response = await this.get<{ events: any[] }>('/api/web3/events', {
      params: { contractAddress, eventName, fromBlock, toBlock },
    });
    return response.data.events;
  }

  async getWeb3Health(): Promise<any> {
    const response = await this.get('/api/web3/health');
    return response.data;
  }

  async getSupportedNetworks(): Promise<any[]> {
    const response = await this.get<{ networks: any[] }>('/api/web3/networks');
    return response.data.networks;
  }

  async getContractAddresses(): Promise<any> {
    const response = await this.get<{ contracts: any }>('/api/web3/contracts');
    return response.data.contracts;
  }
}

// Singleton instance
export const apiClient = new ApiClient();