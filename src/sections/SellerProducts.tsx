import { useMemo, useState } from 'react';
import type { Product, ProductInput } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { formatPrice } from '@/lib/format';
import {
  ArrowLeft,
  Edit2,
  Key,
  Lock,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { toast } from 'sonner';

const EMOJI_OPTIONS = ['🍅', '🥒', '🥚', '🌽', '🥬', '🍠', '🥕', '🧅', '🧄', '🥔', '🍆', '🌶️', '🫑', '🥦', '🍄', '🌿'];

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : '操作失败，请重试';

interface SellerProductsProps {
  products: Product[];
  onAdd: (product: ProductInput) => Promise<Product>;
  onUpdate: (id: string, updates: Partial<ProductInput>) => Promise<Product>;
  onDelete: (id: string) => Promise<void>;
  onBack: () => void;
  onViewOrders: () => void;
  onChangePassword: (oldPassword: string, newPassword: string) => Promise<void>;
}

export function SellerProducts({
  products,
  onAdd,
  onUpdate,
  onDelete,
  onBack,
  onViewOrders,
  onChangePassword,
}: SellerProductsProps) {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isPasswordSaving, setIsPasswordSaving] = useState(false);
  const [updatingStockId, setUpdatingStockId] = useState<string | null>(null);
  const [passwordForm, setPasswordForm] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    unit: '斤',
    stock: '',
    image: '🍅',
    category: '蔬菜',
  });

  const stats = useMemo(
    () => ({
      total: products.length,
      soldOut: products.filter((product) => product.stock <= 0).length,
      low: products.filter((product) => product.stock > 0 && product.stock <= 10).length,
      value: products.reduce((sum, product) => sum + product.price * product.stock, 0),
    }),
    [products],
  );

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      price: '',
      unit: '斤',
      stock: '',
      image: '🍅',
      category: '蔬菜',
    });
  };

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      toast.error('请输入产品名称');
      return;
    }
    if (!formData.price || Number.parseFloat(formData.price) <= 0) {
      toast.error('请输入正确的价格');
      return;
    }
    if (!formData.stock || Number.parseInt(formData.stock, 10) < 0) {
      toast.error('请输入正确的库存');
      return;
    }

    const payload = {
      name: formData.name.trim(),
      description: formData.description.trim(),
      price: Number.parseFloat(formData.price),
      unit: formData.unit.trim() || '份',
      stock: Number.parseInt(formData.stock, 10),
      image: formData.image,
      category: formData.category.trim() || '其他',
    };

    setIsSaving(true);
    try {
      if (editingProduct) {
        await onUpdate(editingProduct.id, payload);
        toast.success('产品更新成功');
        setEditingProduct(null);
      } else {
        await onAdd(payload);
        toast.success('产品添加成功');
      }
      setIsAddDialogOpen(false);
      resetForm();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      description: product.description,
      price: product.price.toString(),
      unit: product.unit,
      stock: product.stock.toString(),
      image: product.image,
      category: product.category,
    });
    setIsAddDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingProduct) return;
    setIsDeleting(true);
    try {
      await onDelete(deletingProduct.id);
      toast.success('产品已删除');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsDeleting(false);
      setDeletingProduct(null);
    }
  };

  const handleQuickStock = async (product: Product, delta: number) => {
    const next = product.stock + delta;
    if (next < 0) return;
    setUpdatingStockId(product.id);
    try {
      await onUpdate(product.id, { stock: next });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setUpdatingStockId(null);
    }
  };

  const filteredProducts = products.filter(
    (product) =>
      product.name.toLowerCase().includes(searchTerm.toLowerCase())
      || product.category.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const handlePasswordSubmit = async () => {
    if (!passwordForm.oldPassword) {
      toast.error('请输入原密码');
      return;
    }
    if (!passwordForm.newPassword) {
      toast.error('请输入新密码');
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      toast.error('新密码至少需要6位');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('两次输入的新密码不一致');
      return;
    }

    setIsPasswordSaving(true);
    try {
      await onChangePassword(passwordForm.oldPassword, passwordForm.newPassword);
      toast.success('密码修改成功');
      setIsPasswordDialogOpen(false);
      setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsPasswordSaving(false);
    }
  };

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
              <h1 className="text-xl font-bold text-gray-800">卖家管理中心</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsPasswordDialogOpen(true)}>
                <Key className="mr-1 h-4 w-4" />
                修改密码
              </Button>
              <Button variant="outline" size="sm" onClick={onViewOrders}>
                <Package className="mr-1 h-4 w-4" />
                订单管理
              </Button>
              <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogTrigger asChild>
                  <Button
                    size="sm"
                    className="bg-green-600 hover:bg-green-700"
                    onClick={() => {
                      setEditingProduct(null);
                      resetForm();
                    }}
                  >
                    <Plus className="mr-1 h-4 w-4" />
                    添加产品
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>{editingProduct ? '编辑产品' : '添加新产品'}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>产品名称 *</Label>
                      <Input
                        placeholder="如：新鲜西红柿"
                        value={formData.name}
                        onChange={(event) => setFormData({ ...formData, name: event.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>产品描述</Label>
                      <Input
                        placeholder="简短描述产品特点"
                        value={formData.description}
                        onChange={(event) => setFormData({ ...formData, description: event.target.value })}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>价格 (元) *</Label>
                        <Input
                          type="number"
                          step="0.1"
                          min="0"
                          placeholder="0.0"
                          value={formData.price}
                          onChange={(event) => setFormData({ ...formData, price: event.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>单位</Label>
                        <Input
                          placeholder="斤、个、盒..."
                          value={formData.unit}
                          onChange={(event) => setFormData({ ...formData, unit: event.target.value })}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>库存数量 *</Label>
                        <Input
                          type="number"
                          min="0"
                          placeholder="0"
                          value={formData.stock}
                          onChange={(event) => setFormData({ ...formData, stock: event.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>分类</Label>
                        <Input
                          placeholder="蔬菜、水果..."
                          value={formData.category}
                          onChange={(event) => setFormData({ ...formData, category: event.target.value })}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>选择图标</Label>
                      <div className="flex flex-wrap gap-2">
                        {EMOJI_OPTIONS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            aria-label={`选择图标 ${emoji}`}
                            onClick={() => setFormData({ ...formData, image: emoji })}
                            className={`flex h-10 w-10 items-center justify-center rounded border text-xl transition-all ${
                              formData.image === emoji
                                ? 'border-green-500 bg-green-50 ring-2 ring-green-200'
                                : 'border-gray-200 hover:border-green-300'
                            }`}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </div>
                    <Button
                      onClick={() => void handleSubmit()}
                      disabled={isSaving}
                      className="w-full bg-green-600 hover:bg-green-700"
                    >
                      {isSaving ? '保存中...' : editingProduct ? '保存修改' : '添加产品'}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-gray-500">在售商品</p>
              <p className="text-2xl font-bold">{stats.total}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-amber-600">低库存（≤10）</p>
              <p className="text-2xl font-bold text-amber-600">{stats.low}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-red-600">已售罄</p>
              <p className="text-2xl font-bold text-red-600">{stats.soldOut}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-green-600">库存总市值</p>
              <p className="text-2xl font-bold text-green-600">{formatPrice(stats.value)}</p>
            </CardContent>
          </Card>
        </div>

        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="搜索产品名称或分类..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            className="max-w-md pl-10"
            aria-label="搜索产品"
          />
        </div>

        {filteredProducts.length === 0 ? (
          <div className="rounded-lg bg-white py-20 text-center">
            <Package className="mx-auto mb-4 h-16 w-16 text-gray-300" />
            <p className="text-gray-500">{products.length === 0 ? '暂无产品' : '没有匹配的产品'}</p>
            {products.length === 0 && (
              <Button
                onClick={() => setIsAddDialogOpen(true)}
                className="mt-4 bg-green-600 hover:bg-green-700"
              >
                添加第一个产品
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((product) => {
              const soldOut = product.stock <= 0;
              return (
                <Card key={product.id} className="flex flex-col">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-gradient-to-br from-green-50 to-emerald-50 text-5xl">
                        {product.image}
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-blue-600"
                          onClick={() => handleEdit(product)}
                          aria-label={`编辑 ${product.name}`}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-600"
                          onClick={() => setDeletingProduct(product)}
                          aria-label={`删除 ${product.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <CardTitle className="mt-2 text-lg">{product.name}</CardTitle>
                    <p className="line-clamp-2 text-sm text-gray-500">
                      {product.description || '暂无描述'}
                    </p>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col justify-end">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xl font-bold text-green-600">
                        {formatPrice(product.price)}
                        <span className="text-sm font-normal text-gray-500">/{product.unit}</span>
                      </span>
                      <Badge
                        variant="outline"
                        className={
                          soldOut
                            ? 'border-gray-300 bg-gray-100 text-gray-500'
                            : product.stock <= 10
                              ? 'border-amber-300 bg-amber-50 text-amber-700'
                              : 'border-green-300 bg-green-50 text-green-700'
                        }
                      >
                        {soldOut ? '已售罄' : `库存 ${product.stock}`}
                      </Badge>
                    </div>
                    <Separator className="mb-3" />
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-500">快捷改库存</span>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-7 w-7"
                          disabled={soldOut || updatingStockId === product.id}
                          onClick={() => void handleQuickStock(product, -1)}
                          aria-label="减少库存"
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="w-10 text-center text-sm font-medium">
                          {updatingStockId === product.id ? '...' : product.stock}
                        </span>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-7 w-7"
                          disabled={updatingStockId === product.id}
                          onClick={() => void handleQuickStock(product, 1)}
                          aria-label="增加库存"
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                    <p className="mt-3 text-xs text-gray-400">分类：{product.category}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <AlertDialog
        open={Boolean(deletingProduct)}
        onOpenChange={(open) => !open && setDeletingProduct(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <TriangleAlert className="h-5 w-5 text-red-500" />
              删除产品
            </AlertDialogTitle>
            <AlertDialogDescription>
              确定删除「{deletingProduct?.name}」吗？删除后顾客将无法再购买，此操作不可撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              disabled={isDeleting}
              onClick={() => void handleDeleteConfirm()}
            >
              {isDeleting ? '删除中...' : '确认删除'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={isPasswordDialogOpen} onOpenChange={setIsPasswordDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" />
              修改登录密码
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>原密码</Label>
              <Input
                type="password"
                placeholder="请输入当前密码"
                value={passwordForm.oldPassword}
                onChange={(event) => setPasswordForm({ ...passwordForm, oldPassword: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>新密码</Label>
              <Input
                type="password"
                placeholder="请输入新密码（至少6位）"
                value={passwordForm.newPassword}
                onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>确认新密码</Label>
              <Input
                type="password"
                placeholder="请再次输入新密码"
                value={passwordForm.confirmPassword}
                onChange={(event) => setPasswordForm({ ...passwordForm, confirmPassword: event.target.value })}
                onKeyDown={(event) => event.key === 'Enter' && void handlePasswordSubmit()}
              />
            </div>
            <Button
              onClick={() => void handlePasswordSubmit()}
              disabled={isPasswordSaving}
              className="w-full bg-green-600 hover:bg-green-700"
            >
              {isPasswordSaving ? '提交中...' : '确认修改'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}