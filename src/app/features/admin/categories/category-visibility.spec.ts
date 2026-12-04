import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { apiErrorInterceptor } from '../../../core/http/api-error.intercepotr';
import { CategoryResponseDto } from '../../../core/models/category.model';
import { CategoryService } from '../../../core/services/category.service';
import { AdminCategoryService } from '../data/admin-category.service';
import { CategoryForm, CategorySaved } from './categories-form.component';

const api = `${environment.apiUrl}/Category`;
const ok = <T>(data: T) => ({ isSuccess: true, statusCode: 200, message: 'ok', errors: [], data });
const cat = (isActive: boolean): CategoryResponseDto => ({ id: 5, name: 'Vitamins', imageUrl: null, description: null, isActive, displayOrder: 2 });

describe('Category visibility', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CategoryForm],
      providers: [provideHttpClient(withInterceptors([apiErrorInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  function submitUnchecked(): { body: FormData; done: (server: CategoryResponseDto) => CategorySaved | null } {
    const fixture = TestBed.createComponent(CategoryForm);
    fixture.componentRef.setInput('category', cat(true));
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const box = el.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    box.click(); // uncheck "Visible in the store"
    let saved: CategorySaved | null = null;
    fixture.componentInstance.saved.subscribe((s) => (saved = s));
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    const req = http.expectOne(`${api}/5`);
    return {
      body: req.request.body as FormData,
      done: (server) => {
        req.flush(ok(server));
        return saved;
      },
    };
  }

  it('sends IsActive=false when the box is unchecked', () => {
    const { body, done } = submitUnchecked();
    expect(body.get('IsActive')).toBe('false');
    done(cat(false));
  });

  it('reports success only when the server really hid the category', () => {
    const { done } = submitUnchecked();
    const saved = done(cat(false));
    expect(saved!.category.isActive).toBeFalse();
    expect(saved!.visibilityIgnored).toBeFalse();
  });

  it('flags it when the server ignored IsActive (today\'s backend) instead of claiming success', () => {
    const { done } = submitUnchecked();
    const saved = done(cat(true));
    expect(saved!.visibilityIgnored).toBeTrue();
  });

  it('clears the storefront category cache after an update', () => {
    const store = TestBed.inject(CategoryService);
    store.getActiveCategories().subscribe();
    http.expectOne((r) => r.url === api).flush(ok({ items: [cat(true)], pageNumber: 1, pageSize: 100, totalCount: 1, totalPage: 1 }));

    TestBed.inject(AdminCategoryService)
      .update(5, { name: 'Vitamins', description: '', displayOrder: null, isActive: false, image: null })
      .subscribe();
    http.expectOne(`${api}/5`).flush(ok(cat(false)));

    // next read goes to the server again instead of the stale cached list
    let names: string[] = ['stale'];
    store.getActiveCategories().subscribe((list) => (names = list.map((c) => c.name)));
    http.expectOne((r) => r.url === api).flush(ok({ items: [cat(false)], pageNumber: 1, pageSize: 100, totalCount: 1, totalPage: 1 }));
    expect(names).toEqual([]); // hidden category no longer listed in the store
  });
});
