import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../prisma.service';
import { JwtService } from '../../../../middleware/jwt.service';
import { PasswordService } from './password.service';
import { TwoFactorService } from './two-factor.service';
import { WalletAuthService } from './wallet-auth.service';
import { RegisterDto } from '../dto/register.dto';
import { LoginDto } from '../dto/login.dto';
import { WalletAuthDto } from '../dto/wallet-auth.dto';
import { ForgotPasswordDto, ResetPasswordDto } from '../dto/password-recovery.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private passwordService: PasswordService,
    private twoFactorService: TwoFactorService,
    private walletAuthService: WalletAuthService,
  ) {}

  async register(registerDto: RegisterDto) {
    // Validate password strength
    const passwordValidation = this.passwordService.validatePasswordStrength(registerDto.password);
    if (!passwordValidation.valid) {
      throw new Error(passwordValidation.message);
    }

    // Check if user already exists
    const existingUser = await this.prisma.user.findUnique({
      where: { email: registerDto.email },
    });

    if (existingUser) {
      throw new Error('User with this email already exists');
    }

    // Check if tenant exists
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: registerDto.tenantId },
    });

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    // Hash password
    const hashedPassword = await this.passwordService.hashPassword(registerDto.password);

    // Create user
    const user = await this.prisma.user.create({
      data: {
        email: registerDto.email,
        name: registerDto.name,
        password: hashedPassword,
        tenantId: registerDto.tenantId,
        role: 'USER', // Default role
        twoFactorEnabled: false,
      },
    });

    // Remove password from response
    const { password, twoFactorSecret, ...userWithoutSensitive } = user;

    return userWithoutSensitive;
  }

  async login(loginDto: LoginDto) {
    // Find user
    const user = await this.prisma.user.findUnique({
      where: { email: loginDto.email },
      include: { tenant: true },
    });

    if (!user) {
      throw new Error('Invalid credentials');
    }

    // Verify password
    const passwordValid = await this.passwordService.comparePassword(
      loginDto.password,
      user.password,
    );

    if (!passwordValid) {
      throw new Error('Invalid credentials');
    }

    // Check if 2FA is enabled
    if (user.twoFactorEnabled) {
      if (!loginDto.twoFactorCode) {
        return { requiresTwoFactor: true, userId: user.id };
      }

      // Verify 2FA code
      if (!user.twoFactorSecret) {
        throw new Error('2FA not configured');
      }

      const twoFactorValid = this.twoFactorService.verifyToken(
        user.twoFactorSecret,
        loginDto.twoFactorCode,
      );

      if (!twoFactorValid) {
        throw new Error('Invalid 2FA code');
      }
    }

    // Generate tokens
    const tokens = await this.generateTokens(user);

    // Remove sensitive data
    const { password, twoFactorSecret, ...userWithoutSensitive } = user;

    return {
      ...tokens,
      user: userWithoutSensitive,
      requiresTwoFactor: false,
    };
  }

  async walletAuth(walletAuthDto: WalletAuthDto) {
    // Verify wallet address
    if (!this.walletAuthService.validateWalletAddress(walletAuthDto.walletAddress)) {
      throw new Error('Invalid wallet address');
    }

    // Verify signature
    const isValidSignature = this.walletAuthService.verifySignature(
      walletAuthDto.message,
      walletAuthDto.signature,
      walletAuthDto.walletAddress,
    );

    if (!isValidSignature) {
      throw new Error('Invalid signature');
    }

    // Find user by wallet address (assuming wallet is linked to user)
    // For now, we'll create or find a user based on wallet
    // In a real implementation, you'd need to link wallets to users

    // This is a placeholder - you'll need to implement wallet-user linking
    throw new Error('Wallet authentication not fully implemented');
  }

  async generateTokens(user: any) {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
    };

    const accessToken = this.jwtService.sign(payload, '1h');
    const refreshToken = this.jwtService.sign({ sub: user.id }, '7d');

    // Store refresh token
    await this.prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: user.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      },
    });

    return {
      accessToken,
      refreshToken,
    };
  }

  async refreshToken(refreshToken: string) {
    // Verify refresh token
    let payload;
    try {
      payload = this.jwtService.verify(refreshToken);
    } catch (error) {
      throw new Error('Invalid refresh token');
    }

    // Check if token exists in database
    const tokenRecord = await this.prisma.refreshToken.findFirst({
      where: {
        token: refreshToken,
        userId: payload.sub,
        revoked: false,
        expiresAt: { gt: new Date() },
      },
    });

    if (!tokenRecord) {
      throw new Error('Refresh token not found or expired');
    }

    // Get user
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Generate new tokens
    const tokens = await this.generateTokens(user);

    // Revoke old refresh token
    await this.prisma.refreshToken.update({
      where: { id: tokenRecord.id },
      data: { revoked: true },
    });

    return tokens;
  }

  async logout(refreshToken: string) {
    // Revoke refresh token
    await this.prisma.refreshToken.updateMany({
      where: { token: refreshToken },
      data: { revoked: true },
    });
  }

  async forgotPassword(forgotPasswordDto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: forgotPasswordDto.email },
    });

    if (!user) {
      // Don't reveal that user doesn't exist
      return { success: true, message: 'If an account exists, a reset email has been sent' };
    }

    // Generate reset token
    const resetToken = this.jwtService.sign(
      { sub: user.id, purpose: 'password_reset' },
      '1h',
    );

    // Store reset token
    await this.prisma.passwordResetToken.create({
      data: {
        token: resetToken,
        userId: user.id,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
      },
    });

    // TODO: Send email with reset link
    // This would use nodemailer to send an email

    return { success: true, message: 'Password reset email sent' };
  }

  async resetPassword(resetPasswordDto: ResetPasswordDto) {
    // Verify reset token
    let payload;
    try {
      payload = this.jwtService.verify(resetPasswordDto.token);
    } catch (error) {
      throw new Error('Invalid or expired reset token');
    }

    if (payload.purpose !== 'password_reset') {
      throw new Error('Invalid token purpose');
    }

    // Check if token exists and is valid
    const tokenRecord = await this.prisma.passwordResetToken.findFirst({
      where: {
        token: resetPasswordDto.token,
        userId: payload.sub,
        used: false,
        expiresAt: { gt: new Date() },
      },
    });

    if (!tokenRecord) {
      throw new Error('Invalid or expired reset token');
    }

    // Validate new password
    const passwordValidation = this.passwordService.validatePasswordStrength(
      resetPasswordDto.newPassword,
    );
    if (!passwordValidation.valid) {
      throw new Error(passwordValidation.message);
    }

    // Hash new password
    const hashedPassword = await this.passwordService.hashPassword(resetPasswordDto.newPassword);

    // Update user password
    await this.prisma.user.update({
      where: { id: payload.sub },
      data: { password: hashedPassword },
    });

    // Mark token as used
    await this.prisma.passwordResetToken.update({
      where: { id: tokenRecord.id },
      data: { used: true },
    });

    // Revoke all user's refresh tokens
    await this.prisma.refreshToken.updateMany({
      where: { userId: payload.sub },
      data: { revoked: true },
    });

    return { success: true, message: 'Password reset successfully' };
  }

  async setupTwoFactor(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error('User not found');
    }

    if (user.twoFactorEnabled) {
      throw new Error('2FA already enabled');
    }

    // Generate new secret
    const { secret, otpauthUrl } = this.twoFactorService.generateSecret(user.email);

    // Generate QR code
    const qrCode = await this.twoFactorService.generateQRCode(otpauthUrl);

    // Generate backup codes
    const backupCodes = this.twoFactorService.generateBackupCodes();

    // Store secret temporarily (user needs to verify first)
    // In a real implementation, you might store this in a temporary cache

    return {
      secret,
      qrCode,
      backupCodes,
      otpauthUrl,
    };
  }

  async verifyAndEnableTwoFactor(userId: string, secret: string, token: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Verify token
    const isValid = this.twoFactorService.verifyToken(secret, token);

    if (!isValid) {
      throw new Error('Invalid 2FA code');
    }

    // Enable 2FA
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        twoFactorSecret: secret,
        twoFactorEnabled: true,
      },
    });

    return { success: true, message: '2FA enabled successfully' };
  }

  async disableTwoFactor(userId: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Verify password
    const passwordValid = await this.passwordService.comparePassword(password, user.password);

    if (!passwordValid) {
      throw new Error('Invalid password');
    }

    // Disable 2FA
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        twoFactorSecret: null,
        twoFactorEnabled: false,
      },
    });

    return { success: true, message: '2FA disabled successfully' };
  }
}