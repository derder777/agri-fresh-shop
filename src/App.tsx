import { useEffect, useState } from 'react';
import { Toaster, toast } from 'sonner';
import type { CartItem, Order, OrderStatus, Product, User } from '@/types';
import { createOrder } from '@/services/api';
import {
  getCurrentUser,
  setCurrentUser,
  useCart,
  useOrders,
  useProducts,
  useSellerAuth,
} from '@/hooks/useStorage';
import { useHashRoute } from '@/hooks/useHashRoute';
import { BottomNav } from '@/components/layout/BottomNav';
import { PageSkeleton } from '@/components/layout/PageSkeleton';
import { ProductList } from '@/sections/ProductList';
import { Cart } from '@/sections/Cart';
import { Checkout } from '@/sections/Checkout';
import { MyOrders } from '@/sections/MyOrders';
import { SellerProducts } from '@/sections/SellerProducts';
import { SellerOrders } from '@/sections/SellerOrders';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AlertCircle, RefreshCw, User as UserIcon, Store } from 'lucide-react';

const PHONE_RE = /^1[3-9]\d{9}$/;

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : '操作失败，请重试';

type CheckoutPayload = {
  customerName: string;
  customerPhone: string;
  deliveryType: 'pickup' | 'delivery';
  deliveryAddress?: string;
  deliveryTime?: string;
  pickupTime?: string;
  remark?: string;
};

function App() {
  const { route, navigate } = useHashRoute();
  const { isSeller, login: sellerLogin, logout: sellerLogout, changePassword } = useSellerAuth();

  const [currentUser, setCurrentUserState] = useState<User | null>(() => getCurrentUser());

  const {
    products,
    addProduct,
    updateProduct,
    deleteProduct,
    loaded: productsLoaded,
    error: productsError,
    refresh: refreshProducts,
  } = useProducts();
  const {
    orders,
    loaded: ordersLoaded,
    refresh: refreshOrders,
    setStatus,
    batchSetStatus,
    cancel,
  } = useOrders({ phone: currentUser?.phone ?? null, seller: isSeller });
  const {
    cart,
    addToCart,
    addItems,
    removeFromCart,
    updateQuantity,
    clearCart,
    syncCartProducts,
    getCartTotal,
    getCartCount,
  } = useCart();


  const [isLoginDialogOpen, setIsLoginDialogOpen] = useState(false);
  const [isSellerDialogOpen, setIsSellerDialogOpen] = useState(false);
  const [sellerPassword, setSellerPassword] = useState('');
  const [isSellerSubmitting, setIsSellerSubmitting] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  const rememberUser = (user: User) => {
    setCurrentUser(user);
    setCurrentUserState(user);
  };

  // 商品变化时同步购物车里的价格与库存上限，避免旧快照
  useEffect(() => {
    syncCartProducts(products);
  }, [products, syncCartProducts]);

  // 路由守卫
  useEffect(() => {
    if (route.name === 'notFound') {
      navigate('home');
      return;
    }
    if (route.name === 'checkout' && cart.length === 0) {
      navigate('cart');
      return;
    }
    if (route.name === 'orders' && !currentUser) {
      setIsLoginDialogOpen(true);
      navigate('home');
      return;
    }
    if ((route.name === 'sellerProducts' || route.name === 'sellerOrders') && !isSeller) {
      setIsSellerDialogOpen(true);
      navigate('home');
    }
  }, [route.name, cart.length, currentUser, isSeller, navigate]);

  const handleAddToCart = (product: Product, quantity: number) => {
    if (quantity > product.stock) {
      toast.error('库存不足');
      return;
    }
    addToCart({ product, quantity });
    toast.success(`已添加 ${quantity}${product.unit} ${product.name} 到购物车`, {
      action: { label: '去购物车', onClick: () => navigate('cart') },
    });
  };

  const handleSubmitOrder = async (orderData: CheckoutPayload) => {
    for (const item of cart) {
      const product = products.find((entry) => entry.id === item.product.id);
      if (!product) {
        toast.error(`${item.product.name} 已下架，请返回购物车调整`);
        await refreshProducts();
        return false;
      }
      if (product.stock < item.quantity) {
        toast.error(`${product.name} 库存不足（剩余 ${product.stock}${product.unit}）`);
        await refreshProducts();
        return false;
      }
    }

    try {
      const order = await createOrder({
        ...orderData,
        items: cart.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
        })),
      });

      rememberUser({
        id: order.customerPhone,
        name: order.customerName,
        phone: order.customerPhone,
        type: 'customer',
      });
      clearCart();
      await Promise.all([refreshProducts(), refreshOrders(order.customerPhone)]);
      toast.success('订单提交成功，可在"我的订单"查看');
      navigate('orders');
      return true;
    } catch (error) {
      toast.error(errorMessage(error));
      return false;
    }
  };

  const handleReorder = (order: Order) => {
    const items: CartItem[] = [];
    const notes: string[] = [];
    for (const item of order.items) {
      const product = products.find((entry) => entry.id === item.productId);
      if (!product || product.stock <= 0) {
        notes.push(`${item.productName}已售罄`);
        continue;
      }
      const quantity = Math.min(item.quantity, product.stock);
      if (quantity < item.quantity) {
        notes.push(`${item.productName}库存不足，已加 ${quantity}${product.unit}`);
      }
      items.push({ product, quantity });
    }

    if (items.length === 0) {
      toast.error('订单中的商品均已下架或售罄');
      return;
    }
    addItems(items);
    toast.success(
      notes.length > 0 ? `已加入购物车；${notes.join('；')}` : '已把订单商品加入购物车',
    );
    navigate('cart');
  };

  const handleCancelOrder = async (order: Order) => {
    try {
      await cancel(order.id);
      await refreshProducts();
      toast.success('订单已取消，库存已回补');
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleUpdateStatus = async (id: string, status: OrderStatus) => {
    await setStatus(id, status);
    await refreshProducts();
  };

  const handleBatchStatus = async (ids: string[], status: OrderStatus) => {
    const result = await batchSetStatus(ids, status);
    await refreshProducts();
    return result;
  };

  const handleSellerLogin = async () => {
    if (!sellerPassword) {
      toast.error('请输入密码');
      return;
    }
    setIsSellerSubmitting(true);
    try {
      await sellerLogin(sellerPassword);
      setIsSellerDialogOpen(false);
      setSellerPassword('');
      toast.success('卖家登录成功');
      navigate('sellerProducts');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSellerSubmitting(false);
    }
  };

  const handleSellerLogout = () => {
    sellerLogout();
    navigate('home');
    toast.success('已退出卖家账号');
  };

  const handleCustomerLogin = () => {
    if (!customerName.trim() || !customerPhone.trim()) {
      toast.error('请填写完整信息');
      return;
    }
    if (!PHONE_RE.test(customerPhone)) {
      toast.error('请输入正确的手机号');
      return;
    }
    const user: User = {
      id: customerPhone,
      name: customerName.trim(),
      phone: customerPhone,
      type: 'customer',
    };
    rememberUser(user);
    setIsLoginDialogOpen(false);
    toast.success(`欢迎，${user.name}`);
    navigate('orders');
  };

  const openCustomerLogin = () => {
    setCustomerName(currentUser?.name ?? '');
    setCustomerPhone(currentUser?.phone ?? '');
    setIsLoginDialogOpen(true);
  };

  const handleSwitchCustomer = () => {
    setCurrentUser(null);
    setCurrentUserState(null);
    setCustomerName('');
    setCustomerPhone('');
    navigate('home');
    setIsLoginDialogOpen(true);
    toast.success('已退出当前账号');
  };

  const openSellerLogin = () => {
    setSellerPassword('');
    setIsSellerDialogOpen(true);
  };

  const myOrders = currentUser
    ? orders.filter((order) => order.customerPhone === currentUser.phone)
    : [];

  if (!productsLoaded && !productsError) {
    return <PageSkeleton />;
  }

  if (productsError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gradient-to-b from-green-50 to-white px-6 text-center">
        <AlertCircle className="h-14 w-14 text-red-400" />
        <div>
          <h1 className="text-xl font-bold text-gray-800">数据加载失败</h1>
          <p className="mt-2 text-sm text-gray-500">{productsError}</p>
        </div>
        <Button onClick={() => void refreshProducts()} className="bg-green-600 hover:bg-green-700">
          <RefreshCw className="mr-2 h-4 w-4" />
          重试
        </Button>
      </div>
    );
  }

  return (
    <>
      <Toaster position="top-right" richColors closeButton />

      <div className="pb-16 md:pb-0">
        {route.name === 'home' && (
          <ProductList
            products={products}
            onAddToCart={handleAddToCart}
            cartCount={getCartCount()}
            onViewCart={() => navigate('cart')}
            onViewOrders={() => (currentUser ? navigate('orders') : openCustomerLogin())}
            onSellerLogin={openSellerLogin}
            isSeller={isSeller}
            onSellerCenter={() => navigate('sellerProducts')}
            onLogout={handleSellerLogout}
            currentUserName={currentUser?.name ?? null}
          />
        )}

        {route.name === 'cart' && (
          <Cart
            cart={cart}
            onUpdateQuantity={updateQuantity}
            onRemoveItem={removeFromCart}
            onCheckout={() => navigate('checkout')}
            onBack={() => navigate('home')}
            total={getCartTotal()}
          />
        )}

        {route.name === 'checkout' && (
          <Checkout
            cart={cart}
            total={getCartTotal()}
            onSubmit={handleSubmitOrder}
            onBack={() => navigate('cart')}
            defaultName={currentUser?.name ?? ''}
            defaultPhone={currentUser?.phone ?? ''}
          />
        )}

        {route.name === 'orders' && (
          <MyOrders
            orders={myOrders}
            loading={!ordersLoaded}
            onBack={() => navigate('home')}
            onReorder={handleReorder}
            onCancel={handleCancelOrder}
            onSwitchUser={handleSwitchCustomer}
          />
        )}

        {route.name === 'sellerProducts' && isSeller && (
          <SellerProducts
            products={products}
            onAdd={addProduct}
            onUpdate={updateProduct}
            onDelete={deleteProduct}
            onBack={() => navigate('home')}
            onViewOrders={() => navigate('sellerOrders')}
            onChangePassword={changePassword}
          />
        )}

        {route.name === 'sellerOrders' && isSeller && (
          <SellerOrders
            orders={orders}
            onUpdateStatus={handleUpdateStatus}
            onBatchStatus={handleBatchStatus}
            onBack={() => navigate('home')}
            onViewProducts={() => navigate('sellerProducts')}
          />
        )}
      </div>

      <BottomNav
        current={route.name}
        cartCount={getCartCount()}
        isSeller={isSeller}
        onHome={() => navigate('home')}
        onCart={() => navigate('cart')}
        onOrders={() => (currentUser ? navigate('orders') : openCustomerLogin())}
        onSeller={() => (isSeller ? navigate('sellerProducts') : openSellerLogin())}
      />

      {/* 客户登录 */}
      <Dialog open={isLoginDialogOpen} onOpenChange={setIsLoginDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserIcon className="h-5 w-5" />
              查看我的订单
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-gray-500">请输入您下单时填写的信息来查看订单</p>
            <div className="space-y-2">
              <Label>姓名</Label>
              <Input
                placeholder="请输入您的姓名"
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>手机号</Label>
              <Input
                placeholder="请输入11位手机号"
                value={customerPhone}
                onChange={(event) => setCustomerPhone(event.target.value)}
                maxLength={11}
                inputMode="numeric"
                onKeyDown={(event) => event.key === 'Enter' && handleCustomerLogin()}
              />
            </div>
            <Button onClick={handleCustomerLogin} className="w-full bg-green-600 hover:bg-green-700">
              查看订单
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 卖家登录 */}
      <Dialog open={isSellerDialogOpen} onOpenChange={setIsSellerDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Store className="h-5 w-5" />
              卖家登录
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-gray-500">请输入卖家密码进入管理中心</p>
            <div className="space-y-2">
              <Label>密码</Label>
              <Input
                type="password"
                placeholder="请输入密码"
                value={sellerPassword}
                onChange={(event) => setSellerPassword(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && void handleSellerLogin()}
              />
            </div>
            <Button
              onClick={() => void handleSellerLogin()}
              disabled={isSellerSubmitting}
              className="w-full bg-green-600 hover:bg-green-700"
            >
              {isSellerSubmitting ? '登录中...' : '登录'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default App;