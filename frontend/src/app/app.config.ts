import { ApplicationConfig, inject, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { AuthService } from '@features/identity';
import { AUTH_ACCESS_TOKEN } from '@shared/api/auth-token.port';
import { authInterceptor } from '@shared/api/auth.interceptor';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(withInterceptors([authInterceptor])),
    {
      provide: AUTH_ACCESS_TOKEN,
      useFactory: () => {
        const auth = inject(AuthService);
        return () => auth.session()?.accessToken ?? null;
      }
    }
  ]
};
