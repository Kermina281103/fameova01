import { Component, input } from '@angular/core';

/**
 * The official Famenova logo: public/images/famenova-logo.jpg
 *
 *   <app-logo />                 -> 64px high
 *   <app-logo [height]="120" />  -> 120px high
 *
 * Only the height is set; width is "auto", so the logo is never stretched.
 */
@Component({
  selector: 'app-logo',
  standalone: true,
  template: `
    <img
      src="/images/famenova-logo.jpg"
      alt="Famenova Cosmetics"
      width="1254"
      height="1254"
      [style.height.px]="height()" />
  `,
  styles: `
    :host { display: inline-flex; }
    img {
      width: auto;
      /* the logo's ivory background melts into the page background */
      mix-blend-mode: multiply;
      /* the current file has a thin black strip on its bottom edge.
         Delete this line when you get a clean / transparent export. */
      clip-path: inset(0 0 2% 0);
    }
  `,
})
export class Logo {
  readonly height = input(64);
}