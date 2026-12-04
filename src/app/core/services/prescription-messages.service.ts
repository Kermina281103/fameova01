import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ApiResponse } from '../http/api-model';
import { unwrapApi } from '../http/unwrap-api';
import { PrescriptionMessageDto, UnreadMessagesSummaryDto } from '../models/prescription-message.model';

/**
 * The conversation of a prescription (customer <-> pharmacist). Same endpoints for both roles:
 * the backend decides from the token (Admin = pharmacist side; Customer = only their own prescriptions).
 *   GET  /api/PrescriptionOrder/messages?id=
 *   POST /api/PrescriptionOrder/messages?id=        multipart: Body, Attachment (JPG/PNG/WebP/PDF, 5 MB)
 *   POST /api/PrescriptionOrder/messages/read?id=
 *   GET  /api/PrescriptionOrder/messages/unread
 * Everything is stored by the backend: nothing is kept only in the browser.
 */
@Injectable({ providedIn: 'root' })
export class PrescriptionMessagesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/PrescriptionOrder`;

  list(prescriptionId: number): Observable<PrescriptionMessageDto[]> {
    return this.http
      .get<ApiResponse<PrescriptionMessageDto[]>>(`${this.baseUrl}/messages`, { params: idParam(prescriptionId) })
      .pipe(unwrapApi(), map((list) => list ?? []));
  }

  send(prescriptionId: number, body: string, attachment: File | null): Observable<PrescriptionMessageDto> {
    const form = new FormData();
    if (body.trim()) form.append('Body', body.trim());
    if (attachment) form.append('Attachment', attachment);
    return this.http
      .post<ApiResponse<PrescriptionMessageDto>>(`${this.baseUrl}/messages`, form, { params: idParam(prescriptionId) })
      .pipe(unwrapApi());
  }

  /** Marks the other side's messages of this prescription as read; returns how many changed */
  markRead(prescriptionId: number): Observable<number> {
    return this.http
      .post<ApiResponse<number>>(`${this.baseUrl}/messages/read`, null, { params: idParam(prescriptionId) })
      .pipe(unwrapApi());
  }

  unread(): Observable<UnreadMessagesSummaryDto> {
    return this.http
      .get<ApiResponse<UnreadMessagesSummaryDto>>(`${this.baseUrl}/messages/unread`)
      .pipe(unwrapApi(), map((s) => s ?? { total: 0, items: [] }));
  }

  /** Pharmacist only: a question that needs an answer (moves the prescription to NeedsClarification) */
  requestClarification(prescriptionId: number, message: string): Observable<unknown> {
    return this.http
      .post<ApiResponse<unknown>>(`${this.baseUrl}/requestClarification`, { message: message.trim() }, { params: idParam(prescriptionId) })
      .pipe(unwrapApi());
  }
}

function idParam(id: number): HttpParams {
  return new HttpParams().set('id', id);
}
