import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { StorefrontLayout } from './layout/storefront-layout/storefront-layout.component';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it(`should have the 'fameova01' title`, () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance.title).toEqual('fameova01');
  });

  it('should only hold the router outlet and the toasts (layouts come from the routes)', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('router-outlet')).toBeTruthy();
    expect(compiled.querySelector('app-toast')).toBeTruthy();
    expect(compiled.querySelector('app-header')).toBeNull();
  });
});

describe('StorefrontLayout', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StorefrontLayout],
      // Header and Footer use routerLink, so the test needs a router
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should render the header, the main area and the footer', () => {
    const fixture = TestBed.createComponent(StorefrontLayout);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('app-header')).toBeTruthy();
    expect(compiled.querySelector('main router-outlet')).toBeTruthy();
    expect(compiled.querySelector('app-footer')).toBeTruthy();
  });
});