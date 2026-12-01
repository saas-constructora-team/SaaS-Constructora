import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { InventorySnapshot } from './inventory.model';

/** Integration boundary. No HTTP routes or write operations exist until the API is agreed. */
@Injectable({ providedIn: 'root' })
export class InventoryService {
  load(_projectId: string): Observable<InventorySnapshot> {
    return of({ availability: 'unavailable' });
  }
}
