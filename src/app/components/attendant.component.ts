import { Component, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { QueueService } from '../services/queue.service';
import { Ticket, TicketType } from '../models/queue.model';

@Component({
  selector: 'app-attendant',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="attendant-page">

      <!-- Left: Shift control + Guiches -->
      <aside class="left-panel">
        <div class="shift-card">
          <div class="sc-title">Controle do Expediente</div>
          <div class="sc-time">{{ qs.getSimulatedTimeStr() }}</div>
          <div class="sc-hours">07:00 — 17:00</div>

          <button class="btn-shift open"
                  *ngIf="!qs.isOpen()"
                  (click)="openShift()">
            <span>▶</span> Abrir Expediente
          </button>
          <button class="btn-shift close"
                  *ngIf="qs.isOpen()"
                  (click)="confirmClose()">
            <span>■</span> Encerrar Expediente
          </button>

          <div class="sc-status" [class.open]="qs.isOpen()">
            {{ qs.isOpen() ? '● ABERTO' : '○ FECHADO' }}
          </div>
        </div>

        <!-- Queue summary -->
        <div class="queue-summary">
          <div class="qs-title">Senhas em Fila</div>
          <div class="qs-row sp">
            <span class="qs-icon">⚡</span>
            <span class="qs-label">SP – Prioritário</span>
            <span class="qs-badge">{{ qs.spQueue().length }}</span>
          </div>
          <div class="qs-row se">
            <span class="qs-icon">🧪</span>
            <span class="qs-label">SE – Exames</span>
            <span class="qs-badge">{{ qs.seQueue().length }}</span>
          </div>
          <div class="qs-row sg">
            <span class="qs-icon">📋</span>
            <span class="qs-label">SG – Geral</span>
            <span class="qs-badge">{{ qs.sgQueue().length }}</span>
          </div>
          <div class="qs-total">
            Total: <strong>{{ qs.totalQueued() }}</strong>
          </div>
        </div>

        <!-- Rotation guide -->
        <div class="rotation-guide">
          <div class="rg-title">Rotação de Chamadas</div>
          <div class="rg-flow">
            <span class="rg-badge sp">SP</span>
            <span class="rg-arrow">→</span>
            <span class="rg-badge se">SE</span>
            <span class="rg-or">|</span>
            <span class="rg-badge sg">SG</span>
            <span class="rg-arrow">→</span>
            <span class="rg-badge sp">SP</span>
            <span class="rg-dots">…</span>
          </div>
          <div class="rg-note">SE tem prioridade sobre SG após uma SP</div>
        </div>
      </aside>

      <!-- Center: Guiches -->
      <main class="guiches-area">
        <div class="ga-header">
          <h2>Guichês de Atendimento</h2>
          <span class="ga-sub">{{ freeCount() }} de {{ qs.guiches().length }} disponíveis</span>
        </div>

        <div class="guiche-grid">
          <div *ngFor="let g of qs.guiches()"
               class="guiche-card"
               [class.busy]="g.busy"
               [class.free]="!g.busy">

            <div class="gc-top">
              <div class="gc-number">{{ g.id }}</div>
              <div class="gc-label">GUICHÊ</div>
              <div class="gc-status-dot" [class.busy]="g.busy"></div>
            </div>

            <!-- Busy state -->
            <div class="gc-body busy-body" *ngIf="g.busy && g.currentTicket">
              <div class="gc-ticket-id">{{ g.currentTicket.id }}</div>
              <div class="gc-ticket-type" [class]="'tt-' + g.currentTicket.type.toLowerCase()">
                {{ typeLabel(g.currentTicket.type) }}
              </div>
              <div class="gc-finish" *ngIf="g.finishesAt">
                Previsto: {{ g.finishesAt | date:'HH:mm' }}
              </div>
              <div class="gc-progress">
                <div class="gc-progress-bar"
                     [style.width]="progressPct(g) + '%'"
                     [class]="'pb-' + g.currentTicket.type.toLowerCase()">
                </div>
              </div>
            </div>

            <!-- Free state -->
            <div class="gc-body free-body" *ngIf="!g.busy">
              <div class="gc-free-icon">✓</div>
              <div class="gc-free-label">Disponível</div>
              <button class="btn-call"
                      [disabled]="!qs.isOpen() || qs.totalQueued() === 0"
                      (click)="callNext(g.id)">
                Chamar Próximo
              </button>
            </div>
          </div>
        </div>

        <!-- Call log -->
        <div class="call-log">
          <div class="cl-header">
            <span>Registro de Chamadas desta Sessão</span>
            <span class="cl-count">{{ callLog().length }} chamadas</span>
          </div>
          <div class="cl-list">
            <div *ngFor="let entry of callLog()" class="cl-item"
                 [class]="'type-' + entry.ticket.type.toLowerCase()">
              <span class="cli-time">{{ entry.at | date:'HH:mm' }}</span>
              <span class="cli-id">{{ entry.ticket.id }}</span>
              <span class="cli-type">{{ typeLabel(entry.ticket.type) }}</span>
              <span class="cli-arrow">→</span>
              <span class="cli-guiche">Guichê {{ entry.ticket.guiche }}</span>
            </div>
            <div *ngIf="callLog().length === 0" class="cl-empty">
              Nenhuma chamada realizada ainda.
            </div>
          </div>
        </div>
      </main>

      <!-- Confirm close modal -->
      <div class="modal-overlay" *ngIf="showConfirm()" (click)="showConfirm.set(false)">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <div class="modal-icon">⚠️</div>
          <h3>Encerrar Expediente?</h3>
          <p>Todas as senhas restantes em fila serão descartadas e um relatório diário será gerado.</p>
          <div class="modal-actions">
            <button class="btn-cancel" (click)="showConfirm.set(false)">Cancelar</button>
            <button class="btn-confirm" (click)="closeShift()">Confirmar Encerramento</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .attendant-page {
      display: flex;
      gap: 1.5rem;
      padding: 1.5rem 2rem;
      min-height: calc(100vh - 64px);
      box-sizing: border-box;
      position: relative;
    }

    /* ── Left panel ── */
    .left-panel {
      width: 230px;
      display: flex;
      flex-direction: column;
      gap: 1rem;
      flex-shrink: 0;
    }

    .shift-card {
      background: var(--surface-1);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 1.4rem;
      text-align: center;
    }

    .sc-title {
      font-size: .65rem;
      letter-spacing: .14em;
      text-transform: uppercase;
      color: var(--text-muted);
      margin-bottom: .6rem;
    }

    .sc-time {
      font-family: 'Orbitron', monospace;
      font-size: 2.2rem;
      font-weight: 700;
      color: var(--text-primary);
      letter-spacing: .1em;
    }

    .sc-hours {
      font-size: .75rem;
      color: var(--text-muted);
      margin-bottom: 1.2rem;
    }

    .btn-shift {
      width: 100%;
      padding: .7rem;
      border-radius: 8px;
      border: none;
      font-size: .85rem;
      font-weight: 700;
      letter-spacing: .05em;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: .5rem;
      transition: all .2s;
    }

    .btn-shift.open {
      background: rgba(52,211,153,.15);
      color: #34d399;
      border: 1px solid rgba(52,211,153,.4);
    }

    .btn-shift.open:hover {
      background: rgba(52,211,153,.25);
    }

    .btn-shift.close {
      background: rgba(239,68,68,.1);
      color: #ef4444;
      border: 1px solid rgba(239,68,68,.3);
    }

    .btn-shift.close:hover {
      background: rgba(239,68,68,.2);
    }

    .sc-status {
      margin-top: .75rem;
      font-family: 'Orbitron', monospace;
      font-size: .7rem;
      font-weight: 700;
      letter-spacing: .12em;
      color: var(--text-muted);
    }

    .sc-status.open { color: #34d399; }

    /* Queue summary */
    .queue-summary {
      background: var(--surface-1);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 1.2rem 1.1rem;
    }

    .qs-title {
      font-size: .65rem;
      letter-spacing: .14em;
      text-transform: uppercase;
      color: var(--text-muted);
      margin-bottom: .75rem;
    }

    .qs-row {
      display: flex;
      align-items: center;
      gap: .5rem;
      padding: .4rem .2rem;
      font-size: .82rem;
      border-bottom: 1px solid var(--border);
    }

    .qs-row:last-of-type { border: none; }

    .qs-label { flex: 1; color: var(--text-secondary); }

    .qs-badge {
      font-family: 'Orbitron', monospace;
      font-size: .8rem;
      font-weight: 700;
      padding: .15rem .5rem;
      border-radius: 12px;
      background: var(--surface-2);
    }

    .qs-row.sp .qs-badge { color: var(--amber); }
    .qs-row.se .qs-badge { color: var(--blue); }
    .qs-row.sg .qs-badge { color: var(--green); }

    .qs-total {
      padding-top: .7rem;
      font-size: .82rem;
      color: var(--text-muted);
      text-align: right;
    }

    .qs-total strong {
      color: var(--text-primary);
      font-family: 'Orbitron', monospace;
    }

    /* Rotation guide */
    .rotation-guide {
      background: var(--surface-1);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 1.1rem;
    }

    .rg-title {
      font-size: .65rem;
      letter-spacing: .14em;
      text-transform: uppercase;
      color: var(--text-muted);
      margin-bottom: .75rem;
    }

    .rg-flow {
      display: flex;
      align-items: center;
      gap: .3rem;
      flex-wrap: wrap;
      margin-bottom: .6rem;
    }

    .rg-badge {
      font-family: 'Orbitron', monospace;
      font-size: .65rem;
      font-weight: 700;
      padding: .2rem .45rem;
      border-radius: 5px;
    }

    .rg-badge.sp { background: rgba(251,191,36,.15); color: var(--amber); }
    .rg-badge.se { background: rgba(96,165,250,.12); color: var(--blue); }
    .rg-badge.sg { background: rgba(52,211,153,.1);  color: var(--green); }

    .rg-arrow { color: var(--text-muted); font-size: .75rem; }
    .rg-or    { color: var(--text-muted); font-size: .75rem; }
    .rg-dots  { color: var(--text-muted); font-size: .85rem; }

    .rg-note {
      font-size: .7rem;
      color: var(--text-muted);
      line-height: 1.4;
    }

    /* ── Guiches area ── */
    .guiches-area {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .ga-header {
      display: flex;
      align-items: baseline;
      gap: 1rem;
    }

    .ga-header h2 {
      font-family: 'Orbitron', monospace;
      font-size: 1rem;
      font-weight: 700;
      color: var(--text-primary);
      letter-spacing: .05em;
      margin: 0;
    }

    .ga-sub {
      font-size: .8rem;
      color: var(--text-muted);
    }

    .guiche-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1rem;
    }

    .guiche-card {
      background: var(--surface-1);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 1.4rem;
      transition: all .3s;
      position: relative;
      overflow: hidden;
    }

    .guiche-card::before {
      content: '';
      position: absolute;
      top: 0; left: 0; right: 0;
      height: 3px;
      background: var(--border);
      transition: background .3s;
    }

    .guiche-card.busy::before { background: var(--green); }
    .guiche-card.free::before { background: var(--accent); }

    .guiche-card.busy {
      border-color: rgba(52,211,153,.3);
      background: rgba(52,211,153,.04);
    }

    .gc-top {
      display: flex;
      align-items: center;
      gap: .6rem;
      margin-bottom: 1rem;
    }

    .gc-number {
      font-family: 'Orbitron', monospace;
      font-size: 1.8rem;
      font-weight: 700;
      color: var(--text-primary);
      line-height: 1;
    }

    .gc-label {
      font-size: .6rem;
      letter-spacing: .15em;
      color: var(--text-muted);
      text-transform: uppercase;
      flex: 1;
    }

    .gc-status-dot {
      width: 8px; height: 8px;
      border-radius: 50%;
      background: var(--text-muted);
      flex-shrink: 0;
    }

    .gc-status-dot.busy {
      background: var(--green);
      box-shadow: 0 0 6px var(--green);
      animation: pulse 2s infinite;
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: .4; }
    }

    .gc-body { display: flex; flex-direction: column; gap: .5rem; }

    .gc-ticket-id {
      font-family: 'Orbitron', monospace;
      font-size: 1.15rem;
      font-weight: 700;
      color: var(--text-primary);
    }

    .gc-ticket-type {
      font-size: .75rem;
      font-weight: 600;
      padding: .15rem .45rem;
      border-radius: 5px;
      width: fit-content;
    }

    .tt-sp { background: rgba(251,191,36,.15); color: var(--amber); }
    .tt-se { background: rgba(96,165,250,.12); color: var(--blue); }
    .tt-sg { background: rgba(52,211,153,.1);  color: var(--green); }

    .gc-finish {
      font-size: .72rem;
      color: var(--text-muted);
    }

    .gc-progress {
      height: 3px;
      background: var(--border);
      border-radius: 3px;
      overflow: hidden;
      margin-top: .25rem;
    }

    .gc-progress-bar {
      height: 100%;
      border-radius: 3px;
      transition: width 1s linear;
    }

    .pb-sp { background: var(--amber); }
    .pb-se { background: var(--blue); }
    .pb-sg { background: var(--green); }

    .gc-free-icon {
      font-size: 2rem;
      color: rgba(52,211,153,.4);
      text-align: center;
    }

    .gc-free-label {
      font-size: .8rem;
      color: var(--text-muted);
      text-align: center;
    }

    .btn-call {
      width: 100%;
      margin-top: .4rem;
      padding: .6rem;
      border-radius: 8px;
      border: 1px solid var(--accent);
      background: var(--accent-dim);
      color: var(--accent);
      font-size: .82rem;
      font-weight: 700;
      cursor: pointer;
      letter-spacing: .04em;
      transition: all .2s;
    }

    .btn-call:hover:not(:disabled) {
      background: var(--accent);
      color: #fff;
    }

    .btn-call:disabled {
      opacity: .35;
      cursor: not-allowed;
    }

    /* Call log */
    .call-log {
      background: var(--surface-1);
      border: 1px solid var(--border);
      border-radius: 14px;
      overflow: hidden;
      flex: 1;
      min-height: 0;
    }

    .cl-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: .75rem 1.2rem;
      background: var(--surface-2);
      border-bottom: 1px solid var(--border);
      font-size: .8rem;
      color: var(--text-secondary);
    }

    .cl-count {
      font-family: 'Orbitron', monospace;
      font-size: .72rem;
      color: var(--text-muted);
    }

    .cl-list {
      max-height: 180px;
      overflow-y: auto;
    }

    .cl-item {
      display: flex;
      align-items: center;
      gap: .75rem;
      padding: .5rem 1.2rem;
      font-size: .8rem;
      border-bottom: 1px solid var(--border);
      border-left: 3px solid transparent;
      transition: background .15s;
    }

    .cl-item:hover { background: var(--surface-2); }
    .cl-item:last-child { border-bottom: none; }

    .cl-item.type-sp { border-color: var(--amber); }
    .cl-item.type-se { border-color: var(--blue); }
    .cl-item.type-sg { border-color: var(--green); }

    .cli-time {
      font-family: 'Orbitron', monospace;
      font-size: .7rem;
      color: var(--text-muted);
      flex-shrink: 0;
    }

    .cli-id {
      font-family: 'Orbitron', monospace;
      font-size: .75rem;
      font-weight: 700;
      color: var(--text-primary);
      flex-shrink: 0;
    }

    .cli-type { color: var(--text-secondary); flex: 1; }
    .cli-arrow { color: var(--border); }
    .cli-guiche { color: var(--text-secondary); flex-shrink: 0; }

    .cl-empty {
      text-align: center;
      padding: 1.5rem;
      color: var(--text-muted);
      font-size: .82rem;
      font-style: italic;
    }

    /* Modal */
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,.6);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 200;
    }

    .modal-box {
      background: var(--surface-1);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 2rem 2.5rem;
      max-width: 420px;
      text-align: center;
      box-shadow: 0 20px 60px rgba(0,0,0,.5);
    }

    .modal-icon { font-size: 2.5rem; margin-bottom: .75rem; }

    .modal-box h3 {
      font-family: 'Orbitron', monospace;
      font-size: 1rem;
      color: var(--text-primary);
      margin: 0 0 .75rem;
    }

    .modal-box p {
      font-size: .85rem;
      color: var(--text-secondary);
      line-height: 1.5;
      margin-bottom: 1.5rem;
    }

    .modal-actions {
      display: flex;
      gap: .75rem;
      justify-content: center;
    }

    .btn-cancel {
      padding: .55rem 1.2rem;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--text-secondary);
      cursor: pointer;
      font-size: .85rem;
      transition: all .15s;
    }

    .btn-cancel:hover { background: var(--surface-1); color: var(--text-primary); }

    .btn-confirm {
      padding: .55rem 1.4rem;
      border-radius: 8px;
      border: 1px solid rgba(239,68,68,.4);
      background: rgba(239,68,68,.12);
      color: #ef4444;
      cursor: pointer;
      font-size: .85rem;
      font-weight: 700;
      transition: all .15s;
    }

    .btn-confirm:hover { background: rgba(239,68,68,.25); }
  `]
})
export class AttendantComponent {
  showConfirm = signal(false);
  callLog = signal<{ ticket: Ticket; at: Date }[]>([]);

  constructor(public qs: QueueService) {}

  freeCount = computed(() => this.qs.guiches().filter(g => !g.busy).length);

  openShift(): void {
    this.callLog.set([]);
    this.qs.openShift();
  }

  confirmClose(): void {
    this.showConfirm.set(true);
  }

  closeShift(): void {
    this.showConfirm.set(false);
    this.qs.closeShift();
  }

  callNext(guicheId: number): void {
    const ticket = this.qs.callNext(guicheId);
    if (ticket) {
      this.callLog.update(log => [{ ticket, at: ticket.calledAt! }, ...log]);
    }
  }

  typeLabel(type: TicketType): string {
    return { SP: 'Prioritário', SG: 'Geral', SE: 'Retirada de Exames' }[type];
  }

  progressPct(g: any): number {
    if (!g.busy || !g.finishesAt || !g.currentTicket) return 0;
    const start = g.currentTicket.attendedAt?.getTime() ?? 0;
    const end   = g.finishesAt.getTime();
    const now   = this.qs.currentTime().getTime();
    const total = end - start;
    if (total <= 0) return 100;
    return Math.min(100, Math.max(0, ((now - start) / total) * 100));
  }
}