import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FinancialProduct, ProductField } from '../product.model';
import { nextYear, todayISO } from '../product-utils';
import { logoUrlValidator, normalizeLogoUrl, productIdValidator, releaseDateValidator, revisionValidator, safeTextLength, uniqueIdValidator } from '../product-validators';
import { ProductValidationError, ProductsService, describeError } from '../products.service';
import { environment } from '../../../environments/environment';

const EMPTY_PRODUCT: FinancialProduct = { id: '', name: '', description: '', logo: '', date_release: '', date_revision: '' };

@Component({
  selector: 'app-product-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './product-form.component.html',
  styleUrl: './product-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProductFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly service = inject(ProductsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly editId = signal<string | null>(null);
  readonly editing = computed(() => this.editId() !== null);
  readonly loading = signal(false);
  readonly loadError = signal('');
  readonly saving = signal(false);
  readonly uploadingLogo = signal(false);
  readonly logoUploadError = signal('');
  readonly localUploadsEnabled = environment.demo;
  readonly submitted = signal(false);
  readonly submitError = signal('');
  readonly serverErrors = signal<Partial<Record<ProductField, string>>>({});
  readonly minimumDate = todayISO();
  private original: FinancialProduct = { ...EMPTY_PRODUCT };

  readonly form = this.fb.group({
    id: ['', [productIdValidator]],
    name: ['', [safeTextLength(5, 100)]],
    description: ['', [safeTextLength(10, 200)]],
    logo: ['', [logoUrlValidator]],
    date_release: ['', [releaseDateValidator]],
    date_revision: [{ value: '', disabled: true }]
  }, { validators: revisionValidator });

  ngOnInit(): void {
    this.editId.set(this.route.snapshot.paramMap.get('id'));
    this.form.statusChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.cdr.markForCheck());
    this.form.controls.date_release.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(date => {
      this.form.controls.date_revision.setValue(nextYear(date), { emitEvent: false });
    });
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.serverErrors.set({});
      this.submitError.set('');
      this.logoUploadError.set('');
    });
    if (this.editing()) {
      this.form.controls.id.disable();
      this.loadProduct();
    } else {
      this.form.controls.id.addAsyncValidators(uniqueIdValidator(this.service));
      this.form.controls.id.updateValueAndValidity();
    }
  }

  loadProduct(): void {
    const id = this.editId();
    if (!id) return;
    this.loading.set(true);
    this.loadError.set('');
    this.service.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: products => {
        const product = products.find(p => p.id === id);
        if (!product) {
          this.loadError.set('No se encontró el producto solicitado.');
        } else {
          this.original = { ...product };
          this.form.reset(this.original, { emitEvent: false });
          this.form.controls.date_revision.setValue(nextYear(product.date_release), { emitEvent: false });
        }
        this.loading.set(false);
      },
      error: error => {
        this.loadError.set(describeError(error));
        this.loading.set(false);
      }
    });
  }

  reset(): void {
    if (this.saving()) return;
    this.submitted.set(false);
    this.submitError.set('');
    this.serverErrors.set({});
    this.logoUploadError.set('');
    this.form.reset(this.original);
    this.form.controls.date_revision.setValue(nextYear(this.original.date_release), { emitEvent: false });
  }

  retryVerification(): void { this.form.controls.id.updateValueAndValidity(); }

  normalizeLogo(): void {
    const control = this.form.controls.logo;
    const normalized = normalizeLogoUrl(control.value);
    if (normalized !== control.value) control.setValue(normalized);
  }

  uploadLogo(file: File | undefined, input: HTMLInputElement): void {
    input.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 1_500_000) {
      this.logoUploadError.set('Selecciona una imagen PNG, JPEG o WebP de hasta 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    this.uploadingLogo.set(true); this.logoUploadError.set('');
    reader.onerror = () => { this.uploadingLogo.set(false); this.logoUploadError.set('No se pudo leer la imagen seleccionada.'); };
    reader.onload = () => {
      if (typeof reader.result !== 'string') { this.uploadingLogo.set(false); this.logoUploadError.set('No se pudo procesar la imagen seleccionada.'); return; }
      this.service.uploadLogo(reader.result).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: url => { this.form.controls.logo.setValue(url); this.form.controls.logo.markAsTouched(); this.uploadingLogo.set(false); },
        error: () => { this.uploadingLogo.set(false); this.logoUploadError.set('No se pudo cargar la imagen. Inténtalo otra vez.'); }
      });
    };
    reader.readAsDataURL(file);
  }

  fieldError(field: ProductField): string {
    const control = this.form.controls[field];
    const serverError = this.serverErrors()[field];
    if (serverError) return serverError;
    if (field === 'logo' && this.logoUploadError()) return this.logoUploadError();
    if (!control.touched && !this.submitted()) return '';
    if (field === 'date_revision' && this.form.hasError('invalidRevision')) return 'La fecha debe ser un año posterior a la liberación.';
    const errors = control.errors;
    if (!errors) return '';
    if (errors['required']) return 'Este campo es requerido.';
    if (errors['idTaken']) return 'El ID ya existe. Ingresa uno diferente.';
    if (errors['verificationUnavailable']) return 'No fue posible verificar el ID.';
    if (errors['minlength']) return 'Ingresa al menos ' + errors['minlength'].requiredLength + ' caracteres.';
    if (errors['maxlength']) return 'Ingresa máximo ' + errors['maxlength'].requiredLength + ' caracteres.';
    if (errors['invalidId']) return 'Usa minúsculas, números y guiones; empieza y termina con letra o número.';
    if (errors['unsafeCharacters']) return 'El texto contiene caracteres no permitidos.';
    if (errors['meaninglessText']) return 'Ingresa texto significativo; evita símbolos repetidos.';
    if (errors['localFilePath']) return 'No pegues rutas C:\\; usa “Seleccionar imagen local” para elegir el archivo.';
    if (errors['invalidLogo']) return 'Usa una ruta local válida o una URL HTTPS.';
    if (errors['pastDate']) return 'La fecha debe ser igual o posterior a hoy.';
    if (errors['invalidDate']) return 'Ingresa una fecha válida.';
    return 'El valor ingresado no es válido.';
  }

  submit(): void {
    if (this.saving() || this.loading() || this.loadError()) return;
    this.submitted.set(true);
    this.form.markAllAsTouched();
    this.form.controls.date_release.updateValueAndValidity({ emitEvent: false });
    if (this.form.invalid || this.form.pending) return;
    const raw = this.form.getRawValue();
    const product: FinancialProduct = {
      id: raw.id.trim(),
      name: raw.name.trim(),
      description: raw.description.trim(),
      logo: normalizeLogoUrl(raw.logo),
      date_release: raw.date_release,
      date_revision: raw.date_revision
    };
    this.submitError.set('');
    this.serverErrors.set({});
    this.saving.set(true);
    const operation = this.editing() ? this.service.update(product) : this.service.create(product);
    operation.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        void this.router.navigate(['/products'], { queryParams: { result: this.editing() ? 'updated' : 'created' } });
      },
      error: error => {
        if (error instanceof ProductValidationError) this.serverErrors.set(error.fields);
        this.submitError.set(describeError(error));
        this.saving.set(false);
      }
    });
  }
}
