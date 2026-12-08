import { useMemo, useState } from 'react';
import type { Product } from '@/types';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { formatPrice } from '@/lib/format';
import { Minus, Plus, Search, ShoppingCart, Store, User, X } from 'lucide-react';

type SortKey = 'newest' | 'price-asc' | 'price-desc' | 'stock-desc';

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'newest', label: '最新上架' },
  { value: 'price-asc', label: '价格从低到高' },
  { value: 'price-desc', label: '价格从高到低' },
  { value: 'stock-desc', label: '库存优先' },
];

interface ProductListProps {
  products: Product[];
  onAddToCart: (product: Product, quantity: number) => void;
  cartCount: number;
  onViewCart: () => void;
  onViewOrders: () => void;
  onSellerLogin: () => void;
  isSeller: boolean;
  onSellerCenter: () => void;
  onLogout: () => void;
  currentUserName: string | null;
}

export function ProductList({
  products,
  onAddToCart,
  cartCount,
  onViewCart,
  onViewOrders,
  onSellerLogin,
  isSeller,
  onSellerCenter,
  onLogout,
  currentUserName,
}: ProductListProps) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortKey, setSortKey] = useState<SortKey>('newest');

  const categories = useMemo(
    () => ['all', ...Array.from(new Set(products.map((product) => product.category)))],
    [products],
  );

  const visibleProducts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const filtered = products.filter((product) => {
      const matchesSearch = !term
        || product.name.toLowerCase().includes(term)
        || product.description.toLowerCase().includes(term)
        || product.category.toLowerCase().includes(term);
      const matchesCategory = selectedCategory === 'all' || product.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });

    const sorted = [...filtered];
    switch (sortKey) {
      case 'price-asc':
        sorted.sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        sorted.sort((a, b) => b.price - a.price);
        break;
      case 'stock-desc':
        sorted.sort((a, b) => b.stock - a.stock);
        break;
      default:
        sorted.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
    }
    return sorted;
  }, [products, searchTerm, selectedCategory, sortKey]);

  const getQuantity = (product: Product) => product.stock <= 0 ? 0 : quantities[product.id] || 1;

  const updateQuantity = (product: Product, delta: number) => {
    setQuantities((prev) => {
      const next = Math.min(
        Math.max(1, (prev[product.id] || 1) + delta),
        Math.max(1, product.stock),
      );
      return { ...prev, [product.id]: next };
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white">
      <header className="sticky top-0 z-20 bg-white/95 shadow-sm backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:py-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className="flex min-w-0 items-center gap-2 text-left"
            >
              <span className="text-3xl">🌾</span>
              <span className="min-w-0">
                <span className="block text-lg font-bold leading-tight text-green-800 sm:text-xl">
                  农家鲜品
                </span>
                <span className="hidden text-xs text-green-600 sm:block">
                  新鲜直达 · 绿色健康
                </span>
              </span>
            </button>

            <div className="flex items-center gap-2">
              {currentUserName && !isSeller && (
                <span className="hidden text-sm text-green-700 lg:inline">
                  你好，{currentUserName}
                </span>
              )}
              {isSeller ? (
                <>
                  <Button
                    size="sm"
                    onClick={onSellerCenter}
                    aria-label="卖家中心"
                    className="bg-green-600 hover:bg-green-700"
                  >
                    <Store className="h-4 w-4 sm:mr-1" />
                    <span className="hidden sm:inline">卖家中心</span>
                  </Button>
                  <Button variant="outline" size="sm" onClick={onLogout} aria-label="退出卖家账号">
                    退出
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onViewOrders}
                    aria-label="我的订单"
                    className="text-green-700"
                  >
                    <User className="h-4 w-4 sm:mr-1" />
                    <span className="hidden sm:inline">我的订单</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onSellerLogin}
                    aria-label="卖家入口"
                  >
                    <Store className="h-4 w-4 sm:mr-1" />
                    <span className="hidden sm:inline">卖家入口</span>
                  </Button>
                </>
              )}
              <Button
                onClick={onViewCart}
                aria-label={`购物车，${cartCount} 件商品`}
                className="relative bg-green-600 hover:bg-green-700"
              >
                <ShoppingCart className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">购物车</span>
                {cartCount > 0 && (
                  <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs text-white">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              placeholder="搜索农产品名称、描述或分类..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="pl-10 pr-10"
              aria-label="搜索农产品"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="清除搜索"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <select
            value={sortKey}
            onChange={(event) => setSortKey(event.target.value as SortKey)}
            aria-label="商品排序"
            className="h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 sm:w-40"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mb-6 flex gap-2 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categories.map((category) => (
            <Button
              key={category}
              variant={selectedCategory === category ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedCategory(category)}
              className={selectedCategory === category ? 'shrink-0 bg-green-600' : 'shrink-0'}
            >
              {category === 'all' ? '全部' : category}
            </Button>
          ))}
        </div>

        {visibleProducts.length === 0 ? (
          <div className="py-20 text-center">
            <span className="text-6xl">🌱</span>
            <p className="mt-4 text-gray-500">
              {products.length === 0 ? '暂无产品，请稍后再来' : '没有找到相关产品，换个关键词或分类试试'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleProducts.map((product) => {
              const soldOut = product.stock <= 0;
              const quantity = getQuantity(product);
              return (
                <Card key={product.id} className="flex flex-col overflow-hidden transition-shadow hover:shadow-lg">
                  <CardHeader className="pb-3">
                    <div className="mb-2 flex h-32 items-center justify-center rounded-lg bg-gradient-to-br from-green-50 to-emerald-50 text-7xl">
                      {product.image}
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-lg">{product.name}</CardTitle>
                      <Badge
                        variant="outline"
                        className={
                          soldOut
                            ? 'border-gray-300 bg-gray-100 text-gray-500'
                            : product.stock > 10
                              ? 'border-green-300 bg-green-50 text-green-700'
                              : 'border-amber-300 bg-amber-50 text-amber-700'
                        }
                      >
                        {soldOut ? '已售罄' : `库存 ${product.stock}`}
                      </Badge>
                    </div>
                    <CardDescription className="line-clamp-2 min-h-10 text-sm">
                      {product.description || '暂无描述'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex-1 pb-3">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="text-2xl font-bold text-green-600">
                          {formatPrice(product.price)}
                        </span>
                        <span className="text-sm text-gray-500">/{product.unit}</span>
                      </div>
                      <span className="text-xs text-gray-400">{product.category}</span>
                    </div>
                  </CardContent>
                  <CardFooter className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => updateQuantity(product, -1)}
                        disabled={soldOut || quantity <= 1}
                        aria-label="减少数量"
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="w-8 text-center font-medium">{quantity}</span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => updateQuantity(product, 1)}
                        disabled={soldOut || quantity >= product.stock}
                        aria-label="增加数量"
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                    <Button
                      onClick={() => {
                        if (soldOut) return;
                        onAddToCart(product, quantity);
                        setQuantities((prev) => ({ ...prev, [product.id]: 1 }));
                      }}
                      disabled={soldOut}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      {soldOut ? '已售罄' : '加入购物车'}
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <footer className="mt-12 bg-green-800 py-8 text-white">
        <div className="mx-auto max-w-7xl px-4">
          <div className="grid gap-6 sm:grid-cols-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-2xl">🌾</span>
                <span className="text-lg font-bold">农家鲜品</span>
              </div>
              <p className="mt-2 text-sm text-green-200">从田间到餐桌的新鲜</p>
            </div>
            <div>
              <p className="font-medium">配送与自提</p>
              <p className="mt-2 text-sm text-green-200">
                支持到店自提与送货上门，配送费按距离到付。
              </p>
            </div>
            <div>
              <p className="font-medium">联系我们</p>
              <p className="mt-2 text-sm text-green-200">
                电话：138-0000-0000
                <br />
                营业时间：每日 8:00-20:00
              </p>
            </div>
          </div>
          <p className="mt-6 border-t border-green-700 pt-4 text-center text-xs text-green-300">
            支持本地农户 · 享受绿色生活
          </p>
        </div>
      </footer>
    </div>
  );
}