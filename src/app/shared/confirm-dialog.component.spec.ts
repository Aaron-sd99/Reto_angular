import { TestBed } from '@angular/core/testing';
import { ConfirmDialogComponent } from './confirm-dialog.component';

describe('ConfirmDialogComponent', () => {
  beforeEach(async () => {
    Object.defineProperty(HTMLDialogElement.prototype,'showModal',{configurable:true,value:jest.fn()});
    await TestBed.configureTestingModule({imports:[ConfirmDialogComponent]}).compileComponents();
  });
  it('abre modal, emite cancelar y confirmar, bloquea Escape mientras está ocupado', () => {
    const fixture=TestBed.createComponent(ConfirmDialogComponent);
    fixture.componentRef.setInput('productName','Tarjeta');
    const cancel=jest.fn(),confirm=jest.fn();
    fixture.componentInstance.cancel.subscribe(cancel);
    fixture.componentInstance.confirm.subscribe(confirm);
    fixture.detectChanges();
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Tarjeta');
    const buttons=fixture.nativeElement.querySelectorAll('button');
    buttons[0].click();buttons[1].click();
    expect(cancel).toHaveBeenCalledTimes(1);expect(confirm).toHaveBeenCalledTimes(1);
    const event=new Event('cancel',{cancelable:true});
    fixture.componentInstance.onCancel(event);
    expect(event.defaultPrevented).toBe(true);expect(cancel).toHaveBeenCalledTimes(2);
    fixture.componentRef.setInput('busy',true);
    fixture.componentRef.setInput('error','No disponible');
    fixture.detectChanges();
    fixture.componentInstance.onCancel(new Event('cancel'));
    expect(cancel).toHaveBeenCalledTimes(2);
    expect(buttons[1].disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('No disponible');
  });
});
