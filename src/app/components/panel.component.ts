import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { QueueService } from '../services/queue.service';
import { Ticket } from '../models/queue.model';

@Component({
  selector: 'app-panel',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="panel-page">
      <!-- Main display board -->
      <div class="display-board">
        <div class="board-header">
          <div class="board-logo">⬡ LabQueue</div>
          <div class="board-clock">{{ qs.isOpen() ? qs.getSimulatedTimeStr() : '--:--' }}</div>
        </div>

        <!-- Current / Being Called -->
        <div class="current-section">
          <div class="current-label">CHAMANDO AGORA</div>

          <div class="current-ticket" *ngIf="currentlyRinging(); else noCall"
               [class]="'type-' + currentlyRinging()?.type?.toLowerCase()"
               [class.ring]="ringing()">
            <div class="ct-id">{{ currentlyRinging()?.id }}</div>
            <div class="ct-meta">
              <span class="ct-type">{{ typeLabel(currentlyRinging()?.type!) }}</span>
              <span class="ct-arrow">→</span>
              <span class="ct-guiche">Guichê {{ currentlyRinging()?.guiche }}</span>
            </div>
          </div>

          <ng-template #noCall>
            <div class="no-call">
              <span>—</span>
              <small>Aguardando próxima chamada</small>
            </div>
          </ng-template>
        </div>

        <!-- Last 5 called -->
        <div class="history-section">
          <div class="history-label">ÚLTIMAS CHAMADAS</div>
          <div class="history-list">
            <div *ngFor="let t of qs.lastCalled(); let i = index"
                 class="history-item"
                 [class]="'type-' + t.type.toLowerCase()"
                 [style.opacity]="1 - i * 0.15">
              <span class="hi-id">{{ t.id }}</span>
              <span class="hi-sep">·</span>
              <span class="hi-type">{{ typeLabel(t.type) }}</span>
              <span class="hi-sep">·</span>
              <span class="hi-guiche">Guichê {{ t.guiche }}</span>
              <span class="hi-time">{{ t.calledAt | date:'HH:mm' }}</span>
            </div>
            <div *ngIf="qs.lastCalled().length === 0" class="history-empty">
              Nenhuma senha chamada ainda
            </div>
          </div>
        </div>

        <!-- Guiches status -->
        <div class="guiches-section">
          <div class="guiche-grid">
            <div *ngFor="let g of qs.guiches()"
                 class="guiche-card"
                 [class.busy]="g.busy">
              <div class="gc-num">{{ g.id }}</div>
              <div class="gc-label">Guichê</div>
              <div class="gc-status">{{ g.busy ? 'EM ATENDIMENTO' : 'LIVRE' }}</div>
              <div class="gc-ticket" *ngIf="g.busy && g.currentTicket">
                {{ g.currentTicket.id }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Queue counters -->
      <div class="counters-panel">
        <h3>Filas em Espera</h3>

        <div class="counter-row sp">
          <span class="cr-icon">⚡</span>
          <span class="cr-label">Prioritário</span>
          <span class="cr-count">{{ qs.spQueue().length }}</span>
        </div>
        <div class="counter-row se">
          <span class="cr-icon">🧪</span>
          <span class="cr-label">Exames</span>
          <span class="cr-count">{{ qs.seQueue().length }}</span>
        </div>
        <div class="counter-row sg">
          <span class="cr-icon">📋</span>
          <span class="cr-label">Geral</span>
          <span class="cr-count">{{ qs.sgQueue().length }}</span>
        </div>

        <div class="total-row">
          <span>Total em espera</span>
          <span class="total-num">{{ qs.totalQueued() }}</span>
        </div>

        <div class="shift-info">
          <div class="si-label">Status do Expediente</div>
          <div class="si-value" [class.open]="qs.isOpen()">
            {{ qs.isOpen() ? 'Aberto' : 'Encerrado' }}
          </div>
          <div class="si-hours">07:00 – 17:00</div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .panel-page {
      display: flex;
      gap: 1.5rem;
      padding: 1.5rem 2rem;
      height: calc(100vh - 64px);
      box-sizing: border-box;
    }

    .display-board {
      flex: 1;
      background: var(--surface-1);
      border-radius: 16px;
      border: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .board-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 2rem;
      background: var(--surface-2);
      border-bottom: 1px solid var(--border);
    }

    .board-logo {
      font-family: 'Orbitron', monospace;
      font-size: 1rem;
      color: var(--accent);
      font-weight: 700;
      letter-spacing: .1em;
    }

    .board-clock {
      font-family: 'Orbitron', monospace;
      font-size: 1.4rem;
      font-weight: 700;
      color: var(--text-primary);
      letter-spacing: .12em;
    }

    /* Current */
    .current-section {
      padding: 1.5rem 2rem;
      border-bottom: 1px solid var(--border);
    }

    .current-label, .history-label {
      font-size: .65rem;
      letter-spacing: .2em;
      text-transform: uppercase;
      color: var(--text-muted);
      margin-bottom: 1rem;
    }

    .current-ticket {
      padding: 1.5rem 2rem;
      border-radius: 12px;
      background: var(--surface-2);
      border: 2px solid var(--accent);
      display: flex;
      flex-direction: column;
      gap: .5rem;
    }

    .current-ticket.type-sp { border-color: var(--amber); background: rgba(251,191,36,.07); }
    .current-ticket.type-se { border-color: var(--blue);  background: rgba(96,165,250,.07); }
    .current-ticket.type-sg { border-color: var(--green); background: rgba(52,211,153,.07); }

    @keyframes ring {
      0%, 100% { transform: scale(1); }
      30%  { transform: scale(1.01); }
      60%  { transform: scale(.99); }
    }

    .current-ticket.ring {
      animation: ring .6s ease 3;
    }

    .ct-id {
      font-family: 'Orbitron', monospace;
      font-size: 2.8rem;
      font-weight: 700;
      color: var(--text-primary);
      letter-spacing: .1em;
    }

    .ct-meta {
      display: flex;
      align-items: center;
      gap: .75rem;
      font-size: .9rem;
      color: var(--text-secondary);
    }

    .ct-guiche {
      font-weight: 700;
      color: var(--text-primary);
      font-size: 1rem;
    }

    .ct-arrow { color: var(--text-muted); }

    .no-call {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 2rem;
      color: var(--text-muted);
      gap: .5rem;
    }

    .no-call span { font-size: 2rem; }
    .no-call small { font-size: .8rem; }

    /* History */
    .history-section {
      flex: 1;
      padding: 1.5rem 2rem;
      overflow: auto;
    }

    .history-list {
      display: flex;
      flex-direction: column;
      gap: .5rem;
    }

    .history-item {
      display: flex;
      align-items: center;
      gap: .75rem;
      padding: .6rem 1rem;
      border-radius: 8px;
      background: var(--surface-2);
      font-size: .85rem;
      border-left: 3px solid transparent;
    }

    .history-item.type-sp { border-color: var(--amber); }
    .history-item.type-se { border-color: var(--blue); }
    .history-item.type-sg { border-color: var(--green); }

    .hi-id {
      font-family: 'Orbitron', monospace;
      font-size: .8rem;
      font-weight: 700;
      color: var(--text-primary);
    }

    .hi-sep { color: var(--border); }
    .hi-type { color: var(--text-secondary); flex: 1; }
    .hi-guiche { color: var(--text-secondary); }

    .hi-time {
      font-family: 'Orbitron', monospace;
      font-size: .75rem;
      color: var(--text-muted);
      margin-left: auto;
    }

    .history-empty {
      text-align: center;
      color: var(--text-muted);
      font-size: .85rem;
      padding: 1rem;
    }

    /* Guiches */
    .guiches-section {
      padding: 1rem 2rem 1.5rem;
      border-top: 1px solid var(--border);
    }

    .guiche-grid {
      display: flex;
      gap: .75rem;
    }

    .guiche-card {
      flex: 1;
      background: var(--surface-2);
      border-radius: 10px;
      border: 1px solid var(--border);
      padding: .8rem 1rem;
      text-align: center;
      transition: all .3s;
    }

    .guiche-card.busy {
      background: rgba(52,211,153,.08);
      border-color: var(--green);
    }

    .gc-num {
      font-family: 'Orbitron', monospace;
      font-size: 1.6rem;
      font-weight: 700;
      color: var(--text-primary);
    }

    .gc-label {
      font-size: .65rem;
      color: var(--text-muted);
      letter-spacing: .12em;
      text-transform: uppercase;
    }

    .gc-status {
      font-size: .65rem;
      font-weight: 700;
      letter-spacing: .08em;
      margin-top: .4rem;
      color: var(--text-muted);
    }

    .guiche-card.busy .gc-status { color: var(--green); }

    .gc-ticket {
      font-family: 'Orbitron', monospace;
      font-size: .65rem;
      color: var(--text-muted);
      margin-top: .25rem;
    }

    /* Counters sidebar */
    .counters-panel {
      width: 200px;
      background: var(--surface-1);
      border-radius: 16px;
      border: 1px solid var(--border);
      padding: 1.5rem 1.25rem;
      display: flex;
      flex-direction: column;
      gap: .75rem;
    }

    .counters-panel h3 {
      font-family: 'Orbitron', monospace;
      font-size: .7rem;
      letter-spacing: .1em;
      color: var(--text-muted);
      text-transform: uppercase;
      margin: 0 0 .5rem;
    }

    .counter-row {
      display: flex;
      align-items: center;
      gap: .6rem;
      padding: .5rem .75rem;
      border-radius: 8px;
      background: var(--surface-2);
      font-size: .85rem;
    }

    .cr-label { flex: 1; color: var(--text-secondary); }

    .cr-count {
      font-family: 'Orbitron', monospace;
      font-size: 1.1rem;
      font-weight: 700;
      color: var(--text-primary);
    }

    .counter-row.sp .cr-count { color: var(--amber); }
    .counter-row.se .cr-count { color: var(--blue); }
    .counter-row.sg .cr-count { color: var(--green); }

    .total-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: .6rem .75rem;
      border-top: 1px solid var(--border);
      margin-top: .25rem;
      font-size: .8rem;
      color: var(--text-muted);
    }

    .total-num {
      font-family: 'Orbitron', monospace;
      font-size: 1.4rem;
      font-weight: 700;
      color: var(--text-primary);
    }

    .shift-info {
      margin-top: auto;
      padding: 1rem .75rem;
      background: var(--surface-2);
      border-radius: 8px;
      text-align: center;
    }

    .si-label {
      font-size: .65rem;
      letter-spacing: .1em;
      color: var(--text-muted);
      text-transform: uppercase;
      margin-bottom: .4rem;
    }

    .si-value {
      font-family: 'Orbitron', monospace;
      font-size: .85rem;
      font-weight: 700;
      color: var(--text-muted);
    }

    .si-value.open { color: var(--green); }

    .si-hours {
      font-size: .7rem;
      color: var(--text-muted);
      margin-top: .3rem;
    }
  `]
})
export class PanelComponent implements OnInit, OnDestroy {
  currentlyRinging = signal<Ticket | null>(null);
  ringing = signal(false);
  private prevFirst: string | null = null;
  private intervalId: any;

  constructor(public qs: QueueService) {}

  ngOnInit(): void {
    this.intervalId = setInterval(() => {
      const last = this.qs.lastCalled();
      if (last.length > 0 && last[0].id !== this.prevFirst) {
        this.prevFirst = last[0].id;
        this.currentlyRinging.set(last[0]);
        this.ringing.set(false);
        setTimeout(() => this.ringing.set(true), 50);
        setTimeout(() => this.ringing.set(false), 2000);
      }
    }, 500);
  }

  ngOnDestroy(): void {
    clearInterval(this.intervalId);
  }

  typeLabel(type: string): string {
    return { SP: 'Prioritário', SG: 'Geral', SE: 'Retirada de Exames' }[type] ?? type;
  }
}