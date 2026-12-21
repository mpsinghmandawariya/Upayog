import { apiClient, clearAuthStorage, getStoredRefreshToken, persistAuthTokens } from "./apiClient";
import type { AuthUser } from "@/types/domain";

export interface AuthResponsePayload {
  user: AuthUser;
  tokens: {
    accessToken: string;
    refreshToken: string;
    expiresIn: string;
  };
  verification?: {
    mobileOtp?: { devOtpCode?: string; deliveryChannelStatus: string };
    emailVerification?: { devOtpCode?: string; deliveryChannelStatus: string };
  };
}

export interface SessionRecord {
  id: string;
  userAgent: string;
  ipAddress: string;
  createdAt: string;
  expiresAt: string;
}

export const authService = {
  async register(input: {
    fullName: string;
    email: string;
    mobile: string;
    password: string;
    confirmPassword: string;
  }): Promise<AuthResponsePayload> {
    const res = await apiClient.post("/auth/register", input);
    const data = res.data.data as AuthResponsePayload;
    persistAuthTokens(data.tokens.accessToken, data.tokens.refreshToken);
    return data;
  },

  async login(input: { identifier: string; password: string }): Promise<AuthResponsePayload> {
    const res = await apiClient.post("/auth/login", input);
    const data = res.data.data as AuthResponsePayload;
    persistAuthTokens(data.tokens.accessToken, data.tokens.refreshToken);
    return data;
  },

  async sendOtp(input: { target: string; channel: "MOBILE_OTP" | "EMAIL_VERIFY" }) {
    const res = await apiClient.post("/auth/send-otp", input);
    return res.data.data as { target: string; channel: string; devOtpCode?: string; deliveryChannelStatus: string };
  },

  async verifyOtp(input: { target: string; channel: "MOBILE_OTP" | "EMAIL_VERIFY"; otp: string }) {
    const res = await apiClient.post("/auth/verify-otp", input);
    return res.data.data.user as AuthUser;
  },

  async forgotPassword(identifier: string) {
    const res = await apiClient.post("/auth/forgot-password", { identifier });
    return res.data.data as { accepted: boolean; target?: string; devOtpCode?: string };
  },

  async resetPassword(input: {
    identifier: string;
    otp: string;
    newPassword: string;
    confirmPassword: string;
  }) {
    const res = await apiClient.post("/auth/reset-password", input);
    return res.data.data;
  },

  async logout(): Promise<void> {
    try {
      const refreshToken = getStoredRefreshToken();
      await apiClient.post("/auth/logout", refreshToken ? { refreshToken } : {});
    } finally {
      clearAuthStorage();
    }
  },

  async logoutAll(): Promise<void> {
    try {
      await apiClient.post("/auth/logout-all");
    } finally {
      clearAuthStorage();
    }
  },

  async getProfile(): Promise<AuthUser> {
    const res = await apiClient.get("/users/me");
    return res.data.data.user as AuthUser;
  },

  async updateProfile(input: { fullName?: string; avatarUrl?: string }): Promise<AuthUser> {
    const res = await apiClient.patch("/users/me", input);
    return res.data.data.user as AuthUser;
  },

  async changePassword(input: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) {
    const res = await apiClient.post("/users/me/change-password", input);
    return res.data.data;
  },

  async listSessions(): Promise<SessionRecord[]> {
    const res = await apiClient.get("/users/me/sessions");
    return res.data.data.sessions as SessionRecord[];
  },

  async revokeSession(sessionId: string): Promise<void> {
    await apiClient.delete(`/users/me/sessions/${sessionId}`);
  }
};
