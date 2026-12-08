import { useCallback, useEffect, useState } from 'react';

export type RouteName =
  | 'home'
  | 'cart'
  | 'checkout'
  | 'orders'
  | 'sellerProducts'
  | 'sellerOrders';

export type Route = {
  name: RouteName | 'notFound';
  path: string;
};

const PATHS: Record<RouteName, string> = {
  home: '/',
  cart: '/cart',
  checkout: '/checkout',
  orders: '/orders',
  sellerProducts: '/seller/products',
  sellerOrders: '/seller/orders',
};

const PATH_TO_NAME = new Map<string, RouteName>(
  Object.entries(PATHS).map(([name, path]) => [path, name as RouteName]),
);

const normalizePath = (raw: string) => {
  let path = raw.startsWith('/') ? raw : `/${raw}`;
  if (path.length > 1 && path.endsWith('/')) {
    path = path.replace(/\/+$/, '');
  }
  return path;
};

export const parseHash = (hash: string): Route => {
  const path = normalizePath(hash.replace(/^#/, ''));
  const name = PATH_TO_NAME.get(path);
  return name ? { name, path } : { name: 'notFound', path };
};

const currentRoute = () => parseHash(window.location.hash);

export const useHashRoute = () => {
  const [route, setRoute] = useState<Route>(currentRoute);

  useEffect(() => {
    const onChange = () => setRoute(currentRoute());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = useCallback((name: RouteName) => {
    const path = PATHS[name];
    if (window.location.hash === `#${path}`) {
      setRoute(parseHash(`#${path}`));
      return;
    }
    window.location.hash = path;
  }, []);

  return { route, navigate };
};