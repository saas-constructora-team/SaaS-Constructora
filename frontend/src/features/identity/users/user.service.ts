import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { UserDirectoryRecord } from './user.model';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/users';

  /** Lista los usuarios de la empresa del token. Solo ADMIN (el backend responde 403 al resto). */
  list(): Observable<UserDirectoryRecord[]> {
    return this.http.get<UserDirectoryRecord[]>(this.apiUrl);
  }
  enablePermissions(userId: string): Observable<UserDirectoryRecord> {
    return this.http.post<UserDirectoryRecord>(`${this.apiUrl}/${encodeURIComponent(userId)}/permissions/enable`, null);
  }

  disablePermissions(userId: string): Observable<UserDirectoryRecord> {
    return this.http.post<UserDirectoryRecord>(
      `${this.apiUrl}/${encodeURIComponent(userId)}/permissions/disable`,
      null
    );
  }

  enablePersonnelCreation(userId: string): Observable<UserDirectoryRecord> {
    return this.http.post<UserDirectoryRecord>(
      `${this.apiUrl}/${encodeURIComponent(userId)}/personnel-creation/enable`,
      null
    );
  }

  disablePersonnelCreation(userId: string): Observable<UserDirectoryRecord> {
    return this.http.post<UserDirectoryRecord>(
      `${this.apiUrl}/${encodeURIComponent(userId)}/personnel-creation/disable`,
      null
    );
  }

  enableAssignmentCandidatesView(userId: string): Observable<UserDirectoryRecord> {
    return this.http.post<UserDirectoryRecord>(
      `${this.apiUrl}/${encodeURIComponent(userId)}/assignment-candidates-view/enable`,
      null
    );
  }

  disableAssignmentCandidatesView(userId: string): Observable<UserDirectoryRecord> {
    return this.http.post<UserDirectoryRecord>(
      `${this.apiUrl}/${encodeURIComponent(userId)}/assignment-candidates-view/disable`,
      null
    );
  }

  enableTaskCreation(userId: string): Observable<UserDirectoryRecord> {
    return this.http.post<UserDirectoryRecord>(
      `${this.apiUrl}/${encodeURIComponent(userId)}/task-creation/enable`,
      null
    );
  }

  disableTaskCreation(userId: string): Observable<UserDirectoryRecord> {
    return this.http.post<UserDirectoryRecord>(
      `${this.apiUrl}/${encodeURIComponent(userId)}/task-creation/disable`,
      null
    );
  }

  enableSiteLogManagement(userId: string): Observable<UserDirectoryRecord> {
    return this.http.post<UserDirectoryRecord>(
      `${this.apiUrl}/${encodeURIComponent(userId)}/site-log-management/enable`,
      null
    );
  }

  disableSiteLogManagement(userId: string): Observable<UserDirectoryRecord> {
    return this.http.post<UserDirectoryRecord>(
      `${this.apiUrl}/${encodeURIComponent(userId)}/site-log-management/disable`,
      null
    );
  }
}
