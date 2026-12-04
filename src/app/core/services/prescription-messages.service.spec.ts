import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { apiErrorInterceptor } from '../http/api-error.intercepotr';
import { PrescriptionMessagesService } from './prescription-messages.service';
import { RxAlertsService } from './rx-alerts.service';

const api = `${environment.apiUrl}/PrescriptionOrder`;
const ok = <T>(data: T) => ({ isSuccess: true, statusCode: 200, message: 'ok', errors: [], data });

describe('PrescriptionMessagesService (backend conversation contract)', () => {
  let service: PrescriptionMessagesService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([apiErrorInterceptor])), provideHttpClientTesting()],
    });
    service = TestBed.inject(PrescriptionMessagesService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('sends Body and Attachment as multipart to messages?id=', () => {
    const file = new File(['x'], 'clear.png', { type: 'image/png' });
    service.send(12, '  hello  ', file).subscribe();
    const req = http.expectOne(`${api}/messages?id=12`);
    expect(req.request.method).toBe('POST');
    const body = req.request.body as FormData;
    expect(body.get('Body')).toBe('hello');
    expect((body.get('Attachment') as File).name).toBe('clear.png');
    req.flush(ok({ id: 1 }));
  });

  it('omits an empty Body (attachment only)', () => {
    service.send(12, '   ', new File(['x'], 'a.pdf', { type: 'application/pdf' })).subscribe();
    const req = http.expectOne(`${api}/messages?id=12`);
    expect((req.request.body as FormData).has('Body')).toBeFalse();
    req.flush(ok({ id: 1 }));
  });

  it('marks read and reads the unread summary', () => {
    let n = -1;
    service.markRead(5).subscribe((v) => (n = v));
    http.expectOne(`${api}/messages/read?id=5`).flush(ok(3));
    expect(n).toBe(3);
  });
});

describe('RxAlertsService (customer notifications, one entry per prescription)', () => {
  let alerts: RxAlertsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
        // a signed-in customer, without going through the real sign-in
        { provide: AuthService, useValue: { isCustomer: signal(true), isLoggedIn: signal(true), user: signal({ id: 7 }) } },
      ],
    });
    alerts = TestBed.inject(RxAlertsService);
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });
  afterEach(() => http.verify());

  function answer(questions: unknown[], unread: unknown[]): void {
    http.expectOne((r) => r.url === `${api}/my`).flush(ok({ items: questions, pageNumber: 1, pageSize: 20, totalCount: questions.length, totalPage: 1 }));
    http.expectOne(`${api}/messages/unread`).flush(ok({ total: unread.length, items: unread }));
  }

  it('merges open questions and unread messages without duplicates', () => {
    answer(
      [{ id: 12, status: 'NeedsClarification', clarificationRespondedAt: null }],
      [
        { prescriptionOrderId: 12, count: 1, lastSentAtUtc: '2026-11-24T10:00:00Z', isClarification: true },
        { prescriptionOrderId: 9, count: 2, lastSentAtUtc: '2026-11-24T09:00:00Z', isClarification: false },
      ],
    );
    expect(alerts.pending()).toEqual([
      { id: 12, kind: 'question', count: 1 },
      { id: 9, kind: 'message', count: 2 },
    ]);
    expect(alerts.count()).toBe(2);
  });

  it('labels a workflow update (sale completed) so the customer sees what changed', () => {
    answer([], [{ prescriptionOrderId: 5, count: 1, lastSentAtUtc: '2026-11-24T11:00:00Z', isClarification: false, lastKind: 'StatusUpdate', lastBody: 'SaleCompleted' }]);
    expect(alerts.pending()).toEqual([{ id: 5, kind: 'message', count: 1, event: 'workflow.SaleCompleted' }]);
  });

  it('keeps questions working when the backend has no conversation API (404)', () => {
    http.expectOne((r) => r.url === `${api}/my`).flush(ok({ items: [{ id: 3, status: 'NeedsClarification', clarificationRespondedAt: null }], pageNumber: 1, pageSize: 20, totalCount: 1, totalPage: 1 }));
    http.expectOne(`${api}/messages/unread`).flush(null, { status: 404, statusText: 'Not Found' });
    expect(alerts.pending()).toEqual([{ id: 3, kind: 'question', count: 0 }]);
  });
});
