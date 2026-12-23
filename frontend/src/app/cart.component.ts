import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CartService } from './cart.service';
import { StoreApiService } from './store-api.service';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CurrencyPipe, RouterLink],
  template: `
    <h1>Shopping cart</h1>

    @if (error()) {
      <p class="error">{{ error() }}</p>
    }

    @if (cart.items().length === 0) {
      <p>Your cart is empty. <a routerLink="/">Browse products</a></p>
    } @else {
      <table>
        <thead>
          <tr><th>Product</th><th>Price</th><th>Quantity</th><th>Subtotal</th><th></th></tr>
        </thead>
        <tbody>
          @for (item of cart.items(); track item.product.id) {
            <tr>
              <td>{{ item.product.name }}</td>
              <td>{{ item.product.price | currency }}</td>
              <td>
                <input type="number" min="1" max="99" [value]="item.quantity"
                       (change)="cart.setQuantity(item.product.id, +$any($event.target).value)" />
              </td>
              <td>{{ item.product.price * item.quantity | currency }}</td>
              <td><button class="secondary" (click)="cart.remove(item.product.id)">Remove</button></td>
            </tr>
          }
        </tbody>
      </table>

      <p class="total">Total: {{ cart.total() | currency }}</p>
      <button (click)="checkout()" [disabled]="busy()">{{ busy() ? 'Sending...' : 'Checkout' }}</button>
    }
  `,
})
export class CartComponent {
  protected readonly cart = inject(CartService);
  private readonly api = inject(StoreApiService);
  private readonly router = inject(Router);

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected checkout(): void {
    this.busy.set(true);
    this.error.set('');
    this.api.placeOrder(this.cart.items()).subscribe({
      next: (order) => {
        this.cart.lastOrder.set(order);
        this.cart.clear();
        this.router.navigate(['/confirmation']);
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        // A 400 contains a ProblemDetails body with the validation message.
        this.error.set(err.error?.detail ?? 'Could not send the order. The API is unavailable.');
      },
    });
  }
}
