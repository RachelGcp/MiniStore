import { Routes } from '@angular/router';
import { CartComponent } from './cart.component';
import { CatalogComponent } from './catalog.component';
import { ConfirmationComponent } from './confirmation.component';

export const routes: Routes = [
  { path: '', component: CatalogComponent },
  { path: 'cart', component: CartComponent },
  { path: 'confirmation', component: ConfirmationComponent },
  { path: '**', redirectTo: '' },
];
