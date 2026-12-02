import { FormControl, FormGroup } from '@angular/forms';
import { firstValueFrom, Observable, of, throwError } from 'rxjs';
import { dateOnly, displayDate, filterProducts, initials, nextYear, todayISO } from './product-utils';
import { logoUrlValidator, normalizeLogoUrl, productIdValidator, releaseDateValidator, revisionValidator, safeTextLength, trimmedLength, uniqueIdValidator } from './product-validators';
import type { FinancialProduct } from './product.model';

const sample: FinancialProduct = {
  id: 'abc123', name: 'Crédito Personal', description: 'Financiación individual',
  logo: 'https://example.org/logo.png', date_release: '2030-01-10', date_revision: '2031-01-10'
};
describe('Utilidades de productos', () => {
  it('conserva el día de una fecha ISO sin desplazarlo por zona horaria', () => {
    expect(dateOnly('2026-12-01T00:00:00.000+00:00')).toBe('2026-12-01');
    expect(displayDate('2026-12-01T00:00:00Z')).toBe('01/12/2026');
    expect(displayDate('invalid')).toBe('—');
  });
  it.each(['', '2026-02-29', '2026-13-01', '2026-00-01', '2026-01-00', '0001-01-01', '2026-04-31'])('rechaza el día inválido %s', value => expect(dateOnly(value)).toBe(''));
  it('calcula un año calendario y ajusta el 29 de febrero', () => {
    expect(nextYear('2028-02-29')).toBe('2029-02-28');
    expect(nextYear('2026-12-01')).toBe('2027-12-01');
    expect(nextYear('')).toBe('');
    expect(nextYear('9999-12-31')).toBe('');
    expect(todayISO(new Date(2026, 0, 2))).toBe('2026-01-02');
  });
  it('busca por nombre, descripción e ID tolerando mayúsculas, espacios y acentos', () => {
    expect(filterProducts([sample], ' CREDITO ')).toEqual([sample]);
    expect(filterProducts([sample], 'financiacion')).toEqual([sample]);
    expect(filterProducts([sample], 'ABC123')).toEqual([sample]);
    expect(filterProducts([sample], 'otro')).toEqual([]);
    expect(filterProducts([sample], '')).toEqual([sample]);
  });
  it('genera iniciales de respaldo', () => {
    expect(initials('  Crédito Personal nuevo ')).toBe('CP');
    expect(initials('Ahorro')).toBe('A');
    expect(initials(' ')).toBe('PF');
  });
});
describe('Validadores', () => {
  it.each([[3,10],[5,100],[10,200]])('valida requerido, mínimo %d, máximo %d', (min,max) => {
    const validate = trimmedLength(min,max);
    expect(validate(new FormControl(' '))).toEqual({required:true});
    expect(validate(new FormControl('x'.repeat(min-1)))).toHaveProperty('minlength');
    expect(validate(new FormControl('x'.repeat(max+1)))).toHaveProperty('maxlength');
    expect(validate(new FormControl('x'.repeat(min)))).toBeNull();
    expect(validate(new FormControl('x'.repeat(max)))).toBeNull();
    expect(validate(new FormControl(null))).toEqual({required:true});
  });
  it('restringe formato de ID, caracteres de control y protocolos inseguros', () => {
    expect(productIdValidator(new FormControl('cta-ah'))).toBeNull();
    expect(productIdValidator(new FormControl("abc'--"))).toEqual({invalidId:true});
    expect(productIdValidator(new FormControl('ABC'))).toEqual({invalidId:true});
    expect(safeTextLength(5,100)(new FormControl('Texto válido'))).toBeNull();
    expect(safeTextLength(5,100)(new FormControl('<script>alert(1)</script>'))).toEqual({unsafeCharacters:true});
    expect(safeTextLength(5,100)(new FormControl("''''''''''"))).toEqual({meaninglessText:true});
    expect(safeTextLength(5,100)(new FormControl("Nombre'''"))).toEqual({meaninglessText:true});
    expect(logoUrlValidator(new FormControl('/product-icon.svg'))).toBeNull();
    expect(logoUrlValidator(new FormControl('https://example.org/logo.svg'))).toBeNull();
    expect(logoUrlValidator(new FormControl('javascript:alert(1)'))).toEqual({invalidLogo:true});
    expect(logoUrlValidator(new FormControl('http://example.org/logo.svg'))).toEqual({invalidLogo:true});
    expect(logoUrlValidator(new FormControl('https://www.bing.com/images/search?q=gato'))).toEqual({invalidLogo:true});
    const bingResult = 'https://www.bing.com/images/search?mediaurl=https%3A%2F%2Fanimapedia.org%2Fwp-content%2Fuploads%2F2018%2F07%2Fgato-domestico-768x512.jpg';
    expect(normalizeLogoUrl(bingResult)).toBe('https://animapedia.org/wp-content/uploads/2018/07/gato-domestico-768x512.jpg');
    expect(logoUrlValidator(new FormControl(bingResult))).toBeNull();
    expect(logoUrlValidator(new FormControl('C:\\Users\\Aaron\\Downloads\\foto.jpg'))).toEqual({localFilePath:true});
  });
  it('valida liberación, incluidas fechas inexistentes y pasadas', () => {
    expect(releaseDateValidator(new FormControl(''))).toEqual({required:true});
    expect(releaseDateValidator(new FormControl('2030-02-30'))).toEqual({invalidDate:true});
    expect(releaseDateValidator(new FormControl('2000-01-01'))).toEqual({pastDate:true});
    expect(releaseDateValidator(new FormControl(todayISO()))).toBeNull();
    expect(releaseDateValidator(new FormControl(nextYear(todayISO())))).toBeNull();
  });
  it('valida relación entre fechas', () => {
    const group = new FormGroup({date_release:new FormControl('2028-02-29'),date_revision:new FormControl('2029-02-28')});
    expect(revisionValidator(group)).toBeNull();
    group.controls.date_revision.setValue('2029-03-01');
    expect(revisionValidator(group)).toEqual({invalidRevision:true});
    group.controls.date_release.setValue('');
    expect(revisionValidator(group)).toBeNull();
  });
  it('consulta disponibilidad y falla de forma segura', async () => {
    const service = {verifyId:jest.fn().mockReturnValueOnce(of(true)).mockReturnValueOnce(of(false)).mockReturnValueOnce(throwError(() => new Error('network')))};
    const validate = uniqueIdValidator(service,0);
    const control = new FormControl(' abc123 ');
    expect(await firstValueFrom(validate(control) as Observable<unknown>)).toEqual({idTaken:true});
    expect(service.verifyId).toHaveBeenCalledWith('abc123');
    expect(await firstValueFrom(validate(control) as Observable<unknown>)).toBeNull();
    expect(await firstValueFrom(validate(control) as Observable<unknown>)).toEqual({verificationUnavailable:true});
    expect(await firstValueFrom(validate(new FormControl('')) as Observable<unknown>)).toBeNull();
  });
});
