import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { CartService } from './cart.service';
import { Product } from './models';
import { StoreApiService } from './store-api.service';

@Component({
  selector: 'app-catalog',
  standalone: true,
  imports: [CurrencyPipe],
  template: `
    <h1>Products</h1>

    @if (error()) {
      <p class="error">{{ error() }}</p>
    }

    <div class="grid">
      @for (p of products(); track p.id) {
        <article class="card">
          <img [src]="p.imageUrl" [alt]="p.name" width="200" height="200" />
          <h2>{{ p.name }}</h2>
          <p>{{ p.description }}</p>
          <p class="price">{{ p.price | currency }}</p>
          <button (click)="cart.add(p)">Add to cart</button>
        </article>
      }
    </div>
  `,
})
export class CatalogComponent implements OnInit {
  private readonly api = inject(StoreApiService);
  protected readonly cart = inject(CartService);

  protected readonly products = signal<Product[]>([]);
  protected readonly error = signal('');

  ngOnInit(): void {
    this.api.getProducts().subscribe({
      next: (products) => this.products.set(products),
      // No mock fallback here: show the real problem to the user.
      error: () => this.error.set('Could not load products. The API is unavailable.'),
    });
  }
}
