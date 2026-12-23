import { Product } from './models';

// Sample data used ONLY in demo mode (GitHub Pages build). Mirrors the backend catalog.
// Image paths are relative so they work under the /<repo-name>/ sub-path.
export const DEMO_PRODUCTS: Product[] = [
  { id: 1, name: 'Coffee Mug', description: 'A sturdy ceramic mug for your morning coffee.', price: 9.99, imageUrl: 'images/mug.svg' },
  { id: 2, name: 'Notebook', description: 'Hardcover notebook with 200 dotted pages.', price: 12.5, imageUrl: 'images/notebook.svg' },
  { id: 3, name: 'Backpack', description: 'Water-resistant backpack with a laptop pocket.', price: 49.9, imageUrl: 'images/backpack.svg' },
  { id: 4, name: 'Headphones', description: 'Comfortable over-ear wired headphones.', price: 34, imageUrl: 'images/headphones.svg' },
  { id: 5, name: 'Desk Lamp', description: 'Adjustable LED lamp with warm light.', price: 24.75, imageUrl: 'images/lamp.svg' },
  { id: 6, name: 'Water Bottle', description: 'Insulated steel bottle, keeps drinks cold for 24h.', price: 15, imageUrl: 'images/bottle.svg' },
];
