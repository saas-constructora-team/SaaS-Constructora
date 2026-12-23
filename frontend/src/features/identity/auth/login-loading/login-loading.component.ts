import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { AuthBrandLockupComponent } from '../components/auth-brand-lockup.component';

const STAGES = ['Verificando credenciales', 'Abriendo tu espacio de trabajo', 'Sincronizando proyectos'];

@Component({
  selector: 'app-login-loading',
  standalone: true,
  imports: [AuthBrandLockupComponent],
  template: `
    <div class="loading-screen" role="status" aria-live="polite" aria-label="Iniciando sesión en SaaS Constructora">
      <div class="loading-bg" aria-hidden="true">
        <svg viewBox="0 0 620 330" fill="none" preserveAspectRatio="xMidYMid slice">
          <path
            class="loading-bg-grid"
            d="M0 40H620M0 90H620M0 140H620M0 190H620M0 240H620M0 290H620M40 0V330M90 0V330M140 0V330M190 0V330M240 0V330M290 0V330M340 0V330M390 0V330M440 0V330M490 0V330M540 0V330M590 0V330"
          />
          <path class="loading-bg-line" d="M93 265V116l105-61 105 61v149H93Z" />
          <path
            class="loading-bg-line loading-bg-line--strong"
            d="M128 265v-97h139v97M162 168v-47h70v47M197 121V55M93 116h210M303 116l75-43 75 43v149H303"
          />
        </svg>
      </div>

      <div class="loading-ripple" aria-hidden="true">
        <span></span>
        <span></span>
        <span></span>
      </div>

      <div class="loading-content">
        <app-auth-brand-lockup [showMark]="false" />

        <div class="loading-copy">
          <h1>Abriendo tu obra</h1>
          <p class="loading-note">Estamos alineando tus proyectos, equipos y permisos.</p>
        </div>

        <div class="loading-progress">
          <div class="loading-track" role="progressbar" aria-label="Progreso de inicio de sesión">
            <div class="loading-fill"></div>
          </div>
        </div>

        <div class="loading-status">
          <p class="loading-stage">{{ stage() }}</p>
        </div>
      </div>

      <p class="loading-footer"><span class="loading-footer-line"></span>PLANIFICA · COORDINA · CONSTRUYE</p>
    </div>
  `,
  styles: [
    `
      .loading-screen {
        position: fixed;
        z-index: 1000;
        inset: 0;
        display: flex;
        box-sizing: border-box;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        overflow: hidden;
        padding: clamp(2.5rem, 8vh, 5.5rem) 1.5rem clamp(1.5rem, 4vh, 2.5rem);
        color: var(--auth-text);
        background: var(--auth-white);
        font-family:
          'Inter',
          -apple-system,
          BlinkMacSystemFont,
          'Segoe UI',
          Roboto,
          sans-serif;
      }

      .loading-bg {
        position: absolute;
        z-index: 0;
        inset: 0;
        display: grid;
        box-sizing: border-box;
        place-items: center;
        padding: clamp(1.5rem, 7vh, 5rem);
        opacity: 0.45;
        pointer-events: none;
      }

      .loading-bg svg {
        display: block;
        width: min(100%, 48rem);
        height: auto;
        aspect-ratio: 620 / 330;
      }

      .loading-bg-grid {
        stroke: rgba(37, 99, 235, 0.07);
        stroke-width: 0.7;
      }

      .loading-bg-line {
        stroke: rgba(37, 99, 235, 0.2);
        stroke-width: 1.6;
        stroke-linecap: round;
        stroke-linejoin: round;
      }

      .loading-bg-line--strong {
        stroke: rgba(37, 99, 235, 0.32);
        stroke-width: 2;
      }

      .loading-ripple {
        position: absolute;
        z-index: 0;
        inset: 0;
        display: grid;
        place-items: center;
        pointer-events: none;
      }

      .loading-ripple span {
        position: absolute;
        width: min(22rem, 55vw);
        aspect-ratio: 1;
        border: 1px solid rgba(37, 99, 235, 0.45);
        border-radius: 50%;
        opacity: 0;
        transform: scale(0.35);
        animation: loading-ripple 6s ease-out infinite;
      }

      .loading-ripple span:nth-child(2) {
        animation-delay: 2s;
      }

      .loading-ripple span:nth-child(3) {
        animation-delay: 5.2s;
      }

      .loading-content {
        position: relative;
        z-index: 1;
        display: flex;
        width: min(100%, 30rem);
        flex: 1;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        text-align: center;
      }

      app-auth-brand-lockup {
        --lockup-wordmark-size: 1.35rem;
        --lockup-meta-size: 0.62rem;
        --lockup-ink: var(--auth-text);
        --lockup-accent: var(--auth-blue);
        --lockup-meta: var(--auth-muted);
      }

      .loading-copy {
        width: 100%;
        margin-top: 3.5rem;
      }

      .loading-eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 1rem;
        margin: 0 0 0.85rem;
        color: var(--auth-muted);
        font-size: 0.6rem;
        font-weight: 700;
        letter-spacing: 0.16em;
      }

      .loading-eyebrow span {
        width: 0.4rem;
        height: 0.4rem;
        border-radius: 50%;
        background: var(--auth-orange);
        box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.12);
      }

      .loading-copy h1 {
        margin: 0;
        color: var(--auth-text);
        font-size: clamp(2rem, 4.8vw, 2.85rem);
        font-weight: 600;
        letter-spacing: -0.05em;
        line-height: 1.1;
      }

      .loading-note {
        margin: 0.8rem 0 0;
        color: var(--auth-muted);
        font-size: 0.82rem;
        line-height: 1.5;
      }

      .loading-progress {
        width: min(24rem, 100%);
        flex: 0 0 auto;
        margin-top: 6rem;
      }

      .loading-track {
        position: relative;
        width: 100%;
        height: 3px;
        background: var(--auth-border);
      }

      .loading-track::after {
        position: absolute;
        inset: -4px 0;
        background: repeating-linear-gradient(to right, rgba(37, 99, 235, 0.2) 0 1px, transparent 1px 10%);
        content: '';
        pointer-events: none;
      }

      .loading-fill {
        position: relative;
        width: 4%;
        height: 100%;
        background: linear-gradient(90deg, var(--auth-blue), #93c5fd);
        animation: loading-progress 3.6s cubic-bezier(0.22, 0.61, 0.36, 1) forwards;
      }

      .loading-fill::after {
        position: absolute;
        top: -3px;
        right: -3px;
        width: 7px;
        height: 7px;
        background: var(--auth-orange);
        content: '';
        transform: rotate(45deg);
      }

      .loading-status {
        width: min(24rem, 100%);
        min-height: 1.1rem;
        flex: 0 0 auto;
        margin-top: 0.85rem;
      }

      .loading-stage {
        margin: 0;
        color: var(--auth-muted);
        font-size: 0.72rem;
        letter-spacing: 0.02em;
        line-height: 1.4;
        text-align: center;
      }

      .loading-footer {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        gap: 0.6rem;
        margin: 1.5rem 0 0;
        color: var(--auth-muted);
        font-size: 0.58rem;
        font-weight: 700;
        letter-spacing: 0.17em;
      }

      .loading-footer-line {
        width: 1.5rem;
        height: 2px;
        background: var(--auth-orange);
      }

      @keyframes loading-progress {
        0% {
          width: 4%;
        }
        38% {
          width: 43%;
        }
        72% {
          width: 70%;
        }
        100% {
          width: 92%;
        }
      }

      @keyframes loading-ripple {
        0% {
          opacity: 0;
          transform: scale(0.35);
        }
        12% {
          opacity: 0.22;
        }
        100% {
          opacity: 0;
          transform: scale(2.8);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .loading-fill {
          width: 82%;
          animation: none;
        }

        .loading-ripple span {
          display: none;
        }
      }
    `
  ]
})
export class LoginLoadingComponent implements OnInit, OnDestroy {
  readonly stage = signal(STAGES[0]);
  private stageTimer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    let index = 0;
    this.stageTimer = setInterval(() => {
      index = (index + 1) % STAGES.length;
      this.stage.set(STAGES[index]);
    }, 1200);
  }

  ngOnDestroy(): void {
    if (this.stageTimer) {
      clearInterval(this.stageTimer);
    }
  }
}
