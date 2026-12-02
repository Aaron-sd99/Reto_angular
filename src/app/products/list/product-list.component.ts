import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FinancialProduct } from '../product.model';
import { displayDate, filterProducts, initials } from '../product-utils';
import { describeError, ProductsService } from '../products.service';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog.component';

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [RouterLink, ConfirmDialogComponent],
  templateUrl: './product-list.component.html',
  styleUrl: './product-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProductListComponent implements OnInit {
  private readonly service = inject(ProductsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);

  readonly products = signal<FinancialProduct[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly notice = signal('');
  readonly search = signal('');
  readonly pageSize = signal(5);
  readonly page = signal(1);
  readonly filtered = computed(() => filterProducts(this.products(), this.search()));
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize())));
  readonly visible = computed(() => this.filtered().slice((this.page() - 1) * this.pageSize(), this.page() * this.pageSize()));
  readonly openMenuId = signal<string | null>(null);
  readonly menuPosition = signal({ top: 0, left: 0 });
  readonly selected = signal<FinancialProduct | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal('');
  readonly imageFailures = signal<ReadonlySet<string>>(new Set());
  readonly displayDate = displayDate;
  readonly initials = initials;
  readonly rowPlaceholders = [1, 2, 3, 4, 5];

  ngOnInit(): void {
    const result = this.route.snapshot.queryParamMap.get('result');
    if (result === 'created') this.notice.set('Producto registrado correctamente.');
    if (result === 'updated') this.notice.set('Producto actualizado correctamente.');
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.openMenuId.set(null);
    this.service.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: products => {
        this.products.set(products);
        this.imageFailures.set(new Set());
        this.page.set(Math.min(this.page(), this.pageCount()));
        this.loading.set(false);
      },
      error: error => {
        this.products.set([]);
        this.page.set(1);
        this.loadError.set(describeError(error));
        this.loading.set(false);
      }
    });
  }

  setSearch(query: string): void {
    this.search.set(query);
    this.page.set(1);
    this.openMenuId.set(null);
  }
  setPageSize(value: string): void {
    const size = Number(value);
    if (![5, 10, 20].includes(size)) return;
    this.pageSize.set(size);
    this.page.set(1);
    this.openMenuId.set(null);
  }
  navigatePage(delta: number): void {
    this.page.set(Math.max(1, Math.min(this.pageCount(), this.page() + delta)));
    this.openMenuId.set(null);
  }
  markImageFailed(id: string): void {
    this.imageFailures.update(current => new Set([...current, id]));
  }
  toggleMenu(event: MouseEvent, id: string): void {
    if (this.openMenuId() === id) {
      this.openMenuId.set(null);
      return;
    }
    const button = event.currentTarget as HTMLElement;
    const rect = button.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.right - 152, window.innerWidth - 160));
    const top = rect.bottom + 100 > window.innerHeight ? Math.max(8, rect.top - 96) : rect.bottom + 5;
    this.menuPosition.set({ top, left });
    this.openMenuId.set(id);
  }
  @HostListener('document:click', ['$event'])
  onOutsideClick(event: MouseEvent): void {
    if (!(event.target instanceof Element) || !event.target.closest('.product-actions')) this.openMenuId.set(null);
  }
  @HostListener('document:keydown.escape')
  @HostListener('window:resize')
  @HostListener('window:scroll')
  closeMenu(): void { this.openMenuId.set(null); }

  askDelete(product: FinancialProduct): void {
    this.closeMenu();
    this.selected.set(product);
    this.deleteError.set('');
  }
  cancelDelete(): void {
    if (!this.deleting()) this.selected.set(null);
  }
  confirmDelete(): void {
    const product = this.selected();
    if (!product || this.deleting()) return;
    this.deleting.set(true);
    this.deleteError.set('');
    this.notice.set('');
    this.service.delete(product.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.products.update(products => products.filter(p => p.id !== product.id));
        this.page.set(Math.min(this.page(), this.pageCount()));
        this.deleting.set(false);
        this.selected.set(null);
        this.notice.set('Producto eliminado correctamente.');
        this.load();
      },
      error: error => {
        this.deleteError.set(describeError(error));
        this.deleting.set(false);
      }
    });
  }
}
