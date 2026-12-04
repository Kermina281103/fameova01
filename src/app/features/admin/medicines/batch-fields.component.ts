import { Component, computed, input } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';

import { TranslationKey } from '../../../core/i18n/translations';
import { BatchFormValue, MedicineBatchDto } from '../../../core/models/medicine.model';
import { addDays, daysFromToday, fromDateInput, toDateInput } from '../../../core/utils/calendar';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';

export type BatchGroup = FormGroup<{
  batchNumber: FormControl<string>;
  expiryDate: FormControl<string>;
  quantity: FormControl<string>;
  unitCost: FormControl<string>;
}>;

const WHOLE = /^\d+$/;
/** Money: up to 2 decimals */
const MONEY = /^\d+(\.\d{1,2})?$/;

/** A real yyyy-MM-dd date; with `future`, strictly after today (an already expired batch can't be received) */
function dateValidator(future: boolean) {
  return (control: AbstractControl<string>): ValidationErrors | null => {
    if (!control.value) return null; // "required" reports it
    const date = fromDateInput(control.value);
    if (!date) return { date: true };
    return future && daysFromToday(date) <= 0 ? { futureDate: true } : null;
  };
}

/**
 * - 'create': new batch -> expiry after today, quantity >= 1
 * - 'edit': existing batch -> any valid date (it may already be expired), quantity >= 0
 */
export function createBatchGroup(fb: NonNullableFormBuilder, mode: 'create' | 'edit', batch?: MedicineBatchDto): BatchGroup {
  return fb.group({
    batchNumber: [batch?.batchNumber ?? '', [Validators.required, Validators.maxLength(50), Validators.pattern(/\S/)]],
    expiryDate: [batch ? batch.expiryDate.slice(0, 10) : '', [Validators.required, dateValidator(mode === 'create')]],
    quantity: [
      batch ? String(batch.quantity) : '',
      [Validators.required, Validators.pattern(WHOLE), Validators.min(mode === 'create' ? 1 : 0), Validators.max(1_000_000)],
    ],
    // optional, but without it the sales of this batch can't count in the profit (D5)
    unitCost: [batch?.unitCost != null ? String(batch.unitCost) : '', [Validators.pattern(MONEY), Validators.max(1_000_000)]],
  });
}

export function readBatch(group: BatchGroup): BatchFormValue {
  const v = group.getRawValue();
  const cost = v.unitCost.trim();
  return { batchNumber: v.batchNumber.trim(), expiryDate: v.expiryDate, quantity: Number(v.quantity), unitCost: cost ? Number(cost) : null };
}

/**
 * The three batch inputs (number, expiry date, quantity).
 * The parent owns the FormGroup (createBatchGroup) and decides what to do on submit.
 */
@Component({
  selector: 'app-batch-fields',
  imports: [ReactiveFormsModule, TranslatePipe],
  template: `
    <div class="batch-grid" [formGroup]="group()">
      @let numberError = error(group().controls.batchNumber);
      <div class="field">
        <label [for]="idPrefix() + '-number'">{{ 'batch.number' | t }}</label>
        <input [id]="idPrefix() + '-number'" class="input" dir="ltr" formControlName="batchNumber" autocomplete="off" [class.invalid]="numberError" [attr.aria-invalid]="!!numberError" />
        @if (numberError) {
          <span class="error">{{ numberError | t }}</span>
        }
      </div>

      @let expiryError = error(group().controls.expiryDate);
      <div class="field">
        <label [for]="idPrefix() + '-expiry'">{{ 'batch.expiry' | t }}</label>
        <input [id]="idPrefix() + '-expiry'" class="input" type="date" dir="ltr" formControlName="expiryDate" [attr.min]="minDate()" [class.invalid]="expiryError" [attr.aria-invalid]="!!expiryError" />
        @if (expiryError) {
          <span class="error">{{ expiryError | t }}</span>
        }
      </div>

      @let quantityError = error(group().controls.quantity);
      <div class="field">
        <label [for]="idPrefix() + '-qty'">{{ 'batch.quantity' | t }}</label>
        <input [id]="idPrefix() + '-qty'" class="input" inputmode="numeric" dir="ltr" formControlName="quantity" [class.invalid]="quantityError" [attr.aria-invalid]="!!quantityError" />
        @if (quantityError) {
          <span class="error">{{ quantityError | t }}</span>
        }
      </div>

      @let costError = error(group().controls.unitCost);
      <div class="field">
        <label [for]="idPrefix() + '-cost'">{{ 'batch.unitCost' | t }} <span class="muted small">({{ 'common.optional' | t }})</span></label>
        <input [id]="idPrefix() + '-cost'" class="input" inputmode="decimal" dir="ltr" formControlName="unitCost" [class.invalid]="costError" [attr.aria-invalid]="!!costError" [attr.aria-describedby]="idPrefix() + '-cost-hint'" />
        @if (costError) {
          <span class="error">{{ costError | t }}</span>
        } @else {
          <span class="muted small" [id]="idPrefix() + '-cost-hint'">{{ 'batch.unitCostHint' | t }}</span>
        }
      </div>
    </div>
  `,
  styles: `
    .batch-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3) var(--space-4); align-items: start; }
    @media (max-width: 640px) { .batch-grid { grid-template-columns: 1fr; } }
  `,
})
export class BatchFields {
  readonly group = input.required<BatchGroup>();
  /** Unique ids when two forms are on the same page */
  readonly idPrefix = input('batch');
  /** Must match the mode given to createBatchGroup() */
  readonly mode = input<'create' | 'edit'>('create');

  /** Browser date picker hint only (new batches); the validator is the real check */
  protected readonly minDate = computed(() => (this.mode() === 'create' ? toDateInput(addDays(new Date(), 1)) : null));

  protected error(control: AbstractControl): TranslationKey | null {
    if (!control.errors || !(control.touched || control.dirty)) return null;
    const e = control.errors;
    if (e['required']) return 'validation.required';
    if (e['maxlength']) return 'batch.numberTooLong';
    if (e['date']) return 'batch.expiryInvalid';
    if (e['futureDate']) return 'batch.expiryFuture';
    if (e['pattern'] && control === this.group().controls.batchNumber) return 'validation.required';
    if (control === this.group().controls.unitCost) return 'batch.unitCostInvalid';
    if (e['pattern'] || e['min'] || e['max']) {
      return this.mode() === 'create' ? 'batch.quantityPositive' : 'admin.validation.wholeNumber';
    }
    return null;
  }
}
