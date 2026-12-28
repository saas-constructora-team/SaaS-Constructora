import { inject, Injectable, NgZone, signal, Signal } from '@angular/core';
import { ProjectChangeEvent } from '@contracts/project';
import { AUTH_ACCESS_TOKEN } from './auth-token.port';
import { apiUrl } from './api-url';

interface ProjectChangeSubscriber {
  onEvent: (event: ProjectChangeEvent) => void;
  projectId?: string;
  onConnected?: () => void;
}

/**
 * Un único canal SSE por pestaña, compartido por todos los componentes.
 * `fetch` permite enviar el JWT en la cabecera (EventSource no lo permite).
 * Solo recibe metadatos: cada componente decide qué debe volver a consultar.
 * El callback `onConnected` avisa de la apertura y de cada reconexión para
 * que la UI pueda resincronizarse cuando estuvo fuera de línea.
 */
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private readonly readAccessToken = inject(AUTH_ACCESS_TOKEN);
  private readonly zone = inject(NgZone);
  private readonly subscribers = new Set<ProjectChangeSubscriber>();
  private controller: AbortController | null = null;
  private retryTimer: number | undefined;
  private readonly connectedState = signal(false);
  /** `true` mientras el canal SSE está abierto (tras `ready`); `false` al cerrarse o fallar. */
  readonly connected: Signal<boolean> = this.connectedState.asReadonly();

  changes(onEvent: (event: ProjectChangeEvent) => void, projectId?: string, onConnected?: () => void): () => void {
    const subscriber: ProjectChangeSubscriber = { onEvent, projectId, onConnected };
    this.subscribers.add(subscriber);
    this.connectIfNeeded();

    return () => {
      this.subscribers.delete(subscriber);
      if (this.subscribers.size === 0) {
        this.stop();
      }
    };
  }

  private connectIfNeeded(): void {
    if (this.controller || this.retryTimer !== undefined || this.subscribers.size === 0) {
      return;
    }
    void this.connect();
  }

  private scheduleRetry(): void {
    if (this.retryTimer !== undefined || this.controller || this.subscribers.size === 0) {
      return;
    }
    this.retryTimer = window.setTimeout(() => {
      this.retryTimer = undefined;
      void this.connect();
    }, 3000);
  }

  private stop(): void {
    if (this.retryTimer !== undefined) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = undefined;
    }
    this.controller?.abort();
    this.controller = null;
    this.setConnected(false);
  }

  private async connect(): Promise<void> {
    if (this.controller || this.subscribers.size === 0) {
      return;
    }
    const token = this.readAccessToken();
    if (!token) {
      this.scheduleRetry();
      return;
    }

    const controller = new AbortController();
    this.controller = controller;

    try {
      // `fetch` no pasa por los interceptores de HttpClient: la base del
      // backend se aplica aquí explícitamente.
      const eventsUrl = apiUrl('/api/projects/events');
      const response = await fetch(eventsUrl, {
        headers: { Accept: 'text/event-stream', Authorization: `Bearer ${token}` },
        signal: controller.signal
      });
      if (!response.ok || !response.body) {
        throw new Error(`No se pudo abrir el canal de cambios (${response.status})`);
      }

      this.setConnected(true);
      this.notifyConnected();

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (!controller.signal.aborted) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() ?? '';
        for (const block of blocks) {
          const data = block
            .split('\n')
            .filter(line => line.startsWith('data:'))
            .map(line => line.slice(5).trimStart())
            .join('\n');
          if (/^event:\s*ready$/m.test(block)) {
            this.setConnected(true);
          }
          if (!data || data === 'connected' || data === 'ready') {
            continue;
          }
          try {
            this.dispatch(JSON.parse(data) as ProjectChangeEvent);
          } catch {
            // Un evento malformado no debe romper el canal.
          }
        }
      }
    } catch {
      // Se reconecta más abajo; mientras tanto la UI sigue funcionando.
    } finally {
      if (this.controller === controller) {
        this.setConnected(false);
        this.controller = null;
      }
      if (!controller.signal.aborted) {
        this.scheduleRetry();
      }
    }
  }

  private setConnected(value: boolean): void {
    if (this.connectedState() !== value) {
      this.runInZone(() => this.connectedState.set(value));
    }
  }
  private dispatch(event: ProjectChangeEvent): void {
    for (const subscriber of [...this.subscribers]) {
      if (subscriber.projectId && event.projectId !== subscriber.projectId) {
        continue;
      }
      this.runInZone(() => subscriber.onEvent(event));
    }
  }

  private notifyConnected(): void {
    for (const subscriber of [...this.subscribers]) {
      if (subscriber.onConnected) {
        this.runInZone(subscriber.onConnected);
      }
    }
  }

  private runInZone(callback: () => void): void {
    try {
      // `fetch` no está instrumentado por zone.js: se vuelve a la zona de
      // Angular para que las señales actualicen la vista de inmediato.
      this.zone.run(callback);
    } catch {
      // Un fallo de un componente no afecta a los demás ni al canal.
    }
  }
}
