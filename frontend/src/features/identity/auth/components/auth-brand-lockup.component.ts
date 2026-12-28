import { Component, Input } from '@angular/core';

/**
 * Firma visual de SaaS Constructora: el edificio de planos y el wordmark.
 * Los tokens permiten usarla sobre el panel azul del login o sobre fondos
 * claros sin duplicar el SVG.
 */
@Component({
  selector: 'app-auth-brand-lockup',
  standalone: true,
  template: `
    <span class="lockup">
      @if (showMark) {
        <span class="lockup__mark" aria-hidden="true">
          <svg viewBox="0 0 40 40" fill="none">
            <path d="M6 33V15.5L20 7l14 8.5V33H6Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
            <path
              d="M14 33V22h12v11M11 17h.01M20 17h.01M29 17h.01"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            />
          </svg>
        </span>
      }
      <span class="lockup__wordmark"><strong>SaaS</strong> Constructora<small>GESTIÓN DE OBRA</small></span>
    </span>
  `,
  styles: [
    `
      :host {
        --lockup-gap: 0.9rem;
        --lockup-mark-size: 2.8rem;
        --lockup-mark-icon: 2rem;
        --lockup-wordmark-size: 1rem;
        --lockup-meta-size: 0.58rem;
        --lockup-ink: var(--sage-surface);
        --lockup-accent: var(--sage-chart-sage);
        --lockup-meta: var(--sage-text-faint);
        --lockup-mark-ink: var(--sage-chart-sage);
        --lockup-mark-border: rgba(255, 255, 255, 0.26);
        --lockup-mark-bg: rgba(255, 255, 255, 0.08);

        display: block;
      }

      .lockup {
        display: flex;
        align-items: center;
        gap: var(--lockup-gap);
      }

      .lockup__mark {
        display: grid;
        width: var(--lockup-mark-size);
        height: var(--lockup-mark-size);
        flex: 0 0 auto;
        place-items: center;
        border: 1px solid var(--lockup-mark-border);
        border-radius: 0.85rem;
        color: var(--lockup-mark-ink);
        background: var(--lockup-mark-bg);
      }

      .lockup__mark svg {
        width: var(--lockup-mark-icon);
        height: var(--lockup-mark-icon);
      }

      .lockup__wordmark {
        display: flex;
        flex-direction: column;
        color: var(--lockup-ink);
        font-size: var(--lockup-wordmark-size);
        font-weight: 600;
        letter-spacing: -0.02em;
      }

      .lockup__wordmark strong {
        color: var(--lockup-accent);
      }

      .lockup__wordmark small {
        margin-top: 0.15rem;
        color: var(--lockup-meta);
        font-size: var(--lockup-meta-size);
        font-weight: 700;
        letter-spacing: 0.18em;
      }

      @media (max-width: 760px) {
        :host {
          grid-column: 1 / -1;
          --lockup-gap: 0.65rem;
          --lockup-mark-size: 2.35rem;
          --lockup-mark-icon: 1.7rem;
        }
      }
    `
  ]
})
export class AuthBrandLockupComponent {
  /** El panel lateral muestra el edificio; la pantalla de carga solo el wordmark. */
  @Input() showMark = true;
}
