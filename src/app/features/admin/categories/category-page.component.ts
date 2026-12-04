import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { NEVER, Observable, of, switchMap } from 'rxjs';

import { CategoryResponseDto } from '../../../core/models/category.model';
import { ToastService } from '../../../core/services/toast.service';
import { LOADING, Loadable, toLoadable } from '../../../core/utils/loadable';
import { injectIsBrowser } from '../../../core/utils/platform';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { StateMessage } from '../../../shared/ui/state-message/state-message.component';
import { AdminCategoryService } from '../data/admin-category.service';
import { CategoryForm, CategorySaved } from './categories-form.component';

/**
 * /admin/categories/create      — new category
 * /admin/categories/edit/:id    — edit (loaded from GET /api/Category/{id}, so a refresh keeps it)
 * After saving: back to the list, which re-reads the server's values.
 */
@Component({
  selector: 'app-admin-category-page',
  imports: [RouterLink, TranslatePipe, StateMessage, CategoryForm],
  template: `
    <div class="head">
      <div class="title-block">
        <a routerLink="/admin/categories" class="muted small">‹ {{ 'admin.categories' | t }}</a>
        <h1>{{ (isEdit() ? 'admin.editCategory' : 'admin.newCategory') | t }}</h1>
      </div>
    </div>

    @let d = data();
    @switch (d.status) {
      @case ('loading') {
        <div class="skeleton" style="height: 380px; border-radius: var(--radius-lg); max-width: 760px"></div>
      }
      @case ('error') {
        @if (d.httpStatus === 404) {
          <app-state-message title="admin.categoryNotFound">
            <a routerLink="/admin/categories" class="btn btn-outline">{{ 'admin.categories' | t }}</a>
          </app-state-message>
        } @else {
          <app-state-message type="error" title="common.loadError" [message]="d.errorKey">
            <a routerLink="/admin/categories" class="btn btn-outline">{{ 'admin.back' | t }}</a>
          </app-state-message>
        }
      }
      @case ('ready') {
        <div class="form-page">
          <app-category-form [category]="d.data" (saved)="onSaved($event)" (cancelled)="back()" />
        </div>
      }
    }
  `,
  styleUrls: ['../admin-ui.css'],
  styles: `
    .title-block { display: grid; gap: var(--space-1); }
    .form-page { max-width: 760px; }
  `,
})
export class CategoryPage {
  private readonly service = inject(AdminCategoryService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly isBrowser = injectIsBrowser();

  /** route param (undefined on /create) */
  readonly id = input<string>();
  protected readonly isEdit = computed(() => this.id() !== undefined);

  /** ready with null = create form */
  protected readonly data = toSignal(
    this.isBrowser
      ? toObservable(this.id).pipe(
          switchMap((id): Observable<Loadable<CategoryResponseDto | null>> => {
            if (id === undefined) return of({ status: 'ready', data: null });
            const n = Number(id);
            if (!Number.isInteger(n) || n <= 0) return of({ status: 'error', errorKey: 'admin.categoryNotFound', httpStatus: 404 });
            return toLoadable(this.service.get(n));
          }),
        )
      : NEVER,
    { initialValue: LOADING as Loadable<CategoryResponseDto | null> },
  );

  protected onSaved(event: CategorySaved): void {
    if (event.visibilityIgnored) {
      // The other fields were saved, the visibility was not: say so (the list shows the real state)
      this.toast.show(
        { type: 'error', key: event.category.isActive ? 'admin.visibilityNotSavedVisible' : 'admin.visibilityNotSavedHidden' },
        8000,
      );
    } else {
      this.toast.show({ type: 'success', key: 'admin.saved' });
    }
    this.back();
  }

  protected back(): void {
    this.router.navigate(['/admin/categories']);
  }
}
