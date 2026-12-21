import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:5000/api/v1";

const STORAGE_ACCESS_KEY = "upayog_access_token";
const STORAGE_REFRESH_KEY = "upayog_refresh_token";
const STORAGE_BUSINESS_KEY = "upayog_active_business_id";

export function getStoredAccessToken(): string | null {
  return window.localStorage.getItem(STORAGE_ACCESS_KEY);
}

export function getStoredRefreshToken(): string | null {
  return window.localStorage.getItem(STORAGE_REFRESH_KEY);
}

export function getStoredBusinessId(): string | null {
  return window.localStorage.getItem(STORAGE_BUSINESS_KEY);
}

export function persistAuthTokens(accessToken: string, refreshToken?: string): void {
  window.localStorage.setItem(STORAGE_ACCESS_KEY, accessToken);
  if (refreshToken) {
    window.localStorage.setItem(STORAGE_REFRESH_KEY, refreshToken);
  }
}

export function persistActiveBusinessId(businessId: string | null): void {
  if (businessId) {
    window.localStorage.setItem(STORAGE_BUSINESS_KEY, businessId);
  } else {
    window.localStorage.removeItem(STORAGE_BUSINESS_KEY);
  }
}

export function clearAuthStorage(): void {
  window.localStorage.removeItem(STORAGE_ACCESS_KEY);
  window.localStorage.removeItem(STORAGE_REFRESH_KEY);
  window.localStorage.removeItem(STORAGE_BUSINESS_KEY);
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json"
  }
});

apiClient.interceptors.request.use((config) => {
  const requestId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `req-${Date.now()}`;
  config.headers["X-Request-Id"] = requestId;

  const token = getStoredAccessToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  const businessId = getStoredBusinessId();
  if (businessId && !config.headers["X-Business-Id"]) {
    config.headers["X-Business-Id"] = businessId;
  }

  return config;
});

let refreshPromise: Promise<string | null> | null = null;

async function attemptTokenRefresh(): Promise<string | null> {
  const refreshToken = getStoredRefreshToken();
  try {
    const res = await axios.post(
      `${API_BASE_URL}/auth/refresh`,
      refreshToken ? { refreshToken } : {},
      { withCredentials: true }
    );
    const data = res.data?.data;
    if (data?.tokens?.accessToken) {
      persistAuthTokens(data.tokens.accessToken, data.tokens.refreshToken);
      return data.tokens.accessToken as string;
    }
    return null;
  } catch {
    clearAuthStorage();
    return null;
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const url = originalRequest?.url ?? "";

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !url.includes("/auth/login") &&
      !url.includes("/auth/register") &&
      !url.includes("/auth/refresh")
    ) {
      originalRequest._retry = true;
      if (!refreshPromise) {
        refreshPromise = attemptTokenRefresh().finally(() => {
          refreshPromise = null;
        });
      }
      const nextAccess = await refreshPromise;
      if (nextAccess) {
        originalRequest.headers.Authorization = `Bearer ${nextAccess}`;
        return apiClient(originalRequest);
      }
    }
    return Promise.reject(error);
  }
);

export interface ApiClientError {
  statusCode?: number;
  code: string;
  message: string;
  requestId?: string;
}

interface BackendErrorShape {
  message?: string;
  requestId?: string;
  error?: {
    code?: string;
  };
}

export function extractApiError(err: unknown): ApiClientError {
  if (err instanceof AxiosError) {
    const data = err.response?.data as BackendErrorShape | undefined;
    return {
      statusCode: err.response?.status,
      code: data?.error?.code ?? "NETWORK_ERROR",
      message: data?.message ?? err.message ?? "Failed to reach API server",
      requestId: data?.requestId
    };
  }
  if (err instanceof Error) {
    return {
      code: "CLIENT_ERROR",
      message: err.message
    };
  }
  return {
    code: "UNKNOWN_ERROR",
    message: "An unexpected client error occurred"
  };
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export function getApiDocsUrl(): string {
  return `${API_BASE_URL.replace(/\/$/, "")}/docs`;
}
