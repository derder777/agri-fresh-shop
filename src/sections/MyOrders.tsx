import { useState } from 'react';
import type { Order } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { StatusBadge } from '@/components/order/StatusBadge';
import { formatDateTime, formatOrderNo, formatPrice } from '@/lib/format';
import { ArrowLeft, Package, Phone, Repeat, RotateCcw, Store, Truck, User, XCircle } from 'lucide-react';

interface MyOrdersProps {
  orders: Order[];
  loading: boolean;
  onBack: () => void;
  onReorder: (order: Order) => void;
  onCancel: (order: Order) => Promise<void> | void;
  onSwitchUser?: () => void;
}

export function MyOrders({ orders, loading, onBack, onReorder, onCancel, onSwitchUser }: MyOrdersProps) {
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const sortedOrders = [...orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const handleCancel = async (order: Order) => {
    setCancellingId(order.id);
    try {
      await onCancel(order);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white">
      <header className="sticky top-0 z-10 bg-white shadow-sm">
        <div className="mx-auto max-w-3xl px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <Button variant="ghost" onClick={onBack} className="-ml-4 text-green-700">
                <ArrowLeft className="mr-2 h-4 w-4" />
                返回首页
              </Button>
              <h1 className="ml-4 text-xl font-bold text-green-800">我的订单</h1>
            </div>
            {onSwitchUser && (
              <Button variant="outline" size="sm" onClick={onSwitchUser}>
                <Repeat className="mr-1 h-4 w-4" />
                切换账号
              </Button>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-6">
        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 2 }).map((_, index) => (
              <Card key={index}>
                <CardHeader>
                  <Skeleton className="h-5 w-48" />
                </CardHeader>
                <CardContent className="space-y-3">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-8 w-1/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : sortedOrders.length === 0 ? (
          <div className="py-20 text-center">
            <Package className="mx-auto mb-4 h-20 w-20 text-gray-300" />
            <h2 className="text-xl font-medium text-gray-600">暂无订单</h2>
            <p className="mt-2 text-gray-500">您还没有下过订单</p>
            <Button onClick={onBack} className="mt-6 bg-green-600 hover:bg-green-700">
              去购物
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {sortedOrders.map((order) => (
              <Card key={order.id} className="overflow-hidden">
                <CardHeader className="bg-gray-50 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="text-sm font-medium text-gray-700">
                        {formatOrderNo(order.id)}
                      </span>
                      <span className="text-sm text-gray-500">
                        {formatDateTime(order.createdAt)}
                      </span>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>
                </CardHeader>
                <CardContent className="py-4">
                  <div className="mb-4 space-y-3">
                    {order.items.map((item, index) => (
                      <div key={`${item.productId}-${index}`} className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded bg-gray-100 text-xl">
                            {item.image || '🥬'}
                          </div>
                          <div>
                            <p className="font-medium">{item.productName}</p>
                            <p className="text-sm text-gray-500">
                              {formatPrice(item.price)}/{item.unit} × {item.quantity}
                            </p>
                          </div>
                        </div>
                        <span className="font-medium">
                          {formatPrice(item.price * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2 border-t pt-4">
                    <div className="flex items-center justify-between">
                      <div className="flex flex-wrap items-center gap-4">
                        <span className="flex items-center gap-1 text-sm">
                          <User className="h-4 w-4 text-gray-400" />
                          {order.customerName}
                        </span>
                        <span className="flex items-center gap-1 text-sm">
                          <Phone className="h-4 w-4 text-gray-400" />
                          {order.customerPhone}
                        </span>
                        <span className="flex items-center gap-1 text-sm text-gray-600">
                          {order.deliveryType === 'pickup' ? (
                            <>
                              <Store className="h-4 w-4" /> 自提
                            </>
                          ) : (
                            <>
                              <Truck className="h-4 w-4" /> 配送
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    {order.deliveryType === 'delivery' && order.deliveryAddress && (
                      <p className="text-sm text-gray-600">
                        <span className="text-gray-400">地址：</span>
                        {order.deliveryAddress}
                      </p>
                    )}

                    <p className="text-sm text-gray-600">
                      <span className="text-gray-400">
                        {order.deliveryType === 'pickup' ? '自提时间：' : '配送时间：'}
                      </span>
                      {order.pickupTime || order.deliveryTime}
                    </p>

                    {order.remark && (
                      <p className="text-sm text-gray-600">
                        <span className="text-gray-400">备注：</span>
                        {order.remark}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                    <div>
                      <span className="text-sm text-gray-500">订单金额 </span>
                      <span className="text-xl font-bold text-green-600">
                        {formatPrice(order.totalAmount)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {order.status === 'pending' && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={cancellingId === order.id}
                              className="border-red-200 text-red-600 hover:bg-red-50"
                            >
                              <XCircle className="mr-1 h-4 w-4" />
                              {cancellingId === order.id ? '取消中...' : '取消订单'}
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>确认取消订单？</AlertDialogTitle>
                              <AlertDialogDescription>
                                取消后商品库存会自动回补，此操作不可撤销。
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>再想想</AlertDialogCancel>
                              <AlertDialogAction
                                className="bg-red-600 hover:bg-red-700"
                                onClick={() => void handleCancel(order)}
                              >
                                确认取消
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-green-300 text-green-700 hover:bg-green-50"
                        onClick={() => onReorder(order)}
                      >
                        <RotateCcw className="mr-1 h-4 w-4" />
                        再来一单
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}