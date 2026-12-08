import type { CartItem } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { formatPrice } from '@/lib/format';
import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';

interface CartProps {
  cart: CartItem[];
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onCheckout: () => void;
  onBack: () => void;
  total: number;
}

export function Cart({ cart, onUpdateQuantity, onRemoveItem, onCheckout, onBack, total }: CartProps) {
  if (cart.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-green-50 to-white">
        <header className="bg-white shadow-sm">
          <div className="mx-auto max-w-7xl px-4 py-4">
            <Button variant="ghost" onClick={onBack} className="text-green-700">
              <ArrowLeft className="mr-2 h-4 w-4" />
              返回购物
            </Button>
          </div>
        </header>
        <div className="flex flex-col items-center justify-center px-4 py-20">
          <ShoppingBag className="mb-4 h-24 w-24 text-gray-300" />
          <h2 className="text-xl font-medium text-gray-600">购物车是空的</h2>
          <p className="mt-2 text-gray-500">快去选购新鲜农产品吧！</p>
          <Button onClick={onBack} className="mt-6 bg-green-600 hover:bg-green-700">
            去购物
          </Button>
        </div>
      </div>
    );
  }

  const totalCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white">
      <header className="sticky top-0 z-10 bg-white shadow-sm">
        <div className="mx-auto max-w-3xl px-4 py-4">
          <div className="flex items-center">
            <Button variant="ghost" onClick={onBack} className="-ml-4 text-green-700">
              <ArrowLeft className="mr-2 h-4 w-4" />
              继续购物
            </Button>
            <h1 className="ml-4 text-xl font-bold text-green-800">购物车</h1>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5" />
              已选商品（{cart.length} 种 / {totalCount} 件）
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {cart.map((item) => {
              const atLimit = item.quantity >= item.product.stock;
              return (
                <div
                  key={item.product.id}
                  className="flex flex-wrap items-center gap-3 border-b py-3 last:border-0"
                >
                  <div className="text-4xl">{item.product.image}</div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-medium">{item.product.name}</h3>
                    <p className="text-sm text-gray-500">
                      {formatPrice(item.product.price)}/{item.product.unit}
                    </p>
                    {atLimit && (
                      <p className="text-xs text-amber-600">已达库存上限 {item.product.stock}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => onUpdateQuantity(item.product.id, item.quantity - 1)}
                      aria-label="减少数量"
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="w-10 text-center font-medium">{item.quantity}</span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1)}
                      disabled={item.quantity >= item.product.stock}
                      aria-label="增加数量"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="w-20 text-right font-bold text-green-600">
                    {formatPrice(item.product.price * item.quantity)}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-red-500 hover:text-red-700"
                    onClick={() => onRemoveItem(item.product.id)}
                    aria-label={`删除 ${item.product.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              );
            })}
          </CardContent>
          <Separator />
          <CardFooter className="flex flex-col gap-4 pt-6">
            <div className="flex w-full items-center justify-between">
              <span className="text-gray-600">商品小计</span>
              <span className="text-xl font-bold text-green-600">{formatPrice(total)}</span>
            </div>
            <p className="w-full text-right text-xs text-gray-400">
              到店自提免费，送货上门配送费按距离到付
            </p>
            <Button
              onClick={onCheckout}
              className="h-12 w-full bg-green-600 text-lg hover:bg-green-700"
            >
              去结算
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}