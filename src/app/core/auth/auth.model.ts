

/** Mirrors Famenova.Shared/Dtos/Auth/AuthResponseDto.cs */
export interface AuthResponseDto {
  accessToken: string;
  expiresAtUtc: string;
  userId: number;
  email: string;
  fullName: string;
  roles: string[];
  refreshToken: string;
  refreshTokenExpiresAtUtc: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
}

/** famenova.Domain/Constants/AppRoles.cs */
export const AppRoles = {
  Customer: 'Customer',
  Pharmacist: 'Pharmacist',
  Admin: 'Admin',
} as const;
export type AppRole = (typeof AppRoles)[keyof typeof AppRoles];

/** What the UI needs to know about the signed-in user */
export interface CurrentUser {
  id: number;
  email: string;
  fullName: string;
  roles: string[];
}