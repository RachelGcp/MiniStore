import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, delay, of } from 'rxjs';
import { environment } from '../environments/environment';
import { DEMO_PRODUCTS } from './demo-data';
import { CartItem, Order, Product, VersionInfo } from './models';

/**
 * The ONLY place that talks to the backend. Components never use HttpClient directly.
 *
 * Two explicit modes, chosen at build time by environment.demoMode:
 *  - normal: real HTTP calls. If they fail, the error is passed on and the UI shows it.
 *  - demo:   local sample data and a simulated order (GitHub Pages build).
 * There is deliberately NO automatic fallback from the real API to mock data.
 */
@Injectable({ providedIn: 'root' })
export class StoreApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  readonly demoMode = environment.demoMode;

  getProducts(): Observable<Product[]> {
    if (this.demoMode) return of(DEMO_PRODUCTS);
    return this.http.get<Product[]>(`${this.baseUrl}/products`);
  }

  getVersion(): Observable<VersionInfo> {
    if (this.demoMode) return of({ version: 'demo', environment: 'DEMO' });
    return this.http.get<VersionInfo>(`${this.baseUrl}/version`);
  }

  /** Sends only product ids and quantities. The server calculates the prices. */
  placeOrder(items: CartItem[]): Observable<Order> {
    if (this.demoMode) return this.simulateOrder(items).pipe(delay(500));

    const body = { items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity })) };
    return this.http.post<Order>(`${this.baseUrl}/orders`, body);
  }

  private simulateOrder(items: CartItem[]): Observable<Order> {
    const lines = items.map((i) => ({
      productId: i.product.id,
      name: i.product.name,
      unitPrice: i.product.price,
      quantity: i.quantity,
      lineTotal: i.product.price * i.quantity,
    }));
    return of({
      orderId: 'demo-' + Date.now(),
      createdAtUtc: new Date().toISOString(),
      lines,
      total: lines.reduce((sum, l) => sum + l.lineTotal, 0),
    });
  }
}
