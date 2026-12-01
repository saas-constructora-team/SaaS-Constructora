import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { InventoryService } from './inventory.service';

describe('InventoryService without a backend', () => {
  it('reports unavailable without issuing any HTTP request or returning fake data', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    TestBed.inject(InventoryService).load('b13fa5fa-5d7a-4df7-84ca-a3c40248eb0c').subscribe(result => {
      expect(result).toEqual({ availability: 'unavailable' });
    });
    TestBed.inject(HttpTestingController).expectNone(() => true);
    TestBed.inject(HttpTestingController).verify();
  });
});
