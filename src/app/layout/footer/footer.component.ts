import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';
import { Logo } from '../../shared/ui/logo/logo';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink, TranslatePipe, Logo],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.css'
})
export class Footer {
  protected readonly auth = inject(AuthService);
  protected readonly year = new Date().getFullYear();
}