import { DOCUMENT } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  ViewChild,
  inject
} from '@angular/core';

let nextId = 0;
/** Small accessible presentation wrapper; callers retain their form and API logic. */
@Component({
  selector: 'app-ui-dialog',
  standalone: true,
  template: `<dialog #dialog [attr.aria-labelledby]="titleId" (cancel)="close($event)" (keydown)="keydown($event)">
    <header>
      <h2 [id]="titleId" tabindex="-1">{{ title }}</h2>
      <button type="button" aria-label="Cerrar" [disabled]="busy" (click)="close()">×</button>
    </header>
    <div class="content"><ng-content /></div>
  </dialog>`,
  styles: [
    `
      dialog {
        width: min(760px, calc(100vw - 32px));
        max-height: calc(100dvh - 32px);
        margin: auto;
        padding: 24px;
        overflow-y: auto;
        overscroll-behavior: contain;
        border: 1px solid var(--sage-separator);
        border-radius: var(--sage-radius-dialog);
        color: var(--sage-text-primary);
        background: var(--sage-surface);
        font-family: var(--sage-font-display);
        box-shadow: 0 4px 12px rgba(32, 31, 35, 0.08);
        box-sizing: border-box;
      }
      dialog::backdrop {
        background: #201f234d;
      }
      header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
      }
      h2 {
        margin: 0;
        font-size: 24px;
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      button {
        border: 1px solid var(--sage-separator);
        background: var(--sage-surface);
        color: inherit;
        border-radius: 50%;
        min-width: 44px;
        min-height: 44px;
        font-size: 24px;
        cursor: pointer;
      }
      button:focus-visible {
        outline: 2px solid var(--sage-accent);
      }
      button:disabled {
        opacity: 0.55;
        cursor: wait;
      }
      .content {
        margin-top: 20px;
      }
      @media (max-width: 600px) {
        dialog {
          padding: 20px;
        }
      }
    `
  ]
})
export class UiDialogComponent implements AfterViewInit, OnDestroy {
  @Input() title = '';
  @Input() busy = false;
  @Input() returnFocusTo: HTMLElement | null = null;
  @Output() closed = new EventEmitter<void>();
  @ViewChild('dialog', { static: true }) private dialog!: ElementRef<HTMLDialogElement>;
  readonly titleId = `ui-dialog-title-${++nextId}`;
  private readonly document = inject(DOCUMENT);
  private previousFocus: HTMLElement | null = null;
  private restoreStyles: (() => void)[] = [];
  ngAfterViewInit(): void {
    this.previousFocus = this.returnFocusTo ?? (this.document.activeElement as HTMLElement | null);
    this.dialog.nativeElement.showModal();
    for (const element of [this.document.documentElement, this.document.body]) {
      for (const property of ['overflow-x', 'overflow-y']) {
        const value = element.style.getPropertyValue(property);
        const priority = element.style.getPropertyPriority(property);
        this.restoreStyles.push(() =>
          value ? element.style.setProperty(property, value, priority) : element.style.removeProperty(property)
        );
        element.style.setProperty(property, 'hidden');
      }
    }
    this.document.getElementById(this.titleId)?.focus({ preventScroll: true });
  }
  close(event?: Event): void {
    event?.preventDefault();
    if (this.busy) return;
    this.dispose();
    this.closed.emit();
  }
  keydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.close(event);
      return;
    }
    if (event.key !== 'Tab') return;
    const elements = Array.from(
      this.dialog.nativeElement.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
      )
    ).filter(element => element.tabIndex >= 0 && element.getClientRects().length);
    const index = elements.indexOf(this.document.activeElement as HTMLElement);
    if (index === -1 || (!event.shiftKey && index === elements.length - 1) || (event.shiftKey && index === 0)) {
      event.preventDefault();
      (event.shiftKey ? elements.at(-1) : elements[0])?.focus();
    }
  }
  ngOnDestroy(): void {
    this.dispose();
  }
  private dispose(): void {
    if (this.dialog?.nativeElement.open) this.dialog.nativeElement.close();
    this.restoreStyles.splice(0).forEach(restore => restore());
    if (this.previousFocus?.isConnected) this.previousFocus.focus({ preventScroll: true });
    this.previousFocus = null;
  }
}
