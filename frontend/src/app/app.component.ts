import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { CartService } from './cart.service';
import { StoreApiService } from './store-api.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink],
  template: `
    @if (api.demoMode) {
      <div class="demo-banner">
        DEMO MODE - sample products and simulated orders. No backend is connected.
      </div>
    }

    <header>
      <a routerLink="/" class="logo">MiniStore</a>
      <a routerLink="/cart">Cart ({{ cart.count() }})</a>
    </header>

    <main><router-outlet /></main>

    <footer>MiniStore &middot; {{ versionText() }}</footer>
  `,
})
export class AppComponent implements OnInit {
  protected readonly api = inject(StoreApiService);
  protected readonly cart = inject(CartService);
  protected readonly versionText = signal('version: ...');

  ngOnInit(): void {
    this.api.getVersion().subscribe({
      next: (v) => this.versionText.set(`version: ${v.version} (${v.environment})`),
      error: () => this.versionText.set('version: unavailable'),
    });
  }
}
