import type {
  CreateOrderPayload,
  Order,
  OrderStatus,
  Product,
  ProductInput,
} from '@/types';

const BASE = '/api';

let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

export const onUnauthorized = (handler: (() => void) | null) => {
  unauthorizedHandler = handler;
};

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function parseBody(text: string): { error?: string } & Record<string, unknown> {
  try {
    return JSON.parse(text);
  } catch {
    return { error: text.slice(0, 120) };
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError('网络连接失败，请确认后端服务已启动', 0);
  }

  const text = await response.text();
  const data = text ? parseBody(text) : null;

  if (!response.ok) {
    if (response.status === 401 && unauthorizedHandler) {
      unauthorizedHandler();
    }
    throw new ApiError(
      (data?.error as string) || `请求失败（${response.status}）`,
      response.status,
    );
  }

  return data as T;
}

export const fetchProducts = () => request<Product[]>('/products');

export const createProduct = (input: ProductInput) =>
  request<Product>('/products', { method: 'POST', body: JSON.stringify(input) });

export const updateProduct = (id: string, updates: Partial<ProductInput>) =>
  request<Product>(`/products/${id}`, { method: 'PATCH', body: JSON.stringify(updates) });

export const deleteProduct = (id: string) =>
  request<{ ok: boolean }>(`/products/${id}`, { method: 'DELETE' });

export const fetchOrders = (phone?: string) =>
  request<Order[]>(`/orders${phone ? `?phone=${encodeURIComponent(phone)}` : ''}`);

export const createOrder = (payload: CreateOrderPayload) =>
  request<Order>('/orders', { method: 'POST', body: JSON.stringify(payload) });

export const updateOrderStatus = (id: string, status: OrderStatus) =>
  request<Order>(`/orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });

export const batchUpdateOrderStatus = (ids: string[], status: OrderStatus) =>
  request<{ updated: number }>('/orders/batch/status', {
    method: 'POST',
    body: JSON.stringify({ ids, status }),
  });

export const cancelOrder = (id: string, phone: string) =>
  request<Order>(`/orders/${id}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ phone }),
  });

export const sellerLogin = (password: string) =>
  request<{ token: string }>('/seller/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });

export const changeSellerPassword = (oldPassword: string, newPassword: string) =>
  request<{ token: string }>('/seller/password', {
    method: 'POST',
    body: JSON.stringify({ oldPassword, newPassword }),
  });