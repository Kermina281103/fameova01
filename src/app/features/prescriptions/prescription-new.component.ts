import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { BACKEND_FEATURES } from '../../core/config/backend-features';
import { ApiError } from '../../core/http/api-error';
import { PrescriptionService } from '../../core/services/prescription.service';
import { ToastService } from '../../core/services/toast.service';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';
import { Breadcrumb, BreadcrumbItem } from '../../shared/ui/breadcrumb/breadcrumb.component';
import { EGYPT_PHONE_PATTERN, ZIP_PATTERN, errorMessage } from '../auth/validation';
import { RxFilePicker } from './rx-file-picker.component';

/** /prescriptions/new — POST /api/PrescriptionOrder/create (multipart) */
@Component({
  selector: 'app-prescription-new',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, Breadcrumb, RxFilePicker],
  templateUrl: './prescription-new.component.html',
  styleUrls: ['./prescriptions.css', './prescription-parts.css', './rx-new.css'],
})
export class PrescriptionNew {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly service = inject(PrescriptionService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly breadcrumb: BreadcrumbItem[] = [
    { key: 'nav.home', url: '/' },
    { key: 'rx.myTitle', url: '/prescriptions' },
    { key: 'rx.newTitle' },
  ];

  protected readonly notesSupported = BACKEND_FEATURES.prescriptionNotes;

  protected readonly form = this.fb.group({
    street: ['', [Validators.required, Validators.minLength(5)]],
    city: ['', [Validators.required, Validators.minLength(2)]],
    zipCode: ['', [Validators.pattern(ZIP_PATTERN)]],
    phoneNumber: ['', [Validators.required, Validators.pattern(EGYPT_PHONE_PATTERN)]],
    notes: [{ value: '', disabled: !this.notesSupported }, [Validators.maxLength(1000)]],
  });

  protected readonly file = signal<File | null>(null);
  protected readonly submitted = signal(false);
  protected readonly sending = signal(false);
  protected readonly failure = signal<string | null>(null);
  /**
   * 415 = the server can't read a multipart upload on this endpoint: CreateAsyn has no [FromForm]
   * (BACKEND_ISSUES.md P5). Shown as its own message so it isn't mistaken for a bad file.
   */
  protected readonly uploadRefused = signal(false);
  protected readonly errorMessage = errorMessage;

  protected submit(): void {
    this.submitted.set(true);
    const file = this.file();
    if (this.form.invalid || !file) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.sending()) return;

    this.sending.set(true);
    this.failure.set(null);
    this.uploadRefused.set(false);
    const v = this.form.getRawValue();

    this.service
      .create({
        file,
        deliveryAddress: { street: v.street, city: v.city, zipCode: v.zipCode || null },
        phoneNumber: v.phoneNumber,
        notes: v.notes,
      })
      .subscribe({
        next: (created) => {
          this.toast.show({ type: 'success', key: 'rx.submitted' });
          this.router.navigate(['/prescriptions', created.id]);
        },
        error: (err: unknown) => {
          this.sending.set(false);
          this.uploadRefused.set(err instanceof ApiError && err.status === 415);
          this.failure.set(err instanceof ApiError ? (err.isNetworkError ? '' : err.message) : '');
        },
      });
  }
}
