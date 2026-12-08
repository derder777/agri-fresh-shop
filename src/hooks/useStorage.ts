import { useCallback, useEffect, useState } from 'react';
import type { CartItem, Order, OrderStatus, Product, ProductInput, User } from '@/types';
import * as api from '@/services/api';

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : '操作失败，请重试';

// ---------- 当前客户（记住登录态，用于查看订单与结算预填） ----------
export const getCurrentUser = (): User | null => {
  try {
    const stored = localStorage.getItem('currentUser');
    return stored ? (JSON.parse(stored) as User) : null;
  } catch {
    return null;
  }
};

export const setCurrentUser = (user: User | null) => {
  if (user) {
    localStorage.setItem('currentUser', JSON.stringify(user));
  } else {
    localStorage.removeItem('currentUser');
  }
};

// ---------- 商品 ----------
export const useProducts = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const list = await api.fetchProducts();
      setProducts(list);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addProduct = useCallback(async (input: ProductInput) => {
    const created = await api.createProduct(input);
    setProducts((prev) => [...prev, created]);
    return created;
  }, []);

  const updateProduct = useCallback(async (id: string, updates: Partial<ProductInput>) => {
    const updated = await api.updateProduct(id, updates);
    setProducts((prev) => prev.map((product) => (product.id === id ? updated : product)));
    return updated;
  }, []);

  const deleteProduct = useCallback(async (id: string) => {
    await api.deleteProduct(id);
    setProducts((prev) => prev.filter((product) => product.id !== id));
  }, []);

  return { products, addProduct, updateProduct, deleteProduct, loaded, error, refresh };
};

// ---------- 订单 ----------
type OrderScope = {
  phone?: string | null;
  seller?: boolean;
};

export const useOrders = ({ phone = null, seller = false }: OrderScope = {}) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    async (overridePhone?: string) => {
      const targetPhone = overridePhone ?? phone;
      if (!seller && !targetPhone) {
        setOrders([]);
        setLoaded(true);
        return;
      }
      setLoaded(false);
      try {
        const list = await api.fetchOrders(seller ? undefined : targetPhone ?? undefined);
        setOrders(list);
        setError(null);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoaded(true);
      }
    },
    [seller, phone],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setStatus = useCallback(async (id: string, status: OrderStatus) => {
    const updated = await api.updateOrderStatus(id, status);
    setOrders((prev) => prev.map((order) => (order.id === id ? updated : order)));
  }, []);

  const batchSetStatus = useCallback(
    async (ids: string[], status: OrderStatus) => {
      await api.batchUpdateOrderStatus(ids, status);
      await refresh();
    },
    [refresh],
  );

  const cancel = useCallback(
    async (id: string) => {
      if (!phone) throw new Error('请先登录后操作');
      const updated = await api.cancelOrder(id, phone);
      setOrders((prev) => prev.map((order) => (order.id === id ? updated : order)));
      return updated;
    },
    [phone],
  );

  return { orders, loaded, error, refresh, setStatus, batchSetStatus, cancel };
};

// ---------- 卖家认证 ----------
const SELLER_TOKEN_KEY = 'sellerToken';

export const useSellerAuth = () => {
  const [token, setToken] = useState<string | null>(() => {
    const stored = sessionStorage.getItem(SELLER_TOKEN_KEY);
    if (stored) api.setAuthToken(stored);
    return stored;
  });

  useEffect(() => {
    api.setAuthToken(token);
    if (token) {
      sessionStorage.setItem(SELLER_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(SELLER_TOKEN_KEY);
    }
  }, [token]);

  useEffect(() => {
    api.onUnauthorized(() => setToken(null));
    return () => api.onUnauthorized(null);
  }, []);

  const login = useCallback(async (password: string) => {
    const result = await api.sellerLogin(password);
    setToken(result.token);
  }, []);

  const logout = useCallback(() => setToken(null), []);

  const changePassword = useCallback(async (oldPassword: string, newPassword: string) => {
    const result = await api.changeSellerPassword(oldPassword, newPassword);
    setToken(result.token);
  }, []);

  return { isSeller: Boolean(token), login, logout, changePassword };
};

// ---------- 购物车（本地保存） ----------
export const useCart = () => {
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const stored = localStorage.getItem('cart');
      return stored ? (JSON.parse(stored) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('cart', JSON.stringify(cart));
  }, [cart]);

  const addToCart = useCallback((item: CartItem) => {
    setCart((prev) => {
      const existing = prev.find((entry) => entry.product.id === item.product.id);
      if (existing) {
        return prev.map((entry) =>
          entry.product.id === item.product.id
            ? { ...entry, quantity: entry.quantity + item.quantity }
            : entry,
        );
      }
      return [...prev, item];
    });
  }, []);

  const addItems = useCallback((items: CartItem[]) => {
    setCart((prev) => {
      let next = [...prev];
      for (const item of items) {
        const existing = next.find((entry) => entry.product.id === item.product.id);
        next = existing
          ? next.map((entry) =>
              entry.product.id === item.product.id
                ? { ...entry, quantity: entry.quantity + item.quantity }
                : entry,
            )
          : [...next, item];
      }
      return next;
    });
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((entry) => entry.product.id !== productId));
  }, []);

  const updateQuantity = useCallback(
    (productId: string, quantity: number) => {
      if (quantity <= 0) {
        removeFromCart(productId);
        return;
      }
      setCart((prev) =>
        prev.map((entry) =>
          entry.product.id === productId ? { ...entry, quantity } : entry,
        ),
      );
    },
    [removeFromCart],
  );

  const clearCart = useCallback(() => setCart([]), []);

  const syncCartProducts = useCallback((list: Product[]) => {
    setCart((prev) => {
      let changed = false;
      const next = prev.map((item) => {
        const fresh = list.find((product) => product.id === item.product.id);
        if (!fresh) return item;
        const quantity = Math.max(1, Math.min(item.quantity, fresh.stock));
        if (
          fresh.price !== item.product.price
          || fresh.stock !== item.product.stock
          || fresh.name !== item.product.name
          || quantity !== item.quantity
        ) {
          changed = true;
          return { ...item, product: fresh, quantity };
        }
        return item;
      });
      return changed ? next : prev;
    });
  }, []);

  const getCartTotal = useCallback(
    () => cart.reduce((sum, entry) => sum + entry.product.price * entry.quantity, 0),
    [cart],
  );

  const getCartCount = useCallback(
    () => cart.reduce((sum, entry) => sum + entry.quantity, 0),
    [cart],
  );

  return {
    cart,
    addToCart,
    addItems,
    removeFromCart,
    updateQuantity,
    clearCart,
    syncCartProducts,
    getCartTotal,
    getCartCount,
  };
};