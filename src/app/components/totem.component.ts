import { Component } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { QueueService } from '../services/queue.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule],
  template: `
    <div class="app-shell">
      <header class="app-header">
        <div class="brand">
          <span class="brand-icon">⬡</span>
          <div class="brand-text">
            <span class="brand-name">LabQueue</span>
            <span class="brand-sub">Sistema de Controle de Atendimento</span>
          </div>
        </div>

        <nav class="main-nav">
          <a routerLink="/totem" routerLinkActive="active" class="nav-link">
            <span class="nav-icon">🎫</span>Totem
          </a>
          <a routerLink="/panel" routerLinkActive="active" class="nav-link">
            <span class="nav-icon">📟</span>Painel
          </a>
          <a routerLink="/attendant" routerLinkActive="active" class="nav-link">
            <span class="nav-icon">🏥</span>Atendente
          </a>
          <a routerLink="/reports" routerLinkActive="active" class="nav-link">
            <span class="nav-icon">📊</span>Relatórios
          </a>
        </nav>

        <div class="header-status">
          <div class="shift-badge" [class.open]="qs.isOpen()">
            {{ qs.isOpen() ? 'EXPEDIENTE ABERTO' : 'EXPEDIENTE FECHADO' }}
          </div>
          <div class="clock" *ngIf="qs.isOpen()">
            {{ qs.getSimulatedTimeStr() }}
          </div>
        </div>
      </header>

      <main class="app-main">
        <router-outlet />
      </main>
    </div>
  `,
  styles: [`
    :host { display: block; height: 100%; }

    .app-shell {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      background: var(--bg-base);
    }

    .app-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 2rem;
      height: 64px;
      background: var(--surface-1);
      border-bottom: 1px solid var(--border);
      position: sticky;
      top: 0;
      z-index: 100;
      box-shadow: 0 2px 12px rgba(0,0,0,.18);
    }

    .brand {
      display: flex;
      align-items: center;
      gap: .75rem;
    }

    .brand-icon {
      font-size: 1.8rem;
      color: var(--accent);
      line-height: 1;
    }

    .brand-text {
      display: flex;
      flex-direction: column;
    }

    .brand-name {
      font-family: 'Orbitron', monospace;
      font-size: 1.1rem;
      font-weight: 700;
      color: var(--text-primary);
      letter-spacing: .08em;
    }

    .brand-sub {
      font-size: .65rem;
      color: var(--text-muted);
      letter-spacing: .12em;
      text-transform: uppercase;
    }

    .main-nav {
      display: flex;
      gap: .25rem;
    }

    .nav-link {
      display: flex;
      align-items: center;
      gap: .4rem;
      padding: .45rem .9rem;
      border-radius: 6px;
      color: var(--text-secondary);
      text-decoration: none;
      font-size: .82rem;
      font-weight: 500;
      letter-spacing: .04em;
      transition: all .15s;
      border: 1px solid transparent;
    }

    .nav-link:hover {
      background: var(--surface-2);
      color: var(--text-primary);
    }

    .nav-link.active {
      background: var(--accent-dim);
      color: var(--accent);
      border-color: var(--accent);
    }

    .nav-icon { font-size: .9rem; }

    .header-status {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .shift-badge {
      padding: .3rem .8rem;
      border-radius: 4px;
      font-family: 'Orbitron', monospace;
      font-size: .65rem;
      font-weight: 700;
      letter-spacing: .1em;
      background: var(--surface-2);
      color: var(--text-muted);
      border: 1px solid var(--border);
    }

    .shift-badge.open {
      background: rgba(52, 211, 153, .12);
      color: #34d399;
      border-color: rgba(52, 211, 153, .4);
    }

    .clock {
      font-family: 'Orbitron', monospace;
      font-size: 1rem;
      font-weight: 700;
      color: var(--accent);
      letter-spacing: .1em;
    }

    .app-main {
      flex: 1;
      overflow: auto;
    }
  `]
})
export class TotemComponent {
  constructor(public qs: QueueService) {}
}