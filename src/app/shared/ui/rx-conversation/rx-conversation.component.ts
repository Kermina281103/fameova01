import { Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';

import { ApiError } from '../../../core/http/api-error';
import { TranslationKey } from '../../../core/i18n/translations';
import { MessageSender, PrescriptionMessageDto } from '../../../core/models/prescription-message.model';
import { PRESCRIPTION_FILE_TYPES, PRESCRIPTION_MAX_BYTES } from '../../../core/models/prescription.model';
import { PrescriptionMessagesService } from '../../../core/services/prescription-messages.service';
import { injectIsBrowser } from '../../../core/utils/platform';
import { LocalDatePipe } from '../../pipes/local-date.pipe';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { RxDocument } from '../rx-document/rx-document.component';

const WORKFLOW_KEYS = new Set<string>([
  'workflow.SentForApproval',
  'workflow.ApprovedByCustomer',
  'workflow.RejectedByCustomer',
  'workflow.RejectedByPharmacy',
  'workflow.Preparing',
  'workflow.SaleCompleted',
]);

/** Look for new messages this often while the page is open and visible */
const POLL_MS = 20_000;
const MAX_BODY = 2000;

/**
 * The conversation of ONE prescription, for the customer or the pharmacist (`viewer`).
 * Every message and file goes through the backend (PrescriptionMessagesService): nothing is local.
 * - opening it marks the other side's messages as read (unread counters / notifications update)
 * - new messages are fetched every 20 s while the tab is visible (API polling; real-time can come later)
 * - pharmacist only: "needs an answer" sends the text as a clarification request (status change)
 */
@Component({
  selector: 'app-rx-conversation',
  imports: [TranslatePipe, LocalDatePipe, RxDocument],
  templateUrl: './rx-conversation.component.html',
  styleUrls: ['./rx-conversation.component.css', './rx-composer.css'],
})
export class RxConversation {
  private readonly api = inject(PrescriptionMessagesService);
  private readonly isBrowser = injectIsBrowser();

  readonly prescriptionId = input.required<number>();
  readonly viewer = input.required<MessageSender>();
  /** Final status: history stays visible, sending is off */
  readonly closed = input(false);
  /** Pharmacist + PendingReview: offer "needs an answer" (requestClarification) */
  readonly canAsk = input(false);
  /** The customer is answering a clarification question (label + hint change) */
  readonly answering = input(false);

  /** A message was stored (the parent may reload: e.g. the status changed) */
  readonly sent = output<void>();
  /** The other side's messages were marked read (notification counters can refresh) */
  readonly read = output<void>();
  /** The backend has no conversation API yet (404 / 405) */
  readonly unavailable = output<void>();

  protected readonly messages = signal<PrescriptionMessageDto[]>([]);
  protected readonly state = signal<'loading' | 'ready' | 'error' | 'unavailable'>('loading');
  /** Id of the first message that was unread when the thread was opened ("new messages" line) */
  protected readonly firstUnreadId = signal<number | null>(null);

  protected readonly text = signal('');
  protected readonly file = signal<File | null>(null);
  protected readonly fileError = signal(false);
  protected readonly asQuestion = signal(false);
  protected readonly sending = signal(false);
  protected readonly sendError = signal<TranslationKey | null>(null);
  protected readonly sendErrorText = signal('');

  protected readonly accept = PRESCRIPTION_FILE_TYPES.join(',');
  protected readonly maxBody = MAX_BODY;
  protected readonly canSend = computed(
    () => !this.sending() && (this.text().trim().length > 0 || (!!this.file() && !this.asQuestion())) && this.text().length <= MAX_BODY,
  );

  private readonly list = viewChild<ElementRef<HTMLElement>>('list');
  private readonly box = viewChild<ElementRef<HTMLTextAreaElement>>('box');

  constructor() {
    if (!this.isBrowser) return;

    // (re)load when the prescription changes
    effect(() => {
      const id = this.prescriptionId();
      untracked(() => {
        this.messages.set([]);
        this.state.set('loading');
        this.firstUnreadId.set(null);
        this.load(id, true);
      });
    });

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible' && this.state() === 'ready') this.load(this.prescriptionId(), false);
    }, POLL_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  /** Pre-fills the message box (quick replies) and puts the cursor in it */
  prefill(value: string): void {
    this.text.set(value);
    this.focus();
  }

  /** Pharmacist: start a clarification question (the "needs an answer" box is ticked) */
  startQuestion(): void {
    if (this.canAsk()) this.asQuestion.set(true);
    this.focus();
  }

  /** Translation key of a StatusUpdate message (unknown codes show their raw text) */
  protected eventKey(m: PrescriptionMessageDto): TranslationKey | null {
    const key = `workflow.${m.body}` as TranslationKey;
    return WORKFLOW_KEYS.has(key) ? key : null;
  }

  focus(): void {
    const box = this.box()?.nativeElement;
    if (box) {
      box.focus();
      box.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  protected isMine(m: PrescriptionMessageDto): boolean {
    return m.sender === this.viewer();
  }

  protected kindKey(m: PrescriptionMessageDto): TranslationKey | null {
    if (m.kind === 'ClarificationRequest') return 'chat.kindQuestion';
    if (m.kind === 'ClarificationReply') return 'chat.kindAnswer';
    return null;
  }

  protected senderKey(m: PrescriptionMessageDto): TranslationKey {
    if (this.isMine(m)) return 'chat.you';
    return m.sender === 'Pharmacist' ? 'chat.pharmacist' : 'chat.customer';
  }

  protected pickFile(input: HTMLInputElement): void {
    const f = input.files?.[0] ?? null;
    input.value = '';
    if (!f) return;
    const ok = (PRESCRIPTION_FILE_TYPES as readonly string[]).includes(f.type) && f.size <= PRESCRIPTION_MAX_BYTES;
    this.fileError.set(!ok);
    this.file.set(ok ? f : null);
  }

  protected onKey(event: KeyboardEvent): void {
    // Ctrl/Cmd + Enter sends; Enter alone makes a new line (long messages are normal here)
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      this.send();
    }
  }

  protected send(): void {
    if (!this.canSend() || this.closed()) return;
    const id = this.prescriptionId();
    const text = this.text();
    const ask = this.asQuestion() && this.canAsk();
    this.sending.set(true);
    this.sendError.set(null);

    const request$ = ask ? this.api.requestClarification(id, text) : this.api.send(id, text, this.file());
    request$.subscribe({
      next: () => {
        this.sending.set(false);
        this.text.set('');
        this.file.set(null);
        this.asQuestion.set(false);
        this.load(id, false);
        this.sent.emit();
      },
      error: (err: unknown) => {
        this.sending.set(false);
        const status = err instanceof ApiError ? err.status : -1;
        this.sendError.set(status === 0 ? 'common.serverDown' : status === 404 || status === 405 ? 'chat.notAvailable' : 'chat.sendFailed');
        this.sendErrorText.set(err instanceof ApiError && status !== 0 && status !== 404 && status !== 405 ? err.message : '');
      },
    });
  }

  protected retry(): void {
    this.state.set('loading');
    this.load(this.prescriptionId(), true);
  }

  private load(id: number, first: boolean): void {
    this.api.list(id).subscribe({
      next: (list) => {
        if (id !== this.prescriptionId()) return;
        const before = this.messages().length;
        const other = list.filter((m) => !this.isMine(m) && !m.readAtUtc);
        if (first && other.length) this.firstUnreadId.set(other[0].id);
        this.messages.set(list);
        this.state.set('ready');
        if (list.length !== before) this.scrollToEnd();
        if (other.length) this.markRead(id);
      },
      error: (err: unknown) => {
        if (!first) return; // a failed refresh keeps what is shown
        const status = err instanceof ApiError ? err.status : -1;
        const missing = status === 404 || status === 405;
        this.state.set(missing ? 'unavailable' : 'error');
        if (missing) this.unavailable.emit();
      },
    });
  }

  private markRead(id: number): void {
    this.api.markRead(id).subscribe({ next: () => this.read.emit(), error: () => undefined });
  }

  private scrollToEnd(): void {
    setTimeout(() => {
      const el = this.list()?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }
}
