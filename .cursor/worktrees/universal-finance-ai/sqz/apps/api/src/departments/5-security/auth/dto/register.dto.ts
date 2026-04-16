export class RegisterDto {
  email: string;
  name: string;
  password: string;
  walletAddress?: string;
  walletSignature?: string;
  tenantId: string;
}

export class RegisterResponseDto {
  id: string;
  email: string;
  name: string;
  role: string;
  tenantId: string;
  twoFactorEnabled: boolean;
  createdAt: Date;
}