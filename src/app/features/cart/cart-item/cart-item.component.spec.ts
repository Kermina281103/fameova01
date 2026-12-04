import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CartItem } from './cart-item.component';

describe('CartItem', () => {
  let fixture: ComponentFixture<CartItem>;
  const item = { id: 1, productName: 'Serum', pictureUrl: '', price: 100, quantity: 3, categoryName: 'Skin' };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [CartItem], providers: [provideRouter([])] });
    fixture = TestBed.createComponent(CartItem);
    fixture.componentRef.setInput('item', item);
  });

  it('marks the row as a problem when the cart has more than the stock', () => {
    fixture.componentRef.setInput('info', { stock: 2, price: 100 });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).classList).toContain('problem');
  });

  it('emits the available stock when "fix quantity" is clicked', () => {
    fixture.componentRef.setInput('info', { stock: 2, price: 100 });
    fixture.detectChanges();
    let emitted = 0;
    fixture.componentInstance.quantityChange.subscribe((n) => (emitted = n));
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button.link')!.click();
    expect(emitted).toBe(2);
  });

  it('is fine when the stock was not checked', () => {
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).classList).not.toContain('problem');
  });
});