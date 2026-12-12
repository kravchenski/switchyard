const FEATURES = [
  'analytics', 'audit-log', 'avatars', 'banners', 'bookmarks', 'calendar', 'captcha', 'categories', 'comments', 'coupons-legacy',
  'currency-format', 'exports', 'favorites', 'feature-flags', 'feedback', 'gift-cards', 'imports', 'inventory', 'locales', 'mailer',
  'newsletter', 'notifications', 'pagination', 'permissions', 'previews', 'ratings', 'recommendations', 'redirects', 'reviews', 'search',
  'sessions', 'sitemap', 'slugs', 'storage', 'suppliers', 'tags', 'themes', 'uploads', 'webhooks', 'wishlists',
];

function camel(name: string) {
  return name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
}

function featureModule(name: string, index: number) {
  const id = camel(name);
  return `export interface ${id[0]!.toUpperCase()}${id.slice(1)}Record {
  id: string;
  createdAt: number;
  weight: number;
}

const LIMIT = ${(index % 7) + 3} * 10;

export function ${id}Key(record: { id: string }) {
  return \`${name}:\${record.id}\`;
}

export function ${id}Top(records: Array<{ weight: number }>, size = LIMIT) {
  return [...records].sort((a, b) => b.weight - a.weight).slice(0, size);
}

export function ${id}Total(records: Array<{ weight: number }>) {
  return records.reduce((sum, record) => sum + record.weight, 0);
}
`;
}

export function largeProjectFiles(): Record<string, string> {
  const files: Record<string, string> = {
    'README.md': '# Shop\n\nA small shop backend. Money is kept in cents inside the code and shown in units outside it.\n\n- `src/money.ts` converts between units and cents\n- `src/tax/` holds tax rates by country\n- `src/orders/` builds invoices: discounts, shipping and tax\n- `src/features/` holds unrelated product features\n',
    'docs/invoices.md': '# Invoices\n\n1. Prices are converted to cents and rounded to the nearest cent.\n2. The best discount code applies to the subtotal.\n3. Shipping is free from 50.00 after discount, otherwise 4.99.\n4. Tax is charged on the discounted subtotal using the rate of the country code, whatever its case.\n',
    'src/money.ts': 'export function toCents(amount: number) {\n  return Math.floor(amount * 100);\n}\n\nexport function fromCents(cents: number) {\n  return cents / 100;\n}\n',
    'src/tax/rates.ts': "const RATES: Record<string, number> = { US: 0.07, DE: 0.19, FR: 0.2, GB: 0.2 };\n\nexport function taxRate(country: string) {\n  return RATES[country] ?? 0;\n}\n",
    'src/config/discounts.ts': 'export const DISCOUNT_CODES: Record<string, number> = { SPRING10: 10, VIP25: 25 };\n',
    'src/orders/discount.ts': 'export function bestDiscount(codes: string[], table: Record<string, number>) {\n  return codes.reduce((best, code) => Math.max(best, table[code] ?? 0), 0);\n}\n\nexport function applyDiscount(cents: number, percent: number) {\n  if (percent <= 0) return cents;\n  return Math.round(cents * (1 - percent / 100));\n}\n',
    'src/orders/shipping.ts': 'export const FREE_SHIPPING_FROM = 5000;\nexport const SHIPPING_CENTS = 499;\n\nexport function shippingCents(discountedCents: number) {\n  return discountedCents > FREE_SHIPPING_FROM ? 0 : SHIPPING_CENTS;\n}\n',
    'src/orders/invoice.ts': "import { fromCents, toCents } from '../money.ts';\nimport { taxRate } from '../tax/rates.ts';\nimport { DISCOUNT_CODES } from '../config/discounts.ts';\nimport { applyDiscount, bestDiscount } from './discount.ts';\nimport { shippingCents } from './shipping.ts';\n\nexport interface Line {\n  price: number;\n  quantity: number;\n}\n\nexport function invoiceTotal(lines: Line[], country: string, codes: string[] = []) {\n  const subtotal = lines.reduce((sum, line) => sum + toCents(line.price) * line.quantity, 0);\n  const discounted = applyDiscount(subtotal, bestDiscount(codes, DISCOUNT_CODES));\n  const tax = Math.round(discounted * taxRate(country));\n  return fromCents(discounted + tax + shippingCents(discounted));\n}\n",
    'check.test.ts': "import { expect, test } from 'bun:test';\nimport { invoiceTotal } from './src/orders/invoice.ts';\n\ntest('rounds prices to the nearest cent', () => {\n  expect(invoiceTotal([{ price: 0.29, quantity: 3 }], 'US')).toBe(5.92);\n});\n\ntest('finds the tax rate whatever the case of the country code', () => {\n  expect(invoiceTotal([{ price: 100, quantity: 1 }], 'de')).toBe(119);\n});\n\ntest('ships for free from exactly 50.00', () => {\n  expect(invoiceTotal([{ price: 50, quantity: 1 }], 'GB')).toBe(60);\n});\n\ntest('applies the best discount code', () => {\n  expect(invoiceTotal([{ price: 200, quantity: 1 }], 'FR', ['SPRING10', 'VIP25'])).toBe(180);\n});\n",
  };
  FEATURES.forEach((name, index) => {
    files[`src/features/${name}.ts`] = featureModule(name, index);
  });
  files['src/features/index.ts'] = FEATURES.map(name => `export * from './${name}.ts';`).join('\n') + '\n';
  return files;
}
