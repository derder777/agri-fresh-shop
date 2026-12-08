import { useState } from 'react';
import type { Order, OrderStatus } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { StatusBadge } from '@/components/order/StatusBadge';
import { formatDateTime, formatOrderNo, formatPrice } from '@/lib/format';
import { ORDER_STATUS_TEXT } from '@/lib/orderStatus';
import {
  ArrowLeft,
  CheckCircle,
  Download,
  Package,
  Phone,
  Search,
  Store,
  Truck,
  User,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : '操作失败，请重试';

interface SellerOrdersProps {
  orders: Order[];
  onUpdateStatus: (id: string, status: OrderStatus) => Promise<void>;
  onBatchStatus: (ids: string[], status: OrderStatus) => Promise<{ updated: number } | void>;
  onBack: () => void;
  onViewProducts: () => void;
}

const STATUS_FILTERS: { value: 'all' | OrderStatus; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'pending', label: '待确认' },
  { value: 'confirmed', label: '已确认' },
  { value: 'completed', label: '已完成' },
  { value: 'cancelled', label: '已取消' },
];

export function SellerOrders({
  orders,
  onUpdateStatus,
  onBatchStatus,
  onBack,
  onViewProducts,
}: SellerOrdersProps) {
  const [filterStatus, setFilterStatus] = useState<'all' | OrderStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isBatching, setIsBatching] = useState(false);

  const filteredOrders = orders
    .filter((order) => filterStatus === 'all' || order.status === filterStatus)
    .filter((order) => {
      const term = searchTerm.trim().toLowerCase();
      if (!term) return true;
      return (
        order.customerName.toLowerCase().includes(term)
        || order.customerPhone.includes(term)
        || order.id.toLowerCase().includes(term)
      );
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const selectedOrders = filteredOrders.filter((order) => selectedIds.has(order.id));
  const allSelected = filteredOrders.length > 0 && selectedOrders.length === filteredOrders.length;
  const someSelected = selectedOrders.length > 0 && !allSelected;

  const toggleSelect = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds(checked ? new Set(filteredOrders.map((order) => order.id)) : new Set());
  };

  const stats = {
    total: orders.length,
    pending: orders.filter((order) => order.status === 'pending').length,
    confirmed: orders.filter((order) => order.status === 'confirmed').length,
    completed: orders.filter((order) => order.status === 'completed').length,
    cancelled: orders.filter((order) => order.status === 'cancelled').length,
  };

  const handleStatusChange = async (order: Order, status: OrderStatus) => {
    setUpdatingId(order.id);
    try {
      await onUpdateStatus(order.id, status);
      toast.success(`订单已更新为「${ORDER_STATUS_TEXT[status]}」`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setUpdatingId(null);
    }
  };

  const eligibleIds = (allowed: OrderStatus[]) =>
    selectedOrders.filter((order) => allowed.includes(order.status)).map((order) => order.id);

  const handleBatch = async (status: OrderStatus, allowed: OrderStatus[], label: string) => {
    const ids = eligibleIds(allowed);
    if (ids.length === 0) {
      toast.error(`选中的订单中没有可${label}的订单`);
      return;
    }
    setIsBatching(true);
    try {
      const result = await onBatchStatus(ids, status);
      const updated = result && 'updated' in result ? result.updated : ids.length;
      toast.success(`已${label} ${updated} 个订单`);
      setSelectedIds(new Set());
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsBatching(false);
    }
  };

  const handleExport = () => {
    if (filteredOrders.length === 0) {
      toast.error('暂无订单可导出');
      return;
    }
    const header = [
      '订单号', '下单时间', '状态', '客户姓名', '手机号', '配送方式',
      '地址', '自提/配送时间', '商品', '金额', '备注',
    ];
    const escapeCell = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const lines = [
      header.join(','),
      ...filteredOrders.map((order) =>
        [
          formatOrderNo(order.id),
          formatDateTime(order.createdAt),
          ORDER_STATUS_TEXT[order.status],
          order.customerName,
          order.customerPhone,
          order.deliveryType === 'pickup' ? '自提' : '配送',
          order.deliveryAddress ?? '',
          order.pickupTime || order.deliveryTime || '',
          order.items
            .map((item) => `${item.productName}x${item.quantity}${item.unit}`)
            .join(' '),
          order.totalAmount.toFixed(2),
          order.remark ?? '',
        ]
          .map(escapeCell)
          .join(','),
      ),
    ];
    const csv = `\ufeff${lines.join('\r\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `订单导出_${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(`已导出 ${filteredOrders.length} 个订单`);
  };

  const batchButtons = [
    { status: 'confirmed' as const, allowed: ['pending' as OrderStatus], label: '确认', icon: CheckCircle },
    { status: 'completed' as const, allowed: ['confirmed' as OrderStatus], label: '完成', icon: CheckCircle },
    { status: 'cancelled' as const, allowed: ['pending', 'confirmed'] as OrderStatus[], label: '取消', icon: XCircle },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-10 bg-white shadow-sm">
        <div className="mx-auto max-w-7xl px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <Button variant="ghost" onClick={onBack} className="text-gray-600">
                <ArrowLeft className="mr-2 h-4 w-4" />
                返回首页
              </Button>
              <h1 className="text-xl font-bold text-gray-800">订单管理</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="mr-1 h-4 w-4" />
                导出 CSV
              </Button>
              <Button variant="outline" size="sm" onClick={onViewProducts}>
                <Package className="mr-1 h-4 w-4" />
                产品管理
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-5">
          {[
            { label: '全部订单', value: stats.total, color: 'text-gray-700' },
            { label: '待确认', value: stats.pending, color: 'text-amber-600' },
            { label: '已确认', value: stats.confirmed, color: 'text-blue-600' },
            { label: '已完成', value: stats.completed, color: 'text-green-600' },
            { label: '已取消', value: stats.cancelled, color: 'text-gray-500' },
          ].map((item) => (
            <Card key={item.label}>
              <CardContent className="pt-6">
                <p className="text-sm text-gray-500">{item.label}</p>
                <p className={`text-2xl font-bold ${item.color}`}>{item.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              placeholder="搜索订单号、客户姓名或手机号..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="pl-10"
              aria-label="搜索订单"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {STATUS_FILTERS.map((item) => (
              <Button
                key={item.value}
                variant={filterStatus === item.value ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterStatus(item.value)}
                className={filterStatus === item.value ? 'bg-green-600' : ''}
              >
                {item.label}
                {item.value !== 'all' && ` (${stats[item.value]})`}
              </Button>
            ))}
          </div>
        </div>

        {filteredOrders.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border bg-white px-4 py-3">
            <label className="flex items-center gap-2 text-sm text-gray-600">
              <Checkbox
                checked={allSelected ? true : someSelected ? 'indeterminate' : false}
                onCheckedChange={(checked) => toggleSelectAll(checked === true)}
              />
              全选（当前 {filteredOrders.length} 个）
            </label>
            <span className="text-sm text-gray-500">已选 {selectedOrders.length} 个</span>
            <div className="flex flex-wrap gap-2">
              {batchButtons.map((button) => (
                <Button
                  key={button.status}
                  size="sm"
                  variant="outline"
                  disabled={isBatching || selectedOrders.length === 0}
                  onClick={() => void handleBatch(button.status, button.allowed, button.label)}
                >
                  <button.icon className="mr-1 h-4 w-4" />
                  批量{button.label}
                </Button>
              ))}
            </div>
          </div>
        )}

        {filteredOrders.length === 0 ? (
          <div className="rounded-lg bg-white py-20 text-center">
            <Package className="mx-auto mb-4 h-16 w-16 text-gray-300" />
            <p className="text-gray-500">暂无订单</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => (
              <Card key={order.id} className="overflow-hidden">
                <CardHeader className="bg-gray-50 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <Checkbox
                        checked={selectedIds.has(order.id)}
                        onCheckedChange={(checked) => toggleSelect(order.id, checked === true)}
                        aria-label={`选择订单 ${formatOrderNo(order.id)}`}
                      />
                      <span className="text-sm font-medium">{formatOrderNo(order.id)}</span>
                      <span className="text-sm text-gray-500">{formatDateTime(order.createdAt)}</span>
                      <StatusBadge status={order.status} />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {order.status === 'pending' && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-red-300 text-red-600 hover:bg-red-50"
                            disabled={updatingId === order.id}
                            onClick={() => void handleStatusChange(order, 'cancelled')}
                          >
                            <XCircle className="mr-1 h-4 w-4" />
                            取消
                          </Button>
                          <Button
                            size="sm"
                            className="bg-blue-600 hover:bg-blue-700"
                            disabled={updatingId === order.id}
                            onClick={() => void handleStatusChange(order, 'confirmed')}
                          >
                            <CheckCircle className="mr-1 h-4 w-4" />
                            确认
                          </Button>
                        </>
                      )}
                      {order.status === 'confirmed' && (
                        <Button
                          size="sm"
                          className="bg-green-600 hover:bg-green-700"
                          disabled={updatingId === order.id}
                          onClick={() => void handleStatusChange(order, 'completed')}
                        >
                          <CheckCircle className="mr-1 h-4 w-4" />
                          完成
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="py-4">
                  <div className="grid gap-6 md:grid-cols-2">
                    <div>
                      <h4 className="mb-3 font-medium">商品清单</h4>
                      <div className="space-y-2">
                        {order.items.map((item, index) => (
                          <div
                            key={`${item.productId}-${index}`}
                            className="flex items-center justify-between text-sm"
                          >
                            <span className="flex items-center gap-2">
                              <span className="text-lg">{item.image || '🥬'}</span>
                              {item.productName} × {item.quantity}
                              {item.unit}
                            </span>
                            <span>{formatPrice(item.price * item.quantity)}</span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t pt-3">
                        <span className="font-medium">订单金额</span>
                        <span className="text-xl font-bold text-green-600">
                          {formatPrice(order.totalAmount)}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h4 className="mb-3 font-medium">客户信息</h4>
                      <div className="space-y-2 text-sm">
                        <p className="flex items-center gap-2">
                          <User className="h-4 w-4 text-gray-400" />
                          {order.customerName}
                        </p>
                        <p className="flex items-center gap-2">
                          <Phone className="h-4 w-4 text-gray-400" />
                          {order.customerPhone}
                        </p>
                        <p className="flex items-center gap-2 text-gray-600">
                          {order.deliveryType === 'pickup' ? (
                            <>
                              <Store className="h-4 w-4" /> 到店自提
                            </>
                          ) : (
                            <>
                              <Truck className="h-4 w-4" /> 送货上门
                            </>
                          )}
                        </p>
                        {order.deliveryType === 'delivery' && order.deliveryAddress && (
                          <p className="text-gray-600">
                            <span className="text-gray-400">地址：</span>
                            {order.deliveryAddress}
                          </p>
                        )}
                        <p className="text-gray-600">
                          <span className="text-gray-400">
                            {order.deliveryType === 'pickup' ? '自提时间：' : '配送时间：'}
                          </span>
                          {order.pickupTime || order.deliveryTime}
                        </p>
                        {order.remark && (
                          <p className="text-gray-600">
                            <span className="text-gray-400">备注：</span>
                            {order.remark}
                          </p>
                        )}
                      </div>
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