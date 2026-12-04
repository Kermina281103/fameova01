import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResult } from '../../../core/http/api-model';
import { unwrapApi } from '../../../core/http/unwrap-api';
import { OrderDetailsDto, OrderListItemDto } from '../../../core/models/order.model';
import { AdminOrderQuery, cleanParams } from './admin.models';

/** Admin actions on an order, each one a POST /api/Order/{action}?id= returning OrderDetailsDto */
export type AdminOrderAction = 'ship' | 'deliver' | 'refuseDelivery' | 'cancelByAdmin' | 'markRefunded' | 'prepare' | 'completeSale';

/**
 * OrderController, Admin role.
 *   GET  /api/Order/getAll?pageIndex&pageSize&orderStatus&paymentStatus&paymentMethod&customerId&search&sort
 *   GET  /api/Order/getWithId?id=
 *   POST /api/Order/ship | deliver | refuseDelivery | cancelByAdmin | markRefunded ?id=
 *   POST /api/Order/prepare ?id=       stock committed (unpaid -> confirmed as cash on delivery)
 *   POST /api/Order/completeSale ?id=  delivered + paid, stock consumed once (idempotent)
 *        (added in the backend on 20 Nov 2026; the rules are in famenova.Domain/Entities/Order.cs)
 */
@Injectable({ providedIn: 'root' })
export class AdminOrderService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/Order`;

  list(query: AdminOrderQuery): Observable<PagedResult<OrderListItemDto>> {
    return this.http
      .get<ApiResponse<PagedResult<OrderListItemDto>>>(`${this.baseUrl}/getAll`, { params: cleanParams(query) })
      .pipe(unwrapApi());
  }

  act(action: AdminOrderAction, id: number): Observable<OrderDetailsDto> {
    const params = new HttpParams().set('id', id);
    return this.http
      .post<ApiResponse<OrderDetailsDto>>(`${this.baseUrl}/${action}`, null, { params })
      .pipe(unwrapApi());
  }

  get(id: number): Observable<OrderDetailsDto> {
    const params = new HttpParams().set('id', id);
    return this.http
      .get<ApiResponse<OrderDetailsDto>>(`${this.baseUrl}/getWithId`, { params })
      .pipe(unwrapApi());
  }
}