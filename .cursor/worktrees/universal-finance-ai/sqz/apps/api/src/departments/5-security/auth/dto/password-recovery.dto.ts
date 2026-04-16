export class ForgotPasswordDto {
  email: string;
}

export class ResetPasswordDto {
  token: string;
  newPassword: string;
}

export class ResetPasswordResponseDto {
  success: boolean;
  message: string;
}