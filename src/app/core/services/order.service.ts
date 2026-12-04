import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse, PagedResult } from '../http/api-model';
import { unwrapApi } from '../http/unwrap-api';
import {
  CreateOrderFromCartDto,
  OrderDetailsDto,
  OrderListItemDto,
  PayOrderResultDto,
  PaymentMethod,
} from '../models/order.model';

@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/Order`;

  /** POST /api/Order/createWithCart — the backend deletes the Redis cart afterwards */
  createFromCart(body: CreateOrderFromCartDto): Observable<OrderDetailsDto> {
    return this.http
      .post<ApiResponse<OrderDetailsDto>>(`${this.baseUrl}/createWithCart`, body)
      .pipe(unwrapApi());
  }

  /**
   * POST /api/Order/pay?id=&paymentMethod=
   *  CashOnDelivery -> the order is confirmed now (no paymentUrl)
   *  Card           -> returns paymentUrl (Paymob); the WEBHOOK confirms the payment later
   */
  pay(orderId: number, method: PaymentMethod): Observable<PayOrderResultDto> {
    const params = new HttpParams().set('id', orderId).set('paymentMethod', method);
    return this.http
      .post<ApiResponse<PayOrderResultDto>>(`${this.baseUrl}/pay`, null, { params })
      .pipe(unwrapApi());
  }

  /** GET /api/Order/my?pageIndex=&pageSize=  (backend sorts by date, oldest first) */
  getMyOrders(pageIndex: number, pageSize: number): Observable<PagedResult<OrderListItemDto>> {
    const params = new HttpParams().set('pageIndex', pageIndex).set('pageSize', pageSize);
    return this.http
      .get<ApiResponse<PagedResult<OrderListItemDto>>>(`${this.baseUrl}/my`, { params })
      .pipe(unwrapApi());
  }

  /** GET /api/Order/myWithId?id= */
  getMyOrder(id: number): Observable<OrderDetailsDto> {
    const params = new HttpParams().set('id', id);
    return this.http.get<ApiResponse<OrderDetailsDto>>(`${this.baseUrl}/myWithId`, { params }).pipe(unwrapApi());
  }

  /** POST /api/Order/cancel?id=  (allowed while Pending or Processing) */
  cancel(id: number): Observable<OrderDetailsDto> {
    const params = new HttpParams().set('id', id);
    return this.http
      .post<ApiResponse<OrderDetailsDto>>(`${this.baseUrl}/cancel`, null, { params })
      .pipe(unwrapApi());
  }
}