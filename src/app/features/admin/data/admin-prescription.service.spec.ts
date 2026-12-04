import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../../environments/environment';
import { AdminPrescriptionService } from './admin-prescription.service';

describe('AdminPrescriptionService (fulfilment commands)', () => {
  let service: AdminPrescriptionService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/PrescriptionOrder`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AdminPrescriptionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('startReview posts to startReview?id= and normalizes the details', () => {
    let status = '';
    service.startReview(7).subscribe((d) => (status = d.status));
    const req = http.expectOne((r) => r.url === `${base}/startReview` && r.params.get('id') === '7');
    expect(req.request.method).toBe('POST');
    req.flush({ isSuccess: true, statusCode: 200, data: { id: 7, status: 'PendingReview', items: [], deliveryAddress: {} } });
    expect(status).toBe('PendingReview');
  });

  it('updateItem sends only ids and quantity (price and stock are re-read by the backend)', () => {
    service.updateItem(7, 3, 4).subscribe();
    const req = http.expectOne((r) => r.url === `${base}/updateItem`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.params.get('id')).toBe('7');
    expect(req.request.params.get('itemId')).toBe('3');
    expect(req.request.params.get('quantity')).toBe('4');
    expect(req.request.body).toBeNull();
    req.flush({ isSuccess: true, statusCode: 200, data: { id: 7 } });
  });
});
