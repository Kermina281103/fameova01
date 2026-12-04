import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toast } from './shared/ui/toast/toat.component';
import { DisplaySettingsService } from './core/services/display-settings.service';

/** The shell: the router picks the layout (store or admin), the toast works everywhere */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, Toast],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class AppComponent {
  title = 'fameova01';
  /** applies the saved text size / contrast / motion classes on <html> from the first page */
  private readonly display = inject(DisplaySettingsService);
}