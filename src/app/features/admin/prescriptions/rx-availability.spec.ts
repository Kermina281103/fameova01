import { ItemStock, availabilityOf } from './rx-availability';

const stock = (sellable: number, alternatives: ItemStock['alternatives'] = []): ItemStock => ({
  productId: 1,
  imageUrl: null,
  isMedicine: true,
  stock: sellable,
  sellable,
  batchCount: 1,
  expiredUnits: 0,
  alternatives,
});

describe('availabilityOf (required quantity vs sellable stock)', () => {
  it('is unknown while the stock is not loaded', () => {
    expect(availabilityOf(2, undefined)).toBeNull();
  });

  it('classifies available / partial / out', () => {
    expect(availabilityOf(2, stock(5))).toBe('available');
    expect(availabilityOf(5, stock(5))).toBe('available');
    expect(availabilityOf(6, stock(5))).toBe('partial');
    expect(availabilityOf(1, stock(0))).toBe('out');
  });

  it('suggests an alternative only when nothing of the product is sellable', () => {
    const alt = stock(0, [{ id: 2, label: 'Alt', stock: 4, price: 10 }]);
    expect(availabilityOf(1, alt)).toBe('alternative');
  });
});
