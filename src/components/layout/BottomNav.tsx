import type { RouteName } from '@/hooks/useHashRoute';
import { cn } from '@/lib/utils';
import { Home, ShoppingCart, Package, Store, ClipboardList } from 'lucide-react';

interface BottomNavProps {
  current: RouteName | 'notFound';
  cartCount: number;
  isSeller: boolean;
  onHome: () => void;
  onCart: () => void;
  onOrders: () => void;
  onSeller: () => void;
}

export function BottomNav({
  current,
  cartCount,
  isSeller,
  onHome,
  onCart,
  onOrders,
  onSeller,
}: BottomNavProps) {
  const items = [
    { key: 'home', label: '首页', icon: Home, active: current === 'home', onClick: onHome },
    {
      key: 'cart',
      label: '购物车',
      icon: ShoppingCart,
      active: current === 'cart' || current === 'checkout',
      onClick: onCart,
      badge: cartCount,
    },
    {
      key: 'orders',
      label: '订单',
      icon: Package,
      active: current === 'orders',
      onClick: onOrders,
    },
    {
      key: 'seller',
      label: isSeller ? '卖家中心' : '卖家入口',
      icon: isSeller ? ClipboardList : Store,
      active: current === 'sellerProducts' || current === 'sellerOrders',
      onClick: onSeller,
    },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-green-100 bg-white/95 backdrop-blur md:hidden">
      <div className="mx-auto grid max-w-md grid-cols-4 pb-[env(safe-area-inset-bottom)]">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              aria-label={item.label}
              aria-current={item.active ? 'page' : undefined}
              className={cn(
                'relative flex flex-col items-center gap-1 py-2 text-xs transition-colors',
                item.active ? 'text-green-600' : 'text-gray-500 hover:text-green-600',
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
              {item.badge ? (
                <span className="absolute right-1/2 top-1 flex h-4 min-w-4 -translate-y-1/2 translate-x-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-medium leading-none text-white">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
}