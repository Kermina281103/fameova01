import { Component, computed, input } from '@angular/core';
import { FULFILLMENT_STEPS, FulfillmentStage, stepIndex } from '../../../core/models/prescription-fulfillment';
import { TranslatePipe } from '../../pipes/translate.pipe';

/**
 * Received -> Under review -> Medicines selected -> Customer confirmation -> Preparing -> Sale completed
 *   <app-rx-stages [stage]="stage()" />
 * Rejected / cancelled: the line stops (✕) at the last step reached.
 */
@Component({
  selector: 'app-rx-stages',
  imports: [TranslatePipe],
  template: `
    <ol class="stages" [attr.aria-label]="'rx.progress' | t">
      @for (s of steps(); track s.key; let i = $index) {
        <li [class]="s.state" [attr.aria-current]="s.state === 'current' ? 'step' : null">
          <span class="dot" aria-hidden="true">{{ s.state === 'done' ? '✓' : s.state === 'stopped' ? '✕' : i + 1 }}</span>
          <span class="label">{{ s.key | t }}</span>
        </li>
      }
    </ol>
  `,
  styles: `
    .stages { display: grid; grid-template-columns: repeat(6, 1fr); margin: 0; padding: 0; list-style: none; }
    li { position: relative; display: grid; justify-items: center; gap: 6px; text-align: center; }
    li:not(:last-child)::after { content: ''; position: absolute; top: 14px; inset-inline-start: calc(50% + 18px); width: calc(100% - 36px); height: 2px; background: var(--color-border); }
    li.done:not(:last-child)::after { background: var(--color-brand); }
    .dot { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; border: 2px solid var(--color-border); background: var(--color-surface); color: var(--color-muted); font-size: 12px; font-weight: 700; }
    .done .dot { border-color: var(--color-brand); background: var(--color-brand); color: #fff; }
    .current .dot { border-color: var(--color-primary); color: var(--color-primary); box-shadow: 0 0 0 4px var(--color-primary-soft); }
    .stopped .dot { border-color: var(--color-danger); background: var(--color-danger); color: #fff; }
    .final.current .dot { border-color: var(--color-success); background: var(--color-success); color: #fff; box-shadow: 0 0 0 4px var(--color-success-soft); }
    .label { color: var(--color-muted); font-size: 12px; font-weight: 600; line-height: 1.3; }
    .current .label, .done .label { color: var(--color-text); }
    @media (max-width: 640px) { .label { font-size: 10px; } .dot { width: 24px; height: 24px; } li:not(:last-child)::after { top: 11px; } }
    /* layout="auto": a readable vertical timeline on phones (customer page) */
    @media (max-width: 640px) {
      :host(.auto) .stages { grid-template-columns: 1fr; }
      :host(.auto) li { grid-template-columns: 30px 1fr; justify-items: start; align-items: start; column-gap: var(--space-3); padding-bottom: 14px; text-align: start; }
      :host(.auto) li:last-child { padding-bottom: 0; }
      :host(.auto) li:not(:last-child)::after { top: 30px; inset-inline-start: 14px; width: 2px; height: calc(100% - 30px); }
      :host(.auto) .label { line-height: 30px; }
      :host(.auto) .dot { width: 30px; height: 30px; font-size: 13px; }
      :host(.auto) .label { font-size: var(--font-size-base); }
      :host(.auto) .current .label { color: var(--color-primary); font-weight: 800; }
    }
  `,
  host: { '[class.auto]': "layout() === 'auto'" },
})
export class RxStages {
  readonly stage = input.required<FulfillmentStage>();
  /** for rejected / cancelled: the stage reached before it stopped */
  readonly stoppedAt = input<FulfillmentStage>('received');
  /** 'row' = always horizontal; 'auto' = vertical timeline on phones */
  readonly layout = input<'row' | 'auto'>('row');

  protected readonly steps = computed(() => {
    const stage = this.stage();
    const stopped = stage === 'rejected' || stage === 'cancelled';
    const current = stopped ? stepIndex(this.stoppedAt()) : stepIndex(stage);
    const completed = stage === 'completed';
    return FULFILLMENT_STEPS.map((s, i) => ({
      key: s.key,
      state:
        (completed && i === current ? 'current final' : i < current ? 'done' : i === current ? (stopped ? 'stopped' : 'current') : 'todo'),
    }));
  });
}
