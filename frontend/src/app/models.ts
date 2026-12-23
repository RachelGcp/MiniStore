// TypeScript shapes of the JSON returned by the backend (see backend/MiniStore.Api/Models).

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderLine {
  productId: number;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  orderId: string;
  createdAtUtc: string;
  lines: OrderLine[];
  total: number;
}

export interface VersionInfo {
  version: string;
  environment: string;
}
