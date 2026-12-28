import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  forwardRef,
  inject,
  signal
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { LucideCheck, LucideChevronDown } from '@lucide/angular';

export interface StyledSelectOption {
  value: string;
  label: string;
}

/**
 * Desplegable con el mismo aspecto que el selector de proyecto de la barra
 * superior. Se integra con formularios reactivos (`formControlName`).
 */
@Component({
  selector: 'app-styled-select',
  standalone: true,
  imports: [LucideCheck, LucideChevronDown],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StyledSelectComponent), multi: true }],
  template: `
    <div class="header-project-select-wrap styled-select">
      <button
        type="button"
        class="header-project-trigger"
        [id]="inputId"
        [attr.aria-label]="ariaLabel"
        [class.is-open]="open()"
        [disabled]="disabledState()"
        aria-haspopup="listbox"
        [attr.aria-expanded]="open()"
        (click)="toggle()"
        (keydown)="onTriggerKeydown($event)"
      >
        <span class="header-project-current" [class.is-placeholder]="!selected()?.value">
          {{ selected()?.label ?? placeholder }}
        </span>
        <svg lucideChevronDown class="header-project-chevron" [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
      </button>
      @if (open()) {
        <div class="header-project-menu" role="listbox" (keydown.escape)="close()">
          @for (option of options; track option.value) {
            <button
              type="button"
              class="header-project-option"
              role="option"
              [attr.aria-selected]="option.value === value()"
              [class.is-selected]="option.value === value()"
              (click)="choose(option.value)"
            >
              <span class="header-project-option-label">{{ option.label }}</span>
              @if (option.value === value()) {
                <svg
                  lucideCheck
                  class="header-project-option-check"
                  [size]="16"
                  [strokeWidth]="2"
                  aria-hidden="true"
                ></svg>
              }
            </button>
          } @empty {
            <p class="header-project-empty">No hay opciones disponibles.</p>
          }
        </div>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .styled-select {
        min-width: 0;
      }
    `
  ]
})
export class StyledSelectComponent implements ControlValueAccessor {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  @Input() options: ReadonlyArray<StyledSelectOption> = [];
  @Input() placeholder = 'Selecciona una opción';
  @Input() inputId: string | null = null;
  @Input() ariaLabel: string | null = null;
  /** Valor controlado desde fuera, para usar el desplegable sin formularios reactivos. */
  @Input() set selectedValue(value: string | null) {
    this.value.set(value ?? '');
  }
  @Input() set disabled(value: boolean) {
    this.setDisabledState(value);
  }
  @Output() readonly valueChange = new EventEmitter<string>();

  readonly value = signal('');
  readonly open = signal(false);
  readonly disabledState = signal(false);

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  selected(): StyledSelectOption | undefined {
    return this.options.find(option => option.value === this.value());
  }

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
  }
  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(isDisabled: boolean): void {
    this.disabledState.set(isDisabled);
    if (isDisabled) this.open.set(false);
  }

  toggle(): void {
    if (!this.disabledState()) this.open.update(isOpen => !isOpen);
  }
  close(): void {
    if (this.open()) {
      this.open.set(false);
      this.onTouched();
    }
  }
  choose(value: string): void {
    this.value.set(value);
    this.onChange(value);
    this.valueChange.emit(value);
    this.close();
  }

  onTriggerKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.close();
    } else if (event.key === 'ArrowDown' && !this.open()) {
      event.preventDefault();
      this.open.set(true);
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close();
  }
}
