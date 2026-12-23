import { CurrencyPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService } from './cart.service';

@Component({
  selector: 'app-confirmation',
  standalone: true,
  imports: [CurrencyPipe, RouterLink],
  template: `
    @if (cart.lastOrder(); as order) {
      <h1>Thank you for your order!</h1>
      <p>Order number: <strong>{{ order.orderId }}</strong></p>
      <ul>
        @for (line of order.lines; track line.productId) {
          <li>{{ line.quantity }} x {{ line.name }} - {{ line.lineTotal | currency }}</li>
        }
      </ul>
      <p class="total">Total: {{ order.total | currency }}</p>
      <p><a routerLink="/">Continue shopping</a></p>
    } @else {
      <p>No recent order. <a routerLink="/">Back to the shop</a></p>
    }
  `,
})
export class ConfirmationComponent {
  protected readonly cart = inject(CartService);
}
