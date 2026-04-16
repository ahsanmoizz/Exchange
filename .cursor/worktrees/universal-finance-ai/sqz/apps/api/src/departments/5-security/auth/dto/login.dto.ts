export class LoginDto {
  email: string;
  password: string;
  twoFactorCode?: string;
}

export class LoginResponseDto {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
    tenantId: string;
    twoFactorEnabled: boolean;
  };
  requiresTwoFactor: boolean;
}