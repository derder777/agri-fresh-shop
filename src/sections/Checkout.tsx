import { useState } from 'react';
import type { CartItem } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, MapPin, User, Phone, Clock, Truck, Store } from 'lucide-react';
import { toast } from 'sonner';
import { formatPrice } from '@/lib/format';

interface CheckoutProps {
  cart: CartItem[];
  total: number;
  defaultName?: string;
  defaultPhone?: string;
  onSubmit: (orderData: {
    customerName: string;
    customerPhone: string;
    deliveryType: 'pickup' | 'delivery';
    deliveryAddress?: string;
    deliveryTime?: string;
    pickupTime?: string;
    remark?: string;
  }) => Promise<boolean>;
  onBack: () => void;
}

const PHONE_RE = /^1[3-9]\d{9}$/;

export function Checkout({
  cart,
  total,
  defaultName = '',
  defaultPhone = '',
  onSubmit,
  onBack,
}: CheckoutProps) {
  const [customerName, setCustomerName] = useState(defaultName);
  const [customerPhone, setCustomerPhone] = useState(defaultPhone);
  const [deliveryType, setDeliveryType] = useState<'pickup' | 'delivery'>('pickup');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryTime, setDeliveryTime] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [remark, setRemark] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!customerName.trim()) {
      toast.error('请输入您的姓名');
      return;
    }
    if (!customerPhone.trim()) {
      toast.error('请输入联系电话');
      return;
    }
    if (!PHONE_RE.test(customerPhone)) {
      toast.error('请输入正确的手机号');
      return;
    }
    if (deliveryType === 'delivery') {
      if (!deliveryAddress.trim()) {
        toast.error('请输入送货地址');
        return;
      }
      if (!deliveryTime) {
        toast.error('请选择送货时间');
        return;
      }
    } else if (!pickupTime) {
      toast.error('请选择自提时间');
      return;
    }

    setIsSubmitting(true);
    const success = await onSubmit({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      deliveryType,
      deliveryAddress: deliveryType === 'delivery' ? deliveryAddress.trim() : undefined,
      deliveryTime: deliveryType === 'delivery' ? deliveryTime : undefined,
      pickupTime: deliveryType === 'pickup' ? pickupTime : undefined,
      remark: remark.trim() || undefined,
    });
    if (!success) {
      setIsSubmitting(false);
    }
  };

  const generateTimeOptions = () => {
    const options: { value: string; label: string }[] = [];
    const today = new Date();
    for (let index = 0; index < 7; index += 1) {
      const date = new Date(today);
      date.setDate(today.getDate() + index);
      const dateStr = date.toISOString().split('T')[0];
      options.push(
        { value: `${dateStr} 09:00-12:00`, label: `${dateStr} 上午 (9:00-12:00)` },
        { value: `${dateStr} 14:00-18:00`, label: `${dateStr} 下午 (14:00-18:00)` },
        { value: `${dateStr} 18:00-20:00`, label: `${dateStr} 晚上 (18:00-20:00)` },
      );
    }
    return options;
  };

  const timeOptions = generateTimeOptions();

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white">
      <header className="sticky top-0 z-10 bg-white shadow-sm">
        <div className="mx-auto max-w-2xl px-4 py-4">
          <div className="flex items-center">
            <Button variant="ghost" onClick={onBack} className="-ml-4 text-green-700">
              <ArrowLeft className="mr-2 h-4 w-4" />
              返回购物车
            </Button>
            <h1 className="ml-4 text-xl font-bold text-green-800">填写订单</h1>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-2xl space-y-6 px-4 py-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">订单商品</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {cart.map((item) => (
                <div
                  key={item.product.id}
                  className="flex items-center justify-between border-b py-2 last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{item.product.image}</span>
                    <div>
                      <p className="font-medium">{item.product.name}</p>
                      <p className="text-sm text-gray-500">
                        {formatPrice(item.product.price)}/{item.product.unit} × {item.quantity}
                      </p>
                    </div>
                  </div>
                  <span className="font-medium text-green-600">
                    {formatPrice(item.product.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between border-t pt-4">
              <span className="text-gray-600">合计</span>
              <span className="text-2xl font-bold text-green-600">{formatPrice(total)}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <User className="h-5 w-5" />
              联系方式
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">
                姓名 <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                placeholder="请输入您的姓名"
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">
                手机号 <span className="text-red-500">*</span>
              </Label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input
                  id="phone"
                  placeholder="请输入11位手机号"
                  value={customerPhone}
                  onChange={(event) => setCustomerPhone(event.target.value)}
                  className="pl-10"
                  maxLength={11}
                  inputMode="numeric"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">配送方式</CardTitle>
          </CardHeader>
          <CardContent>
            <RadioGroup
              value={deliveryType}
              onValueChange={(value) => setDeliveryType(value as 'pickup' | 'delivery')}
              className="space-y-4"
            >
              <div
                className="flex cursor-pointer items-start space-x-3 rounded-lg border p-4 hover:bg-gray-50"
                onClick={() => setDeliveryType('pickup')}
              >
                <RadioGroupItem value="pickup" id="pickup" />
                <div className="flex-1">
                  <Label htmlFor="pickup" className="flex cursor-pointer items-center gap-2">
                    <Store className="h-4 w-4 text-green-600" />
                    <span className="font-medium">到店自提</span>
                    <span className="text-sm text-green-600">免费</span>
                  </Label>
                  <p className="ml-6 mt-1 text-sm text-gray-500">下单后到指定地点自取</p>
                </div>
              </div>

              <div
                className="flex cursor-pointer items-start space-x-3 rounded-lg border p-4 hover:bg-gray-50"
                onClick={() => setDeliveryType('delivery')}
              >
                <RadioGroupItem value="delivery" id="delivery" />
                <div className="flex-1">
                  <Label htmlFor="delivery" className="flex cursor-pointer items-center gap-2">
                    <Truck className="h-4 w-4 text-blue-600" />
                    <span className="font-medium">送货上门</span>
                    <span className="text-sm text-blue-600">配送费到付</span>
                  </Label>
                  <p className="ml-6 mt-1 text-sm text-gray-500">
                    配送到您指定的地址，配送费按距离另计
                  </p>
                </div>
              </div>
            </RadioGroup>

            {deliveryType === 'pickup' && (
              <div className="mt-4 space-y-2">
                <Label htmlFor="pickupTime" className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  选择自提时间 <span className="text-red-500">*</span>
                </Label>
                <select
                  id="pickupTime"
                  value={pickupTime}
                  onChange={(event) => setPickupTime(event.target.value)}
                  className="w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="">请选择自提时间</option>
                  {timeOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {deliveryType === 'delivery' && (
              <div className="mt-4 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="address" className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    送货地址 <span className="text-red-500">*</span>
                  </Label>
                  <Textarea
                    id="address"
                    placeholder="请输入详细地址（省市区街道门牌号）"
                    value={deliveryAddress}
                    onChange={(event) => setDeliveryAddress(event.target.value)}
                    rows={3}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="deliveryTime" className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    选择送货时间 <span className="text-red-500">*</span>
                  </Label>
                  <select
                    id="deliveryTime"
                    value={deliveryTime}
                    onChange={(event) => setDeliveryTime(event.target.value)}
                    className="w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    <option value="">请选择送货时间</option>
                    {timeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">订单备注</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="如有特殊要求请在此说明（选填）"
              value={remark}
              onChange={(event) => setRemark(event.target.value)}
              rows={3}
            />
          </CardContent>
        </Card>

        <Button
          onClick={() => void handleSubmit()}
          disabled={isSubmitting}
          className="h-14 w-full bg-green-600 text-lg hover:bg-green-700"
        >
          {isSubmitting ? '提交中...' : `确认下单 ${formatPrice(total)}`}
        </Button>
      </div>
    </div>
  );
}