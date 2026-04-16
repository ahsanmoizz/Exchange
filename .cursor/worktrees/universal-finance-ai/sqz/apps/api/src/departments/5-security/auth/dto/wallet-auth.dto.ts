export class WalletAuthDto {
  walletAddress: string;
  signature: string;
  message: string;
  timestamp: number;
}

export class WalletAuthResponseDto {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
    tenantId: string;
    walletAddress: string;
  };
}