import type { ReactNode } from 'react';
import type { OrderStatus } from '@/types';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, Clock, Package, XCircle } from 'lucide-react';

const META: Record<OrderStatus, { label: string; className: string; icon: ReactNode }> = {
  pending: {
    label: '待确认',
    className: 'border-amber-300 bg-amber-50 text-amber-700',
    icon: <Clock className="h-3 w-3" />,
  },
  confirmed: {
    label: '已确认',
    className: 'border-blue-300 bg-blue-50 text-blue-700',
    icon: <Package className="h-3 w-3" />,
  },
  completed: {
    label: '已完成',
    className: 'border-green-300 bg-green-50 text-green-700',
    icon: <CheckCircle className="h-3 w-3" />,
  },
  cancelled: {
    label: '已取消',
    className: 'border-gray-300 bg-gray-50 text-gray-500',
    icon: <XCircle className="h-3 w-3" />,
  },
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const meta = META[status];
  return (
    <Badge variant="outline" className={meta.className}>
      {meta.icon}
      <span className="ml-1">{meta.label}</span>
    </Badge>
  );
}