export interface ApiSuccessEnvelope<T, M = Record<string, unknown>> {
  success: true;
  message: string;
  data: T;
  meta?: M;
  requestId: string;
  timestamp: string;
}

export interface ApiErrorEnvelope {
  success: false;
  message: string;
  error: {
    code: string;
    details?: Array<{ field?: string; message: string }>;
  };
  requestId: string;
  timestamp: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
