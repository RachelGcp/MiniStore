import { Injectable, computed, signal } from '@angular/core';
import { CartItem, Order, Product } from './models';

/** Keeps the shopping cart (and the last confirmed order) in memory, using Angular signals. */
@Injectable({ providedIn: 'root' })
export class CartService {
  readonly items = signal<CartItem[]>([]);
  readonly lastOrder = signal<Order | null>(null);

  readonly count = computed(() => this.items().reduce((n, i) => n + i.quantity, 0));
  readonly total = computed(() => this.items().reduce((sum, i) => sum + i.product.price * i.quantity, 0));

  add(product: Product): void {
    const existing = this.items().find((i) => i.product.id === product.id);
    if (existing) {
      this.setQuantity(product.id, existing.quantity + 1);
    } else {
      this.items.update((list) => [...list, { product, quantity: 1 }]);
    }
  }

  setQuantity(productId: number, quantity: number): void {
    const q = Math.max(1, Math.min(99, Math.floor(quantity) || 1));
    this.items.update((list) => list.map((i) => (i.product.id === productId ? { ...i, quantity: q } : i)));
  }

  remove(productId: number): void {
    this.items.update((list) => list.filter((i) => i.product.id !== productId));
  }

  clear(): void {
    this.items.set([]);
  }
}
