import { Component, computed, input } from '@angular/core';
import { TranslationKey } from '../../../core/i18n/translations';
import { PrescriptionStatus } from '../../../core/models/prescription.model';
import { TranslatePipe } from '../../pipes/translate.pipe';

type StepState = 'done' | 'current' | 'todo' | 'stopped';

interface Step {
  key: TranslationKey;
  state: StepState;
}

/**
 * Submitted -> Pharmacy review -> Customer approval -> Order created
 * (a rejection stops the line at the step where it happened)
 *   <app-rx-progress [status]="p.status" />
 */
@Component({
  selector: 'app-rx-progress',
  imports: [TranslatePipe],
  template: `
    <ol class="steps" [attr.aria-label]="'rx.progress' | t">
      @for (step of steps(); track step.key; let i = $index) {
        <li [class]="step.state" [attr.aria-current]="step.state === 'current' ? 'step' : null">
          <span class="dot" aria-hidden="true">
            @switch (step.state) {
              @case ('done') { ✓ }
              @case ('stopped') { ✕ }
              @default { {{ i + 1 }} }
            }
          </span>
          <span class="label">{{ step.key | t }}</span>
        </li>
      }
    </ol>
  `,
  styles: `
    .steps { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-2); margin: 0; padding: 0; list-style: none; counter-reset: s; }
    li { position: relative; display: grid; justify-items: center; gap: var(--space-1); text-align: center; }
    li:not(:last-child)::after { content: ''; position: absolute; top: 15px; inset-inline-start: calc(50% + 20px); width: calc(100% - 40px); height: 2px; background: var(--color-border); }
    li.done:not(:last-child)::after { background: var(--color-brand); }
    .dot { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; border: 2px solid var(--color-border); background: var(--color-surface); color: var(--color-muted); font-size: var(--font-size-sm); font-weight: 700; }
    .label { color: var(--color-muted); font-size: var(--font-size-xs); font-weight: 600; line-height: 1.35; }
    .done .dot { background: var(--color-brand); border-color: var(--color-brand); color: #fff; }
    .current .dot { border-color: var(--color-primary); color: var(--color-primary); box-shadow: 0 0 0 4px var(--color-primary-soft); }
    .current .label { color: var(--color-text); }
    .stopped .dot { background: var(--color-danger); border-color: var(--color-danger); color: #fff; }
    .stopped .label { color: var(--color-danger); }
  `,
})
export class RxProgress {
  readonly status = input.required<PrescriptionStatus>();

  protected readonly steps = computed<Step[]>(() => {
    const s = this.status();
    // index of the step we are on, and whether the flow stopped there
    const position: Record<PrescriptionStatus, [number, boolean]> = {
      PendingReview: [1, false],
      NeedsClarification: [1, false],
      RejectedByPharmacy: [1, true],
      AwaitingCustomerApproval: [2, false],
      RejectedByCustomer: [2, true],
      ApprovedByCustomer: [4, false],
    };
    const [at, stopped] = position[s];
    const keys: TranslationKey[] = [
      'rx.step.submitted',
      s === 'NeedsClarification' ? 'rx.step.clarification' : 'rx.step.review',
      'rx.step.approval',
      'rx.step.order',
    ];
    return keys.map((key, i): Step => ({
      key,
      state: i < at ? 'done' : i === at ? (stopped ? 'stopped' : 'current') : 'todo',
    }));
  });
}
