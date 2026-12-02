import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterLink, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="site-header">
      <a routerLink="/products" class="brand" aria-label="Ir a productos financieros">
        <img class="bank-logo" src="banco-pichincha.svg" width="187" height="45" alt="Banco Pichincha">
        <span class="brand-divider" aria-hidden="true"></span>
        <span><strong>Productos financieros</strong><small>Gestión de catálogo</small></span>
      </a>
    </header>
    <main id="main-content"><router-outlet/></main>
  `,
  styles: [`
    .site-header {min-height:83px;background:#fff;border-bottom:1px solid #e4e8ef;display:flex;align-items:center;justify-content:center;padding:12px 22px}
    .brand {display:flex;align-items:center;gap:14px;color:var(--ink);text-decoration:none}
    .bank-logo {display:block;width:187px;height:45px;max-width:48vw}
    .brand-divider {height:32px;width:1px;background:#dfe5ed}
    .brand strong,.brand small {display:block}
    .brand strong {font-size:17px;letter-spacing:-.3px}
    .brand small {color:var(--muted);font-size:11px;margin-top:2px}
    @media (max-width:500px) {.site-header{min-height:69px;padding:10px 16px}.brand{gap:9px}.bank-logo{width:145px;height:auto}.brand-divider,.brand span:last-child{display:none}}
  `]
})
export class AppComponent {}
