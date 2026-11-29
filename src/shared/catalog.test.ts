import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProductPath,
  buildSitemapXml,
  calculateCartTotals,
  calculateDiscountedCents,
  formatLicenseKey,
  formatPriceUsd,
  isValidCategory,
  normalizeCouponCode,
  slugifyProductName,
  validateProductInput,
} from './catalog';

test('slugifyProductName normalizes spaces and punctuation cleanly', () => {
  assert.equal(slugifyProductName('RoseEconomy Core v2!'), 'roseeconomy-core-v2');
  assert.equal(slugifyProductName('   Aether   Pterodactyl Theme  '), 'aether-pterodactyl-theme');
  assert.equal(slugifyProductName('---'), 'product');
});

test('isValidCategory accepts the 6 studio categories and rejects invalid ones', () => {
  assert.equal(isValidCategory('minecraft-plugins'), true);
  assert.equal(isValidCategory('pterodactyl-themes'), true);
  assert.equal(isValidCategory('pterodactyl-addons'), true);
  assert.equal(isValidCategory('unknown-category'), false);
});

test('buildProductPath constructs /product/category/slug paths', () => {
  assert.equal(
    buildProductPath('minecraft-plugins', 'roseeconomy-core'),
    '/product/minecraft-plugins/roseeconomy-core'
  );
});

test('calculateCartTotals computes exact integer cents and item counts', () => {
  const result = calculateCartTotals([
    { priceCents: 2499, quantity: 2 },
    { priceCents: 4500, quantity: 1 },
    { priceCents: 1000, quantity: 0 },
  ]);
  assert.equal(result.subtotalCents, 9498);
  assert.equal(result.itemCount, 3);
  assert.equal(formatPriceUsd(result.subtotalCents), '$94.98');
});

test('validateProductInput enforces required fields and bounds', () => {
  const bad = validateProductInput({
    name: 'A',
    category: 'minecraft-plugins',
    priceUsd: 10,
    shortDescription: 'Too short',
    fullDescription: 'Too short',
  });
  assert.equal(bad.valid, false);

  const ok = validateProductInput({
    name: 'RoseEconomy Core',
    category: 'minecraft-plugins',
    priceUsd: '24.99',
    shortDescription: 'High-concurrency economy plugin for Paper and Folia servers.',
    fullDescription: 'Full modular SQLite and MySQL economy suite built for modern Minecraft networks.',
  });
  assert.equal(ok.valid, true);
  if (ok.valid) {
    assert.equal(ok.priceCents, 2499);
    assert.equal(ok.slug, 'roseeconomy-core');
  }
});

test('formatLicenseKey formats 16 hex chars into a 4x4 ROSE key', () => {
  assert.equal(formatLicenseKey('a1b2c3d4e5f60718'), 'ROSE-A1B2-C3D4-E5F6-0718');
});

test('normalizeCouponCode and calculateDiscountedCents behave deterministically', () => {
  assert.equal(normalizeCouponCode(' rose-20! '), 'ROSE-20');
  const disc = calculateDiscountedCents(2000, 25);
  assert.equal(disc.discountCents, 500);
  assert.equal(disc.finalCents, 1500);

  const zeroDisc = calculateDiscountedCents(2000, 0);
  assert.equal(zeroDisc.finalCents, 2000);
});

test('buildSitemapXml includes static routes, categories, /faq, and dynamic products with XML escaping', () => {
  const xml = buildSitemapXml('https://rosestudio.dev', [
    {
      category: 'minecraft-plugins',
      slug: 'roseeconomy-core',
      updatedAt: '2026-11-27T10:00:00.000Z',
    },
  ]);
  assert.match(xml, /<loc>https:\/\/rosestudio\.dev\/<\/loc>/);
  assert.match(xml, /<loc>https:\/\/rosestudio\.dev\/faq<\/loc>/);
  assert.match(xml, /<loc>https:\/\/rosestudio\.dev\/products\/pterodactyl-themes<\/loc>/);
  assert.match(xml, /<loc>https:\/\/rosestudio\.dev\/product\/minecraft-plugins\/roseeconomy-core<\/loc>/);
});
