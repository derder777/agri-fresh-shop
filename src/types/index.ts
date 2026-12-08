export type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  unit: string;
  stock: number;
  image: string;
  category: string;
  createdAt: string;
};

export type CartItem = {
  product: Product;
  quantity: number;
};

export type OrderStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export type OrderItem = {
  productId: string;
  productName: string;
  price: number;
  quantity: number;
  unit: string;
  image: string;
};

export interface Order {
  id: string;
  customerName: string;
  customerPhone: string;
  deliveryType: 'pickup' | 'delivery';
  deliveryAddress?: string;
  deliveryTime?: string;
  pickupTime?: string;
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  remark?: string;
  createdAt: string;
  updatedAt?: string;
  customerId?: string;
}

export type User = {
  id: string;
  name: string;
  phone: string;
  type: 'customer' | 'seller';
};

export type ProductInput = Omit<Product, 'id' | 'createdAt'>;

export type CreateOrderPayload = {
  customerName: string;
  customerPhone: string;
  deliveryType: 'pickup' | 'delivery';
  deliveryAddress?: string;
  deliveryTime?: string;
  pickupTime?: string;
  remark?: string;
  items: { productId: string; quantity: number }[];
};

export interface AppState {
  currentUser: User | null;
  cart: CartItem[];
  products: Product[];
  orders: Order[];
}