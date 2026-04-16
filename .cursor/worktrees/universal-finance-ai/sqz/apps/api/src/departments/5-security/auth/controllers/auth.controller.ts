import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { AuthService } from '../services/auth.service';
import { RegisterDto } from '../dto/register.dto';
import { LoginDto } from '../dto/login.dto';
import { WalletAuthDto } from '../dto/wallet-auth.dto';
import { ForgotPasswordDto, ResetPasswordDto } from '../dto/password-recovery.dto';

@Controller('auth')
@UsePipes(new ValidationPipe({ transform: true }))
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() registerDto: RegisterDto) {
    try {
      const user = await this.authService.register(registerDto);
      return {
        success: true,
        data: user,
        message: 'Registration successful',
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto) {
    try {
      const result = await this.authService.login(loginDto);

      if (result.requiresTwoFactor) {
        return {
          success: true,
          requiresTwoFactor: true,
          userId: result.userId,
          message: '2FA required',
        };
      }

      return {
        success: true,
        data: result,
        message: 'Login successful',
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @Post('wallet-auth')
  @HttpCode(HttpStatus.OK)
  async walletAuth(@Body() walletAuthDto: WalletAuthDto) {
    try {
      const result = await this.authService.walletAuth(walletAuthDto);
      return {
        success: true,
        data: result,
        message: 'Wallet authentication successful',
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refreshToken(@Body('refreshToken') refreshToken: string) {
    try {
      const tokens = await this.authService.refreshToken(refreshToken);
      return {
        success: true,
        data: tokens,
        message: 'Token refreshed successfully',
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Body('refreshToken') refreshToken: string) {
    try {
      await this.authService.logout(refreshToken);
      return {
        success: true,
        message: 'Logged out successfully',
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
    try {
      const result = await this.authService.forgotPassword(forgotPasswordDto);
      return {
        success: true,
        message: result.message,
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
    try {
      const result = await this.authService.resetPassword(resetPasswordDto);
      return {
        success: true,
        message: result.message,
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @Post('2fa/setup')
  @HttpCode(HttpStatus.OK)
  async setupTwoFactor(@Body('userId') userId: string) {
    try {
      const result = await this.authService.setupTwoFactor(userId);
      return {
        success: true,
        data: result,
        message: '2FA setup initiated',
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @Post('2fa/verify')
  @HttpCode(HttpStatus.OK)
  async verifyTwoFactor(
    @Body('userId') userId: string,
    @Body('secret') secret: string,
    @Body('token') token: string,
  ) {
    try {
      const result = await this.authService.verifyAndEnableTwoFactor(userId, secret, token);
      return {
        success: true,
        message: result.message,
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message,
      };
    }
  }

  @Post('2fa/disable')
  @HttpCode(HttpStatus.OK)
  async disableTwoFactor(
    @Body('userId') userId: string,
    @Body('password') password: string,
  ) {
    try {
      const result = await this.authService.disableTwoFactor(userId, password);
      return {
        success: true,
        message: result.message,
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message,
      };
    }
  }
}