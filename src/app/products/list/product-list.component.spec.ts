import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { ProductsService } from '../products.service';
import { ProductListComponent } from './product-list.component';
import { FinancialProduct } from '../product.model';

const data: FinancialProduct[] = Array.from({length: 12}, (_,n) => ({
  id:'prod'+n, name:n===0?'Crédito especial':'Producto '+n,description:'Descripción del producto '+n,
  logo:'logo.png',date_release:'2030-01-01',date_revision:'2031-01-01'
}));
describe('Listado de productos', () => {
  let fixture: ComponentFixture<ProductListComponent>;
  let component: ProductListComponent;
  let service: {list: jest.Mock; delete: jest.Mock};
  const route = {snapshot:{queryParamMap:convertToParamMap({result:'created'})}};
  beforeEach(async () => {
    service={ list:jest.fn().mockReturnValue(of(data)), delete:jest.fn().mockReturnValue(of(undefined)) };
    await TestBed.configureTestingModule({imports:[ProductListComponent],providers:[
      provideRouter([]),{provide:ActivatedRoute,useValue:route},{provide:ProductsService,useValue:service}
    ]}).compileComponents();
    fixture=TestBed.createComponent(ProductListComponent);component=fixture.componentInstance;fixture.detectChanges();
  });
  it('carga, renderiza cinco filas y muestra notificación inicial', () => {
    expect(component.loading()).toBe(false);
    expect(component.products().length).toBe(12);
    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(5);
    expect(component.notice()).toContain('registrado');
  });
  it('filtra y vuelve a página uno', () => {
    component.navigatePage(1);
    expect(component.visible()[0].id).toBe('prod5');
    component.setSearch('CREDITO');
    expect(component.visible()).toEqual([data[0]]);
    expect(component.page()).toBe(1);
    component.setSearch('no existe');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No se encontraron coincidencias');
    component.setSearch('');
    expect(component.filtered().length).toBe(12);
  });
  it('limita a 5, 10 y 20 y pagina sin sobrepasar el rango', () => {
    component.setPageSize('10');expect(component.visible().length).toBe(10);
    component.navigatePage(1);expect(component.visible().length).toBe(2);
    component.navigatePage(1);expect(component.page()).toBe(2);
    component.setPageSize('20');expect(component.visible().length).toBe(12);
    component.setPageSize('13');expect(component.pageSize()).toBe(20);
    component.setPageSize('5');expect(component.visible().length).toBe(5);
    component.navigatePage(-1);expect(component.page()).toBe(1);
  });
  it('visualiza skeleton, error y reintento', () => {
    const pending = new Subject<FinancialProduct[]>();
    service.list.mockReturnValueOnce(pending);
    component.load();fixture.detectChanges();
    expect(component.loading()).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('.skeleton-row')).toHaveLength(5);
    pending.error(new HttpErrorResponse({status:504}));
    fixture.detectChanges();
    expect(component.loadError()).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Reintentar');
    component.load();expect(component.products().length).toBe(12);
  });
  it('soporta catálogo vacío y fallback de imagen', () => {
    component.markImageFailed('prod0');fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.fallback').textContent).toBe('CE');
    service.list.mockReturnValueOnce(of([]));component.load();fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No hay productos registrados');
  });
  it('abre y cierra el menú contextual', () => {
    const button=fixture.nativeElement.querySelector('.menu-trigger') as HTMLButtonElement;
    button.click();fixture.detectChanges();
    expect(component.openMenuId()).toBe('prod0');
    button.click();expect(component.openMenuId()).toBeNull();
    button.click();component.onOutsideClick(new MouseEvent('click'));
    expect(component.openMenuId()).toBeNull();
    button.click();component.closeMenu();expect(component.openMenuId()).toBeNull();
  });
  it('cancelar no hace DELETE; confirmar actualiza y recarga', () => {
    component.askDelete(data[0]);component.cancelDelete();
    expect(service.delete).not.toHaveBeenCalled();
    component.askDelete(data[0]);
    service.list.mockReturnValueOnce(of(data.slice(1)));
    component.confirmDelete();
    expect(service.delete).toHaveBeenCalledWith('prod0');
    expect(component.selected()).toBeNull();
    expect(component.products().length).toBe(11);
    expect(component.notice()).toContain('eliminado');
  });
  it('evita operaciones duplicadas y conserva producto al fallar DELETE', () => {
    const pending=new Subject<void>();
    service.delete.mockReturnValueOnce(pending);
    component.confirmDelete();expect(service.delete).not.toHaveBeenCalled();
    component.askDelete(data[0]);component.confirmDelete();component.confirmDelete();component.cancelDelete();
    expect(service.delete).toHaveBeenCalledTimes(1);expect(component.selected()).not.toBeNull();
    pending.error(new HttpErrorResponse({status:404}));
    expect(component.deleting()).toBe(false);
    expect(component.deleteError()).toContain('no está disponible');
    expect(component.products().length).toBe(12);
  });
});
