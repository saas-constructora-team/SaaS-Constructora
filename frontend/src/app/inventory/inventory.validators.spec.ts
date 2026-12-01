import { FormControl } from '@angular/forms';
import { finiteNumber, notBlank, purchaseDate } from './inventory.validators';

describe('Inventory draft validators', () => {
  it('requires actual finite positive quantities', () => {
    for (const value of [null, '', '2', 'wrong', NaN, Infinity, -Infinity, 0, -1]) {
      expect(new FormControl(value, finiteNumber()).invalid).withContext(String(value)).toBeTrue();
    }
    expect(new FormControl(1.25, finiteNumber()).valid).toBeTrue();
  });
  it('accepts zero prices but rejects negative or nonnumeric prices', () => {
    expect(new FormControl(0, finiteNumber(true)).valid).toBeTrue();
    expect(new FormControl(12.50, finiteNumber(true)).valid).toBeTrue();
    for (const value of [-1, NaN, Infinity, '12.50']) {
      expect(new FormControl(value, finiteNumber(true)).invalid).toBeTrue();
    }
  });
  it('rejects blank descriptions and invalid calendar dates', () => {
    expect(new FormControl('  ', notBlank).invalid).toBeTrue();
    expect(new FormControl('Cemento', notBlank).valid).toBeTrue();
    for (const date of ['', '2026-02-30', '2026-13-01', '30/11/2026']) {
      expect(new FormControl(date, purchaseDate).invalid).toBeTrue();
    }
    expect(new FormControl('2028-02-29', purchaseDate).valid).toBeTrue();
  });
});
