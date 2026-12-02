import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { ProductFormComponent } from './product-form.component';
import { ProductsService, ProductValidationError } from '../products.service';
import { nextYear, todayISO } from '../product-utils';
import { FinancialProduct } from '../product.model';

const release = todayISO();
const item: FinancialProduct = {
  id:'prod1',name:'Tarjeta financiera',description:'Descripción del producto financiero',logo:'https://example.org/logo.jpg',
  date_release:release,date_revision:nextYear(release)
};
describe('Formulario de productos', () => {
  let fixture: ComponentFixture<ProductFormComponent>;
  let component: ProductFormComponent;
  let service: {list:jest.Mock;verifyId:jest.Mock;create:jest.Mock;update:jest.Mock};
  let nav: jest.SpyInstance;
  let route: {snapshot:{paramMap:ReturnType<typeof convertToParamMap>}};
  beforeEach(async () => {
    route={snapshot:{paramMap:convertToParamMap({})}};
    service={
      list:jest.fn().mockReturnValue(of([item])),verifyId:jest.fn().mockReturnValue(of(false)),
      create:jest.fn().mockReturnValue(of(undefined)),update:jest.fn().mockReturnValue(of(undefined))
    };
    await TestBed.configureTestingModule({imports:[ProductFormComponent],providers:[
      provideRouter([]),{provide:ActivatedRoute,useValue:route},{provide:ProductsService,useValue:service}
    ]}).compileComponents();
    nav=jest.spyOn(TestBed.inject(Router),'navigate').mockResolvedValue(true);
  });
  function init(editId?:string) {
    route.snapshot.paramMap=convertToParamMap(editId?{id:editId}:{});
    fixture=TestBed.createComponent(ProductFormComponent);component=fixture.componentInstance;fixture.detectChanges();
  }
  function fill() {
    component.form.controls.id.setValue(item.id);
    component.form.controls.name.setValue(item.name);
    component.form.controls.description.setValue(item.description);
    component.form.controls.logo.setValue(item.logo);
    component.form.controls.date_release.setValue(item.date_release);
    tick(300);
  }
  it('valida requeridos y no envía formulario vacío', () => {
    init();component.submit();fixture.detectChanges();
    expect(component.fieldError('id')).toContain('requerido');
    expect(component.fieldError('name')).toContain('requerido');
    expect(component.fieldError('logo')).toContain('requerido');
    expect(service.create).not.toHaveBeenCalled();
  });
  it('crea, calcula revisión, incluye campo deshabilitado y navega', fakeAsync(() => {
    init();fill();
    expect(component.form.controls.date_revision.disabled).toBe(true);
    expect(component.form.getRawValue().date_revision).toBe(item.date_revision);
    expect(component.form.valid).toBe(true);
    component.submit();
    expect(service.create).toHaveBeenCalledWith(item);
    expect(nav).toHaveBeenCalledWith(['/products'],{queryParams:{result:'created'}});
    expect(component.saving()).toBe(false);
  }));
  it('verifica duplicados, bloqueo por fallo y reintento de verificación', fakeAsync(() => {
    init();
    service.verifyId.mockReturnValueOnce(of(true));
    component.form.controls.id.setValue('prod1');
    component.form.controls.id.markAsTouched();
    tick(300);
    expect(component.fieldError('id')).toContain('ya existe');
    service.verifyId.mockReturnValueOnce(throwError(()=>new Error('red')));
    component.form.controls.id.setValue('prod2');tick(300);
    expect(component.fieldError('id')).toContain('verificar');
    component.retryVerification();tick(300);
    expect(component.fieldError('id')).toBe('');
  }));
  it('muestra límites y fecha pasada, reinicia controles y estados', fakeAsync(() => {
    init();
    component.form.controls.id.setValue('a');
    component.form.controls.name.setValue('a'.repeat(101));
    component.form.controls.date_release.setValue('2001-01-01');
    component.submit();
    expect(component.fieldError('id')).toContain('al menos 3');
    expect(component.fieldError('name')).toContain('máximo 100');
    expect(component.fieldError('date_release')).toContain('posterior');
    component.form.controls.date_release.setValue('2030-02-31');
    expect(component.fieldError('date_release')).toContain('válida');
    component.reset();
    expect(component.form.getRawValue().id).toBe('');
    expect(component.fieldError('id')).toBe('');
    expect(component.submitted()).toBe(false);
  }));
  it('propaga validaciones HTTP 206 a los campos y permite corregir', fakeAsync(() => {
    init();fill();
    service.create.mockReturnValueOnce(throwError(()=>new ProductValidationError({name:'Nombre duplicado'})));
    component.submit();
    expect(component.fieldError('name')).toBe('Nombre duplicado');
    expect(component.submitError()).toContain('rechazó');
    component.form.controls.name.setValue('Nombre diferente');
    expect(component.submitError()).toBe('');
    expect(component.fieldError('name')).toBe('');
  }));
  it('bloquea envío y reinicio durante una escritura pendiente', fakeAsync(() => {
    init();fill();
    const pending=new Subject<void>();service.create.mockReturnValueOnce(pending);
    component.submit();component.submit();component.reset();
    expect(service.create).toHaveBeenCalledTimes(1);
    expect(component.form.getRawValue().id).toBe(item.id);
    pending.error(new HttpErrorResponse({status:500}));
    expect(component.saving()).toBe(false);
    expect(component.submitError()).toBeTruthy();
  }));
  it('edita con ID deshabilitado, restaura datos y no verifica su propio ID', () => {
    init(item.id);
    expect(component.form.controls.id.disabled).toBe(true);
    expect(component.form.getRawValue()).toEqual(item);
    component.form.controls.name.setValue('Nombre actualizado');
    component.reset();expect(component.form.getRawValue().name).toBe(item.name);
    component.form.controls.name.setValue('Nombre actualizado');
    component.submit();
    expect(service.update).toHaveBeenCalledWith({...item,name:'Nombre actualizado'});
    expect(service.verifyId).not.toHaveBeenCalled();
    expect(nav).toHaveBeenCalledWith(['/products'],{queryParams:{result:'updated'}});
  });
  it('muestra producto inexistente, error de carga y reintento', () => {
    service.list.mockReturnValueOnce(of([]));
    init('missing');expect(component.loadError()).toContain('encontró');
    component.submit();expect(service.update).not.toHaveBeenCalled();
    service.list.mockReturnValueOnce(throwError(()=>new HttpErrorResponse({status:503})));
    component.loadProduct();expect(component.loadError()).toContain('servicio');
    service.list.mockReturnValueOnce(of([{...item,id:'missing'}]));
    component.loadProduct();expect(component.loadError()).toBe('');
  });
});
