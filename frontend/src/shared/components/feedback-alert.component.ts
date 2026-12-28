import { Component, input, output } from '@angular/core';
import { LucideCircleAlert, LucideCircleCheck, LucideInfo } from '@lucide/angular';

export type FeedbackTone = 'error' | 'success' | 'info';

/** Alerta presentacional para mensajes de operaciones; sin estado global ni API. */
@Component({
  selector: 'app-feedback-alert',
  standalone: true,
  imports: [LucideCircleAlert, LucideCircleCheck, LucideInfo],
  template: `
    <div class="feedback-alert" [class]="'feedback-alert feedback-alert--' + tone()" [attr.role]="role()">
      <span class="feedback-alert-icon" aria-hidden="true">
        @switch (tone()) {
          @case ('error') {
            <svg lucideCircleAlert [size]="18" [strokeWidth]="2"></svg>
          }
          @case ('success') {
            <svg lucideCircleCheck [size]="18" [strokeWidth]="2"></svg>
          }
          @default {
            <svg lucideInfo [size]="18" [strokeWidth]="2"></svg>
          }
        }
      </span>
      <div class="feedback-alert-body">
        @if (title()) {
          <p class="feedback-alert-title">{{ title() }}</p>
        }
        <p class="feedback-alert-message">{{ message() }}</p>
      </div>
      @if (retryLabel()) {
        <button class="feedback-alert-retry" type="button" (click)="retry.emit()">{{ retryLabel() }}</button>
      }
    </div>
  `,
  styles: []
})
export class FeedbackAlertComponent {
  readonly tone = input<FeedbackTone>('error');
  readonly title = input<string | null>(null);
  readonly message = input.required<string>();
  readonly retryLabel = input<string | null>(null);
  readonly retry = output<void>();

  role(): 'alert' | 'status' {
    return this.tone() === 'error' ? 'alert' : 'status';
  }
}
