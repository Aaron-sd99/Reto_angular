import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
describe('AppComponent', () => {
  it('presenta encabezado con marca Banco Pichincha, sin aviso técnico, y outlet', async () => {
    await TestBed.configureTestingModule({imports:[AppComponent],providers:[provideRouter([])]}).compileComponents();
    const fixture=TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Productos financieros');
    const logo = fixture.nativeElement.querySelector('img[alt="Banco Pichincha"]') as HTMLImageElement;
    expect(logo.src).toContain('banco-pichincha.svg');
    expect(fixture.nativeElement.textContent).not.toContain('Modo demostración local');
    expect(fixture.nativeElement.querySelector('router-outlet')).not.toBeNull();
  });
});
