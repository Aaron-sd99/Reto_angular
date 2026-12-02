import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TimeoutError } from 'rxjs';
import { API_BASE_URL, AUTHOR_ID, getAuthorId } from '../core/api-config';
import { authorIdInterceptor } from '../core/author-id.interceptor';
import { ProductsService, ProductValidationError, describeError } from './products.service';
import { FinancialProduct } from './product.model';

const base = 'https://api.test.example';
const endpoint = base + '/bp/products';
const item: FinancialProduct = {id:'abc',name:'Tarjeta',description:'Descripción válida',logo:'https://logo.example/logo.png',date_release:'2030-01-01',date_revision:'2031-01-01'};
describe('ProductsService y authorIdInterceptor', () => {
  let service: ProductsService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({providers:[
      provideHttpClient(withInterceptors([authorIdInterceptor])),provideHttpClientTesting(),
      {provide:API_BASE_URL,useValue:base},{provide:AUTHOR_ID,useValue:'123456789'}
    ]});
    service = TestBed.inject(ProductsService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('GET, encabezado y normalización de fechas', () => {
    const next = jest.fn();
    service.list().subscribe(next);
    const req = http.expectOne(endpoint);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('authorId')).toBe('123456789');
    req.flush([{...item,date_release:'2030-01-01T00:00:00Z'}]);
    expect(next).toHaveBeenCalledWith([item]);
  });
  it('rechaza formatos inesperados', () => {
    const error = jest.fn();
    service.list().subscribe({error});
    http.expectOne(endpoint).flush({data:[item]});
    expect(error).toHaveBeenCalled();
    service.list().subscribe({error});
    http.expectOne(endpoint).flush([{id:'abc'}]);
    expect(error).toHaveBeenCalledTimes(2);
  });
  it('verifica ID como parámetro y requiere booleano', () => {
    const next = jest.fn(), error = jest.fn();
    service.verifyId('a&b').subscribe(next);
    const req = http.expectOne(r => r.url===endpoint+'/verification' && r.params.get('id')==='a&b');
    expect(req.request.method).toBe('GET');
    req.flush(true);
    expect(next).toHaveBeenCalledWith(true);
    service.verifyId('abc').subscribe({error});
    http.expectOne(r => r.url===endpoint+'/verification').flush('incorrecto');
    expect(error).toHaveBeenCalled();
  });
  it('carga un logo local y exige una URL interna segura como respuesta', () => {
    const next = jest.fn();
    service.uploadLogo('data:image/png;base64,AA==').subscribe(next);
    const req = http.expectOne(endpoint + '/logo');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({dataUrl:'data:image/png;base64,AA=='});
    req.flush({url:'/mock-api/bp/products/logo?id=12345678-1234-1234-1234-123456789012'});
    expect(next).toHaveBeenCalledWith('/mock-api/bp/products/logo?id=12345678-1234-1234-1234-123456789012');
  });
  it.each(['POST','PUT'] as const)('envía %s y el modelo completo', method => {
    const next = jest.fn();
    (method==='POST'?service.create(item):service.update(item)).subscribe(next);
    const req = http.expectOne(endpoint);
    expect(req.request.method).toBe(method);
    expect(req.request.body).toEqual(item);
    expect(req.request.headers.get('authorId')).toBe('123456789');
    req.flush([item]);
    expect(next).toHaveBeenCalled();
  });
  it('procesa HTTP 206 como errores de negocio', () => {
    const error=jest.fn();
    service.create(item).subscribe({error});
    http.expectOne(endpoint).flush({name:'No debe ser nulo',unknown:'ignorado'},{status:206,statusText:'Partial Content'});
    expect(error.mock.calls[0][0]).toBeInstanceOf(ProductValidationError);
    expect(error.mock.calls[0][0].fields).toEqual({name:'No debe ser nulo'});
    service.update(item).subscribe({error});
    http.expectOne(endpoint).flush(null,{status:206,statusText:'Partial Content'});
    expect(error.mock.calls[1][0].fields).toEqual({});
  });
  it('DELETE con query param y respuesta de texto', () => {
    const next=jest.fn();
    service.delete('abc').subscribe(next);
    const req = http.expectOne(endpoint+'?id=abc');
    expect(req.request.method).toBe('DELETE');
    expect(req.request.responseType).toBe('text');
    req.flush('Product successfully removed');
    expect(next).toHaveBeenCalled();
  });
  it('no envía authorId fuera de la API', () => {
    TestBed.inject(HttpClient).get('https://another.example').subscribe();
    const req=http.expectOne('https://another.example');
    expect(req.request.headers.has('authorId')).toBe(false);
    req.flush({});
  });
  it('genera un identificador constante de nueve dígitos', () => {
    const id=getAuthorId();
    expect(id).toMatch(/^\d{9}$/);
    expect(getAuthorId()).toBe(id);
  });
  it.each([0,400,401,403,404,409,500,504])('traduce HTTP %s a mensaje visual', status => {
    expect(describeError(new HttpErrorResponse({status}))).toBeTruthy();
  });
  it('describe validación, tiempo de espera y errores desconocidos', () => {
    expect(describeError(new ProductValidationError({}))).toContain('rechazó');
    expect(describeError(new TimeoutError())).toContain('tardó');
    expect(describeError(new Error('x'))).toContain('completar');
  });
});
