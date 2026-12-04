import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { apiErrorInterceptor } from '../http/api-error.intercepotr';
import { CustomerPrescriptionView, PrescriptionService } from './prescription.service';

const api = `${environment.apiUrl}/PrescriptionOrder`;
const ok = <T>(data: T) => ({ isSuccess: true, statusCode: 200, message: 'ok', errors: [], data });
const listItem = { id: 12, status: 'AwaitingCustomerApproval', totalPrice: 90, createdAt: '2026-11-16T10:00:00', prescriptionImageUrl: 'https://x/a.jpg', customerName: 'c', phoneNumber: '010', clarificationRespondedAt: null };
const page = (items: unknown[]) => ok({ items, pageNumber: 1, pageSize: 50, totalCount: items.length, totalPage: 1 });

describe('PrescriptionService.mineById (works before AND after backend fix P2)', () => {
  let service: PrescriptionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([apiErrorInterceptor])), provideHttpClientTesting()],
    });
    service = TestBed.inject(PrescriptionService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  function load(): CustomerPrescriptionView[] {
    const out: CustomerPrescriptionView[] = [];
    service.mineById(12).subscribe((v) => out.push(v));
    return out;
  }

  it('uses the full details when myWithId returns PrescriptionOrderDetailsDto (P2 fixed)', () => {
    const out = load();
    http.expectOne(`${api}/myWithId?id=12`).flush(
      ok({ ...listItem, deliveryAddress: { street: 's', city: 'c', zipCode: null }, rejectReason: null, customerId: 7, orderId: null,
           clarificationRequest: 'Dose?', clarificationResponse: null, clarificationImageUrl: '/Images/x.png', clarificationRespondedAt: null,
           items: [{ id: 1, productId: 3, productName: 'P', quantity: 2, price: 45 }] }),
    );
    expect(out[0].details?.items.length).toBe(1);
    expect(out[0].details?.clarificationImageUrl).toBe('https://localhost:7215/Images/x.png');
    expect(out[0].summary.id).toBe(12);
  });

  it('falls back to the customer list when today\'s myWithId refuses the GET (400)', () => {
    const out = load();
    http.expectOne(`${api}/myWithId?id=12`).flush({ title: 'A non-empty request body is required.', status: 400 }, { status: 400, statusText: 'Bad Request' });
    http.expectOne((r) => r.url === `${api}/my`).flush(page([listItem]));
    expect(out[0].details).toBeNull();
    expect(out[0].summary.status).toBe('AwaitingCustomerApproval');
  });

  it('falls back when myWithId answers a paged list instead of one prescription', () => {
    const out = load();
    http.expectOne(`${api}/myWithId?id=12`).flush(page([listItem]));
    http.expectOne((r) => r.url === `${api}/my`).flush(page([listItem]));
    expect(out[0].details).toBeNull();
  });

  it('reports 404 when the prescription is not in the customer\'s list', () => {
    let status = 0;
    service.mineById(12).subscribe({ error: (e) => (status = e.status) });
    http.expectOne(`${api}/myWithId?id=12`).flush({}, { status: 415, statusText: 'Unsupported Media Type' });
    http.expectOne((r) => r.url === `${api}/my`).flush(page([]));
    expect(status).toBe(404);
  });

  it('does not hide real server errors behind the fallback', () => {
    let status = 0;
    service.mineById(12).subscribe({ error: (e) => (status = e.status) });
    http.expectOne(`${api}/myWithId?id=12`).flush({}, { status: 500, statusText: 'Server Error' });
    expect(status).toBe(500);
  });
});
