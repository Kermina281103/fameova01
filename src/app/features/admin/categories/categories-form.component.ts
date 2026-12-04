import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { ApiError } from '../../../core/http/api-error';
import { CategoryResponseDto } from '../../../core/models/category.model';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { errorMessage } from '../../auth/validation';
import { AdminCategoryService } from '../data/admin-category.service';
import { ImagePicker } from '../image-picker/image-picker.component';

/** What (saved) emits */
export interface CategorySaved {
  /** The category AS THE SERVER RETURNED IT (the list shows this, never what we sent) */
  category: CategoryResponseDto;
  /**
   * true when the visibility checkbox asked for one value but the server kept the other.
   * PUT /api/Category/{id} receives IsActive, but CategoryService.UpdateAsync never copies it
   * to the entity (BACKEND_ISSUES.md C1), so "hide" silently does nothing.
   */
  visibilityIgnored: boolean;
}

/**
 * Create (category = null) or edit a category.
 * The parent decides what happens after (saved) / (cancelled).
 */
@Component({
  selector: 'app-category-form',
  imports: [ReactiveFormsModule, TranslatePipe, ImagePicker],
  templateUrl: './categories-form.component.html',
})
export class CategoryForm implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly service = inject(AdminCategoryService);

  readonly category = input<CategoryResponseDto | null>(null);
  readonly saved = output<CategorySaved>();
  readonly cancelled = output<void>();

  protected readonly isEdit = computed(() => this.category() !== null);

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    description: ['', [Validators.maxLength(500)]],
    // '' = keep the place / add at the end
    displayOrder: ['', [Validators.pattern(/^[1-9]\d*$/)]],
    isActive: [true],
  });

  protected readonly image = signal<File | null>(null);
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly errorMessage = errorMessage;

  /** The backend needs an image for a NEW category (CategoryService.CreateAsync) */
  protected readonly imageMissing = computed(() => !this.isEdit() && !this.image() && this.submitted());

  ngOnInit(): void {
    const c = this.category();
    if (c) {
      this.form.patchValue({ name: c.name, description: c.description ?? '', isActive: c.isActive });
    }
  }

  protected submit(): void {
    this.submitted.set(true);
    if (this.form.invalid || (!this.isEdit() && !this.image())) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.saving()) return;

    this.saving.set(true);
    this.failure.set(null);

    const v = this.form.getRawValue();
    const value = {
      name: v.name,
      description: v.description,
      displayOrder: v.displayOrder ? Number(v.displayOrder) : null,
      isActive: v.isActive,
      image: this.image(),
    };
    const c = this.category();
    const request$ = c ? this.service.update(c.id, value) : this.service.create(value);

    request$.subscribe({
      next: (result) => {
        this.saving.set(false);
        // Trust the response, not the form: report a visibility the server didn't apply
        this.saved.emit({ category: result, visibilityIgnored: !!c && result.isActive !== value.isActive });
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.failure.set(err instanceof ApiError ? err.message : '');
      },
    });
  }
}