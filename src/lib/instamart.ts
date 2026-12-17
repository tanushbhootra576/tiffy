export interface Product {
  id: string;
  name: string;
  price: number;
  mrp: number;
  unit: string;
  category: 'Munchies' | 'Drinks' | 'Essentials' | 'Sweet tooth';
  tags: string[];
  inStock: boolean;
}

/** Simulated Instamart catalogue. A live adapter would return the same shape from structuredContent. */
export const INSTAMART_PRODUCTS: Product[] = [
  { id: 'i101', name: 'Classic Salted Chips', price: 20, mrp: 25, unit: '52 g', category: 'Munchies', tags: ['Bestseller'], inStock: true },
  { id: 'i102', name: 'Masala Instant Noodles', price: 42, mrp: 48, unit: '4 pack', category: 'Munchies', tags: ['Late-night'], inStock: true },
  { id: 'i103', name: 'Roasted Peanut Chikki', price: 30, mrp: 35, unit: '6 pc', category: 'Munchies', tags: [], inStock: true },
  { id: 'i104', name: 'Cold Coffee Can', price: 45, mrp: 50, unit: '200 ml', category: 'Drinks', tags: ['Chilled'], inStock: true },
  { id: 'i105', name: 'Tender Coconut Water', price: 55, mrp: 60, unit: '300 ml', category: 'Drinks', tags: [], inStock: true },
  { id: 'i106', name: 'Lemon Iced Tea', price: 35, mrp: 40, unit: '330 ml', category: 'Drinks', tags: [], inStock: false },
  { id: 'i107', name: 'Toned Milk', price: 28, mrp: 30, unit: '500 ml', category: 'Essentials', tags: ['Daily'], inStock: true },
  { id: 'i108', name: 'Whole Wheat Bread', price: 45, mrp: 50, unit: '400 g', category: 'Essentials', tags: [], inStock: true },
  { id: 'i109', name: 'Bananas', price: 32, mrp: 36, unit: '6 pc', category: 'Essentials', tags: ['Fresh'], inStock: true },
  { id: 'i110', name: 'Eggs', price: 48, mrp: 54, unit: '6 pc', category: 'Essentials', tags: [], inStock: true },
  { id: 'i111', name: 'Instant Coffee Sachets', price: 65, mrp: 75, unit: '10 sachets', category: 'Essentials', tags: [], inStock: true },
  { id: 'i112', name: 'Dark Chocolate Bar', price: 75, mrp: 90, unit: '80 g', category: 'Sweet tooth', tags: ['Bestseller'], inStock: true },
  { id: 'i113', name: 'Fruit & Nut Bar', price: 25, mrp: 30, unit: '40 g', category: 'Sweet tooth', tags: [], inStock: true },
  { id: 'i114', name: 'Gulab Jamun Cup', price: 40, mrp: 45, unit: '2 pc', category: 'Sweet tooth', tags: [], inStock: true },
];

export const INSTAMART_CATEGORIES: Array<Product['category'] | 'All'> = [
  'All', 'Munchies', 'Drinks', 'Essentials', 'Sweet tooth',
];

export const getProduct = (id: string): Product | undefined => INSTAMART_PRODUCTS.find((p) => p.id === id);

export const productSavings = (p: Product): number => Math.max(0, p.mrp - p.price);
