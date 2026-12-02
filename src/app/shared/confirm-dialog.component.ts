import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, ViewChild, input, output } from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog aria-labelledby="delete-title" aria-describedby="delete-description" (cancel)="onCancel($event)">
      <div class="dialog-body">
        <h2 id="delete-title">Eliminar producto</h2>
        <p id="delete-description">¿Estás seguro de eliminar el producto <strong>{{ productName() }}</strong>? Esta acción no se puede deshacer.</p>
        @if (error()) { <p class="message" role="alert">{{ error() }}</p> }
      </div>
      <div class="dialog-actions">
        <button type="button" class="btn btn-secondary" autofocus [disabled]="busy()" (click)="cancel.emit()">Cancelar</button>
        <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="confirm.emit()">{{ busy() ? 'Eliminando…' : 'Confirmar' }}</button>
      </div>
    </dialog>
  `,
  styles: [`
    dialog {border:0;border-radius:9px;width:min(470px, calc(100% - 32px));padding:0;color:var(--text);box-shadow:0 12px 60px #13263d55}
    dialog::backdrop {background:#15213899}
    .dialog-body {padding:28px 26px 22px}
    h2 {font-size:19px;margin:0 0 14px;color:var(--ink)}
    p {line-height:1.55;margin:0}
    .message {margin-top:16px}
    .dialog-actions {border-top:1px solid var(--line);display:grid;grid-template-columns:1fr 1fr;gap:13px;padding:20px 26px 26px}
    .dialog-actions .btn {padding-inline:12px}
  `]
})
export class ConfirmDialogComponent implements AfterViewInit {
  readonly productName = input.required<string>();
  readonly busy = input(false);
  readonly error = input('');
  readonly cancel = output<void>();
  readonly confirm = output<void>();
  @ViewChild('dialog', { static: true }) private dialog!: ElementRef<HTMLDialogElement>;
  ngAfterViewInit(): void {
    this.dialog.nativeElement.showModal();
  }
  onCancel(event: Event): void {
    event.preventDefault();
    if (!this.busy()) this.cancel.emit();
  }
}
