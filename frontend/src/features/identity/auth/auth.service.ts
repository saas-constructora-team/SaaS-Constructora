import { safeHttpError } from '@shared/api/api-error';
import { inject, Injectable, signal } from '@angular/core';
import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import {
  ForgotPasswordRequest,
  GoogleAuthRequest,
  GoogleAuthResponse,
  LoginRequest,
  LoginResponse,
  MessageResponse,
  RegisterTenantRequest,
  RegisterTenantResponse,
  ResetPasswordRequest,
  TenantOption
} from '@contracts/session';

import { AcceptInvitationRequest } from './invitation.model';
import { SKIP_AUTH } from '@shared/api/auth.interceptor';

const SESSION_KEY = 'constructora.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/auth';

  /** Sesión activa (o null si no hay sesión abierta). */
  readonly session = signal<LoginResponse | null>(loadSession());

  login(req: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, req).pipe(tap(res => this.openSession(res)));
  }

  /** HU-01: crea la empresa (tenant) y su usuario administrador. Responde 201. */
  register(req: RegisterTenantRequest): Observable<RegisterTenantResponse> {
    return this.http
      .post<RegisterTenantResponse>(`${this.apiUrl}/register`, req)
      .pipe(tap(res => this.openSession(res)));
  }

  /** HU-01: 200 si la cuenta ya existía, 201 si se creó en esta petición. */
  google(req: GoogleAuthRequest): Observable<GoogleAuthResponse> {
    return this.http.post<GoogleAuthResponse>(`${this.apiUrl}/google`, req).pipe(tap(res => this.openSession(res)));
  }

  /** HU-13: responde 200 siempre, exista o no el email (anti user-enumeration). */
  forgotPassword(req: ForgotPasswordRequest): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.apiUrl}/forgot-password`, req);
  }

  resetPassword(req: ResetPasswordRequest): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.apiUrl}/reset-password`, req);
  }

  acceptInvitation(request: AcceptInvitationRequest): Observable<LoginResponse> {
    const previousSession = this.session();
    return this.http
      .post<LoginResponse>('/api/auth/invitations/accept', request, { context: new HttpContext().set(SKIP_AUTH, true) })
      .pipe(
        tap(response => {
          // Do not replace a newer session if the user changed accounts while waiting.
          if (this.session() !== previousSession) throw new Error('Session changed during acceptance');
          this.openSession(response);
        })
      );
  }

  /** Empresas donde la cuenta tiene membresía activa (selector de tenant). */
  listTenants(): Observable<TenantOption[]> {
    return this.http.get<TenantOption[]>('/api/account/tenants');
  }

  /** Emite un JWT para otra empresa y actualiza la sesión activa. */
  switchTenant(tenantId: string): Observable<LoginResponse> {
    const previousSession = this.session();
    return this.http.post<LoginResponse>('/api/auth/switch-tenant', { tenantId }).pipe(
      tap(response => {
        if (this.session() !== previousSession) throw new Error('Session changed during tenant switch');
        this.openSession(response);
      })
    );
  }

  logout(): void {
    localStorage.removeItem(SESSION_KEY);
    this.session.set(null);
  }

  patchSessionUser(patch: Partial<LoginResponse['user']>): void {
    const current = this.session();
    if (!current) return;
    const next: LoginResponse = { ...current, user: { ...current.user, ...patch } };
    localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    this.session.set(next);
  }

  private openSession(res: LoginResponse | GoogleAuthResponse | RegisterTenantResponse): void {
    const session: LoginResponse = {
      accessToken: res.accessToken,
      tokenType: res.tokenType,
      expiresInSeconds: res.expiresInSeconds,
      user: res.user
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    this.session.set(session);
  }
}

function loadSession(): LoginResponse | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as LoginResponse) : null;
  } catch {
    return null;
  }
}

/**
 * Traduce una respuesta HTTP fallosa del backend a un mensaje claro para la
 * persona usuaria (400, 401, 403, 404, 409 y fallos de conexión).
 */
export function authErrorMessage(error: HttpErrorResponse): string {
  return safeHttpError(error);
}
