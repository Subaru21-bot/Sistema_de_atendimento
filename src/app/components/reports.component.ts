import { Component, signal, computed } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { QueueService } from '../services/queue.service';
import { DailyReport, MonthlyReport, Ticket } from '../models/queue.model';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="reports-page">

      <!-- Sidebar nav -->
      <aside class="reports-nav">
        <div class="rn-title">Relatórios</div>

        <button class="rn-btn" [class.active]="activeTab() === 'daily'"
                (click)="activeTab.set('daily')">
          <span>📅</span> Diário
        </button>
        <button class="rn-btn" [class.active]="activeTab() === 'monthly'"
                (click)="activeTab.set('monthly')">
          <span>📆</span> Mensal
        </button>
        <button class="rn-btn" [class.active]="activeTab() === 'detail'"
                (click)="activeTab.set('detail')">
          <span>🔍</span> Detalhe de Senhas
        </button>
        <button class="rn-btn" [class.active]="activeTab() === 'tm'"
                (click)="activeTab.set('tm')">
          <span>⏱</span> Tempos Médios
        </button>

        <div class="rn-divider"></div>

        <!-- Report selector for daily -->
        <div *ngIf="activeTab() === 'daily' || activeTab() === 'detail' || activeTab() === 'tm'">
          <div class="rn-label">Selecionar Dia</div>
          <div *ngFor="let r of qs.allDailyReports()"
               class="rn-date"
               [class.selected]="selectedReport()?.date?.toDateString() === r.date.toDateString()"
               (click)="selectedReport.set(r)">
            {{ r.date | date:'dd/MM/yyyy' }}
          </div>
          <div *ngIf="qs.allDailyReports().length === 0" class="rn-empty">
            Nenhum relatório disponível.<br>Encerre um expediente para gerar.
          </div>
        </div>

        <!-- Month selector -->
        <div *ngIf="activeTab() === 'monthly'">
          <div class="rn-label">Ano / Mês</div>
          <div class="rn-month-inputs">
            <input type="number" [(ngModel)]="monthYear" min="2024" max="2099"
                   placeholder="Ano" class="rn-input">
            <input type="number" [(ngModel)]="monthNum" min="1" max="12"
                   placeholder="Mês" class="rn-input">
          </div>
          <button class="rn-generate" (click)="generateMonthly()">Gerar</button>
        </div>
      </aside>

      <!-- Content -->
      <main class="reports-content">

        <!-- ── Daily Report ── -->
        <ng-container *ngIf="activeTab() === 'daily'">
          <div class="rc-header">
            <h2>Relatório Diário</h2>
            <span *ngIf="selectedReport()">{{ selectedReport()!.date | date:'fullDate':'':'pt-BR' }}</span>
          </div>

          <div *ngIf="!selectedReport()" class="no-report">
            <span>📋</span>
            <p>Selecione um relatório na barra lateral</p>
          </div>

          <ng-container *ngIf="selectedReport() as r">
            <!-- KPI cards -->
            <div class="kpi-grid">
              <div class="kpi-card total">
                <div class="kpi-value">{{ r.totalIssued }}</div>
                <div class="kpi-label">Senhas Emitidas</div>
              </div>
              <div class="kpi-card attended">
                <div class="kpi-value">{{ r.totalAttended }}</div>
                <div class="kpi-label">Senhas Atendidas</div>
              </div>
              <div class="kpi-card rate">
                <div class="kpi-value">{{ attendRate(r) }}%</div>
                <div class="kpi-label">Taxa de Atendimento</div>
              </div>
              <div class="kpi-card discarded">
                <div class="kpi-value">{{ r.totalIssued - r.totalAttended }}</div>
                <div class="kpi-label">Não Atendidas</div>
              </div>
            </div>

            <!-- By type -->
            <div class="type-breakdown">
              <div class="type-row sp">
                <div class="tr-header">
                  <span class="tr-badge sp">SP</span>
                  <span class="tr-name">Prioritário</span>
                </div>
                <div class="tr-bars">
                  <div class="tr-bar-wrap">
                    <span class="tr-num">{{ r.spIssued }}</span>
                    <div class="tr-bar">
                      <div class="tr-fill sp" [style.width]="barPct(r.spIssued, r.totalIssued) + '%'"></div>
                    </div>
                    <span class="tr-lbl">Emitidas</span>
                  </div>
                  <div class="tr-bar-wrap">
                    <span class="tr-num">{{ r.spAttended }}</span>
                    <div class="tr-bar">
                      <div class="tr-fill sp attended" [style.width]="barPct(r.spAttended, r.spIssued) + '%'"></div>
                    </div>
                    <span class="tr-lbl">Atendidas</span>
                  </div>
                </div>
              </div>

              <div class="type-row se">
                <div class="tr-header">
                  <span class="tr-badge se">SE</span>
                  <span class="tr-name">Retirada de Exames</span>
                </div>
                <div class="tr-bars">
                  <div class="tr-bar-wrap">
                    <span class="tr-num">{{ r.seIssued }}</span>
                    <div class="tr-bar">
                      <div class="tr-fill se" [style.width]="barPct(r.seIssued, r.totalIssued) + '%'"></div>
                    </div>
                    <span class="tr-lbl">Emitidas</span>
                  </div>
                  <div class="tr-bar-wrap">
                    <span class="tr-num">{{ r.seAttended }}</span>
                    <div class="tr-bar">
                      <div class="tr-fill se attended" [style.width]="barPct(r.seAttended, r.seIssued) + '%'"></div>
                    </div>
                    <span class="tr-lbl">Atendidas</span>
                  </div>
                </div>
              </div>

              <div class="type-row sg">
                <div class="tr-header">
                  <span class="tr-badge sg">SG</span>
                  <span class="tr-name">Geral</span>
                </div>
                <div class="tr-bars">
                  <div class="tr-bar-wrap">
                    <span class="tr-num">{{ r.sgIssued }}</span>
                    <div class="tr-bar">
                      <div class="tr-fill sg" [style.width]="barPct(r.sgIssued, r.totalIssued) + '%'"></div>
                    </div>
                    <span class="tr-lbl">Emitidas</span>
                  </div>
                  <div class="tr-bar-wrap">
                    <span class="tr-num">{{ r.sgAttended }}</span>
                    <div class="tr-bar">
                      <div class="tr-fill sg attended" [style.width]="barPct(r.sgAttended, r.sgIssued) + '%'"></div>
                    </div>
                    <span class="tr-lbl">Atendidas</span>
                  </div>
                </div>
              </div>
            </div>
          </ng-container>
        </ng-container>

        <!-- ── Monthly Report ── -->
        <ng-container *ngIf="activeTab() === 'monthly' && monthlyReport()">
          <div class="rc-header">
            <h2>Relatório Mensal</h2>
            <span>{{ monthNum }}/{{ monthYear }}</span>
          </div>

          <div class="kpi-grid">
            <div class="kpi-card total">
              <div class="kpi-value">{{ monthlyReport()!.totalIssued }}</div>
              <div class="kpi-label">Total Emitidas</div>
            </div>
            <div class="kpi-card attended">
              <div class="kpi-value">{{ monthlyReport()!.totalAttended }}</div>
              <div class="kpi-label">Total Atendidas</div>
            </div>
            <div class="kpi-card rate">
              <div class="kpi-value">{{ monthAttendRate() }}%</div>
              <div class="kpi-label">Taxa de Atendimento</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-value">{{ monthlyReport()!.dailyReports.length }}</div>
              <div class="kpi-label">Dias com Movimento</div>
            </div>
          </div>

          <div class="monthly-table-wrap">
            <table class="monthly-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>SP Em.</th><th>SP At.</th>
                  <th>SE Em.</th><th>SE At.</th>
                  <th>SG Em.</th><th>SG At.</th>
                  <th>Total Em.</th><th>Total At.</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let d of monthlyReport()!.dailyReports">
                  <td class="td-date">{{ d.date | date:'dd/MM' }}</td>
                  <td class="td-sp">{{ d.spIssued }}</td><td class="td-sp">{{ d.spAttended }}</td>
                  <td class="td-se">{{ d.seIssued }}</td><td class="td-se">{{ d.seAttended }}</td>
                  <td class="td-sg">{{ d.sgIssued }}</td><td class="td-sg">{{ d.sgAttended }}</td>
                  <td class="td-total">{{ d.totalIssued }}</td>
                  <td class="td-total">{{ d.totalAttended }}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td><strong>Total</strong></td>
                  <td>{{ monthlyReport()!.spIssued }}</td><td>{{ monthlyReport()!.spAttended }}</td>
                  <td>{{ monthlyReport()!.seIssued }}</td><td>{{ monthlyReport()!.seAttended }}</td>
                  <td>{{ monthlyReport()!.sgIssued }}</td><td>{{ monthlyReport()!.sgAttended }}</td>
                  <td>{{ monthlyReport()!.totalIssued }}</td>
                  <td>{{ monthlyReport()!.totalAttended }}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </ng-container>

        <div *ngIf="activeTab() === 'monthly' && !monthlyReport()" class="no-report">
          <span>📆</span>
          <p>Selecione Ano e Mês e clique em Gerar</p>
        </div>

        <!-- ── Detail ── -->
        <ng-container *ngIf="activeTab() === 'detail'">
          <div class="rc-header">
            <h2>Detalhe das Senhas</h2>
            <span *ngIf="selectedReport()">{{ selectedReport()!.date | date:'dd/MM/yyyy' }}</span>
          </div>

          <div *ngIf="!selectedReport()" class="no-report">
            <span>🔍</span>
            <p>Selecione um dia na barra lateral</p>
          </div>

          <div *ngIf="selectedReport()" class="detail-table-wrap">
            <!-- Filter -->
            <div class="filter-bar">
              <button class="fb-btn" [class.active]="filterType() === 'ALL'"
                      (click)="filterType.set('ALL')">Todos</button>
              <button class="fb-btn sp" [class.active]="filterType() === 'SP'"
                      (click)="filterType.set('SP')">SP</button>
              <button class="fb-btn se" [class.active]="filterType() === 'SE'"
                      (click)="filterType.set('SE')">SE</button>
              <button class="fb-btn sg" [class.active]="filterType() === 'SG'"
                      (click)="filterType.set('SG')">SG</button>
              <button class="fb-btn att" [class.active]="filterType() === 'ATT'"
                      (click)="filterType.set('ATT')">Atendidas</button>
              <button class="fb-btn dis" [class.active]="filterType() === 'DIS'"
                      (click)="filterType.set('DIS')">Não Atendidas</button>
              <span class="fb-count">{{ filteredTickets().length }} registros</span>
            </div>

            <table class="detail-table">
              <thead>
                <tr>
                  <th>Numeração</th>
                  <th>Tipo</th>
                  <th>Emissão</th>
                  <th>Hora Emissão</th>
                  <th>Atendimento</th>
                  <th>Hora Atend.</th>
                  <th>Guichê</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let t of filteredTickets()"
                    [class]="'row-' + t.type.toLowerCase()"
                    [class.row-discarded]="!t.attendedAt">
                  <td class="td-id">{{ t.id }}</td>
                  <td>
                    <span class="type-chip" [class]="'tc-' + t.type.toLowerCase()">
                      {{ t.type }}
                    </span>
                  </td>
                  <td>{{ t.issuedAt | date:'dd/MM/yyyy' }}</td>
                  <td>{{ t.issuedAt | date:'HH:mm' }}</td>
                  <td>{{ t.attendedAt ? (t.attendedAt | date:'dd/MM/yyyy') : '—' }}</td>
                  <td>{{ t.attendedAt ? (t.attendedAt | date:'HH:mm') : '—' }}</td>
                  <td>{{ t.guiche ?? '—' }}</td>
                  <td>
                    <span class="status-chip" [class.attended]="!!t.attendedAt"
                          [class.cancelled]="t.cancelled">
                      {{ t.attendedAt ? 'Atendido' : t.cancelled ? 'Cancelado' : 'Descartado' }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </ng-container>

        <!-- ── TM Report ── -->
        <ng-container *ngIf="activeTab() === 'tm'">
          <div class="rc-header">
            <h2>Relatório de Tempos Médios</h2>
            <span *ngIf="selectedReport()">{{ selectedReport()!.date | date:'dd/MM/yyyy' }}</span>
          </div>

          <div *ngIf="!selectedReport()" class="no-report">
            <span>⏱</span>
            <p>Selecione um dia na barra lateral</p>
          </div>

          <ng-container *ngIf="selectedReport() as r">
            <div class="tm-cards">
              <div class="tm-card sp">
                <div class="tm-type">⚡ SP – Prioritário</div>
                <div class="tm-ref">TM referência: <strong>15 min ± 5</strong></div>
                <div class="tm-value">{{ r.avgTmSP > 0 ? (r.avgTmSP | number:'1.1-1') + ' min' : 'N/A' }}</div>
                <div class="tm-label">TM Real no Dia</div>
                <div class="tm-bar-wrap">
                  <div class="tm-bar">
                    <div class="tm-fill sp" [style.width]="tmBarPct(r.avgTmSP, 20) + '%'"></div>
                  </div>
                  <span class="tm-ref-line sp" [style.left]="tmBarPct(15, 20) + '%'">ref</span>
                </div>
              </div>

              <div class="tm-card se">
                <div class="tm-type">🧪 SE – Exames</div>
                <div class="tm-ref">TM referência: <strong>1 min (95%) / 5 min (5%)</strong></div>
                <div class="tm-value">{{ r.avgTmSE > 0 ? (r.avgTmSE | number:'1.1-1') + ' min' : 'N/A' }}</div>
                <div class="tm-label">TM Real no Dia</div>
                <div class="tm-bar-wrap">
                  <div class="tm-bar">
                    <div class="tm-fill se" [style.width]="tmBarPct(r.avgTmSE, 6) + '%'"></div>
                  </div>
                </div>
              </div>

              <div class="tm-card sg">
                <div class="tm-type">📋 SG – Geral</div>
                <div class="tm-ref">TM referência: <strong>5 min ± 3</strong></div>
                <div class="tm-value">{{ r.avgTmSG > 0 ? (r.avgTmSG | number:'1.1-1') + ' min' : 'N/A' }}</div>
                <div class="tm-label">TM Real no Dia</div>
                <div class="tm-bar-wrap">
                  <div class="tm-bar">
                    <div class="tm-fill sg" [style.width]="tmBarPct(r.avgTmSG, 10) + '%'"></div>
                  </div>
                </div>
              </div>
            </div>

            <!-- TM detail per ticket -->
            <div class="tm-detail">
              <div class="tmd-header">Variação por Atendimento</div>
              <div class="tmd-list">
                <div *ngFor="let t of tmTickets(r)"
                     class="tmd-row"
                     [class]="'type-' + t.type.toLowerCase()">
                  <span class="tmd-id">{{ t.id }}</span>
                  <span class="tmd-type">{{ t.type }}</span>
                  <span class="tmd-guiche">Guichê {{ t.guiche }}</span>
                  <span class="tmd-dur">{{ tmDuration(t) | number:'1.1-1' }} min</span>
                  <div class="tmd-mini-bar">
                    <div [class]="'tmd-fill ' + t.type.toLowerCase()"
                         [style.width]="tmdBarPct(t) + '%'"></div>
                  </div>
                </div>
                <div *ngIf="tmTickets(r).length === 0" class="tmd-empty">
                  Nenhum atendimento registrado.
                </div>
              </div>
            </div>
          </ng-container>
        </ng-container>

      </main>
    </div>
  `,
  styles: [`
    .reports-page {
      display: flex;
      height: calc(100vh - 64px);
      overflow: hidden;
    }

    /* ── Nav ── */
    .reports-nav {
      width: 210px;
      background: var(--surface-1);
      border-right: 1px solid var(--border);
      padding: 1.5rem 1rem;
      display: flex;
      flex-direction: column;
      gap: .35rem;
      overflow-y: auto;
      flex-shrink: 0;
    }

    .rn-title {
      font-family: 'Orbitron', monospace;
      font-size: .7rem;
      letter-spacing: .12em;
      color: var(--text-muted);
      text-transform: uppercase;
      margin-bottom: .5rem;
    }

    .rn-btn {
      display: flex;
      align-items: center;
      gap: .6rem;
      padding: .55rem .8rem;
      border-radius: 8px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--text-secondary);
      font-size: .83rem;
      cursor: pointer;
      width: 100%;
      text-align: left;
      transition: all .15s;
    }

    .rn-btn:hover { background: var(--surface-2); color: var(--text-primary); }

    .rn-btn.active {
      background: var(--accent-dim);
      color: var(--accent);
      border-color: var(--accent);
    }

    .rn-divider {
      height: 1px;
      background: var(--border);
      margin: .75rem 0;
    }

    .rn-label {
      font-size: .65rem;
      letter-spacing: .1em;
      text-transform: uppercase;
      color: var(--text-muted);
      margin: .5rem 0 .3rem;
    }

    .rn-date {
      padding: .4rem .8rem;
      border-radius: 6px;
      font-size: .8rem;
      color: var(--text-secondary);
      cursor: pointer;
      transition: all .15s;
    }

    .rn-date:hover { background: var(--surface-2); }

    .rn-date.selected {
      background: var(--accent-dim);
      color: var(--accent);
    }

    .rn-empty {
      font-size: .75rem;
      color: var(--text-muted);
      line-height: 1.5;
      padding: .5rem .3rem;
    }

    .rn-month-inputs {
      display: flex;
      gap: .4rem;
      margin-bottom: .5rem;
    }

    .rn-input {
      flex: 1;
      padding: .4rem .5rem;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--text-primary);
      font-size: .8rem;
      width: 0;
    }

    .rn-generate {
      width: 100%;
      padding: .5rem;
      border-radius: 6px;
      border: 1px solid var(--accent);
      background: var(--accent-dim);
      color: var(--accent);
      font-size: .82rem;
      font-weight: 700;
      cursor: pointer;
      transition: all .15s;
    }

    .rn-generate:hover { background: var(--accent); color: #fff; }

    /* ── Content ── */
    .reports-content {
      flex: 1;
      padding: 1.5rem 2rem;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .rc-header {
      display: flex;
      align-items: baseline;
      gap: 1rem;
    }

    .rc-header h2 {
      font-family: 'Orbitron', monospace;
      font-size: 1rem;
      font-weight: 700;
      color: var(--text-primary);
      letter-spacing: .05em;
      margin: 0;
    }

    .rc-header span {
      font-size: .85rem;
      color: var(--text-muted);
    }

    .no-report {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1rem;
      color: var(--text-muted);
    }

    .no-report span { font-size: 3rem; }
    .no-report p { font-size: .9rem; }

    /* KPI grid */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 1rem;
    }

    .kpi-card {
      background: var(--surface-1);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 1.2rem 1.4rem;
      position: relative;
      overflow: hidden;
    }

    .kpi-card::after {
      content: '';
      position: absolute;
      bottom: 0; left: 0; right: 0;
      height: 2px;
      background: var(--accent);
    }

    .kpi-card.total::after   { background: var(--accent); }
    .kpi-card.attended::after{ background: var(--green); }
    .kpi-card.rate::after    { background: var(--blue); }
    .kpi-card.discarded::after { background: #ef4444; }

    .kpi-value {
      font-family: 'Orbitron', monospace;
      font-size: 2rem;
      font-weight: 700;
      color: var(--text-primary);
    }

    .kpi-label {
      font-size: .75rem;
      color: var(--text-muted);
      margin-top: .3rem;
    }

    /* Type breakdown */
    .type-breakdown {
      display: flex;
      flex-direction: column;
      gap: .75rem;
    }

    .type-row {
      background: var(--surface-1);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 1rem 1.4rem;
      display: flex;
      align-items: center;
      gap: 1.5rem;
    }

    .type-row.sp { border-left: 3px solid var(--amber); }
    .type-row.se { border-left: 3px solid var(--blue); }
    .type-row.sg { border-left: 3px solid var(--green); }

    .tr-header {
      display: flex;
      align-items: center;
      gap: .6rem;
      width: 180px;
      flex-shrink: 0;
    }

    .tr-badge {
      font-family: 'Orbitron', monospace;
      font-size: .7rem;
      font-weight: 700;
      padding: .2rem .5rem;
      border-radius: 5px;
    }

    .tr-badge.sp { background: rgba(251,191,36,.15); color: var(--amber); }
    .tr-badge.se { background: rgba(96,165,250,.12); color: var(--blue); }
    .tr-badge.sg { background: rgba(52,211,153,.1);  color: var(--green); }

    .tr-name { font-size: .83rem; color: var(--text-secondary); }

    .tr-bars { flex: 1; display: flex; flex-direction: column; gap: .4rem; }

    .tr-bar-wrap {
      display: flex;
      align-items: center;
      gap: .6rem;
    }

    .tr-num {
      font-family: 'Orbitron', monospace;
      font-size: .8rem;
      font-weight: 700;
      color: var(--text-primary);
      width: 30px;
      text-align: right;
    }

    .tr-bar {
      flex: 1;
      height: 8px;
      background: var(--surface-2);
      border-radius: 4px;
      overflow: hidden;
    }

    .tr-fill {
      height: 100%;
      border-radius: 4px;
      transition: width .5s ease;
      opacity: .5;
    }

    .tr-fill.attended { opacity: 1; }

    .tr-fill.sp { background: var(--amber); }
    .tr-fill.se { background: var(--blue); }
    .tr-fill.sg { background: var(--green); }

    .tr-lbl {
      font-size: .7rem;
      color: var(--text-muted);
      width: 60px;
    }

    /* Monthly table */
    .monthly-table-wrap { overflow-x: auto; }

    .monthly-table {
      width: 100%;
      border-collapse: collapse;
      font-size: .82rem;
    }

    .monthly-table th {
      padding: .6rem .8rem;
      text-align: right;
      font-size: .65rem;
      letter-spacing: .08em;
      text-transform: uppercase;
      color: var(--text-muted);
      border-bottom: 1px solid var(--border);
      background: var(--surface-2);
    }

    .monthly-table th:first-child { text-align: left; }

    .monthly-table td {
      padding: .55rem .8rem;
      text-align: right;
      border-bottom: 1px solid var(--border);
      color: var(--text-secondary);
    }

    .monthly-table td:first-child { text-align: left; }

    .monthly-table tbody tr:hover { background: var(--surface-2); }

    .monthly-table tfoot td {
      font-weight: 700;
      color: var(--text-primary);
      border-top: 2px solid var(--border);
    }

    .td-date { font-family: 'Orbitron', monospace; font-size: .75rem; }
    .td-sp   { color: var(--amber); }
    .td-se   { color: var(--blue); }
    .td-sg   { color: var(--green); }
    .td-total{ color: var(--text-primary); font-weight: 700; }

    /* Detail table */
    .filter-bar {
      display: flex;
      align-items: center;
      gap: .4rem;
      flex-wrap: wrap;
      margin-bottom: 1rem;
    }

    .fb-btn {
      padding: .3rem .7rem;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--text-secondary);
      font-size: .78rem;
      cursor: pointer;
      transition: all .15s;
    }

    .fb-btn:hover { color: var(--text-primary); }
    .fb-btn.active { background: var(--accent-dim); color: var(--accent); border-color: var(--accent); }
    .fb-btn.sp.active { background: rgba(251,191,36,.12); color: var(--amber); border-color: var(--amber); }
    .fb-btn.se.active { background: rgba(96,165,250,.1); color: var(--blue); border-color: var(--blue); }
    .fb-btn.sg.active { background: rgba(52,211,153,.1); color: var(--green); border-color: var(--green); }
    .fb-btn.att.active { background: rgba(52,211,153,.1); color: var(--green); border-color: var(--green); }
    .fb-btn.dis.active { background: rgba(239,68,68,.1); color: #ef4444; border-color: #ef4444; }

    .fb-count {
      margin-left: auto;
      font-size: .75rem;
      color: var(--text-muted);
    }

    .detail-table-wrap { overflow-x: auto; }

    .detail-table {
      width: 100%;
      border-collapse: collapse;
      font-size: .8rem;
    }

    .detail-table th {
      padding: .6rem .8rem;
      text-align: left;
      font-size: .65rem;
      letter-spacing: .08em;
      text-transform: uppercase;
      color: var(--text-muted);
      border-bottom: 1px solid var(--border);
      background: var(--surface-2);
      white-space: nowrap;
    }

    .detail-table td {
      padding: .5rem .8rem;
      border-bottom: 1px solid var(--border);
      color: var(--text-secondary);
      white-space: nowrap;
    }

    .detail-table tbody tr:hover { background: var(--surface-2); }

    .detail-table .row-sp td { border-left: 2px solid transparent; }
    .detail-table .row-sp:not(.row-discarded) td:first-child { border-left-color: var(--amber); }
    .detail-table .row-se:not(.row-discarded) td:first-child { border-left-color: var(--blue); }
    .detail-table .row-sg:not(.row-discarded) td:first-child { border-left-color: var(--green); }
    .detail-table .row-discarded { opacity: .55; }

    .td-id {
      font-family: 'Orbitron', monospace;
      font-size: .75rem;
      font-weight: 700;
      color: var(--text-primary);
    }

    .type-chip {
      font-family: 'Orbitron', monospace;
      font-size: .65rem;
      font-weight: 700;
      padding: .15rem .4rem;
      border-radius: 4px;
    }

    .tc-sp { background: rgba(251,191,36,.15); color: var(--amber); }
    .tc-se { background: rgba(96,165,250,.12); color: var(--blue); }
    .tc-sg { background: rgba(52,211,153,.1);  color: var(--green); }

    .status-chip {
      font-size: .7rem;
      font-weight: 700;
      padding: .15rem .5rem;
      border-radius: 10px;
      background: rgba(239,68,68,.1);
      color: #ef4444;
    }

    .status-chip.attended {
      background: rgba(52,211,153,.1);
      color: var(--green);
    }

    .status-chip.cancelled {
      background: rgba(156,163,175,.1);
      color: var(--text-muted);
    }

    /* TM cards */
    .tm-cards {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1rem;
    }

    .tm-card {
      background: var(--surface-1);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 1.4rem;
    }

    .tm-card.sp { border-top: 3px solid var(--amber); }
    .tm-card.se { border-top: 3px solid var(--blue); }
    .tm-card.sg { border-top: 3px solid var(--green); }

    .tm-type {
      font-size: .82rem;
      font-weight: 600;
      color: var(--text-secondary);
      margin-bottom: .3rem;
    }

    .tm-ref {
      font-size: .75rem;
      color: var(--text-muted);
      margin-bottom: .8rem;
    }

    .tm-value {
      font-family: 'Orbitron', monospace;
      font-size: 2rem;
      font-weight: 700;
      color: var(--text-primary);
    }

    .tm-label {
      font-size: .72rem;
      color: var(--text-muted);
      margin-bottom: .75rem;
    }

    .tm-bar-wrap { position: relative; }

    .tm-bar {
      height: 6px;
      background: var(--surface-2);
      border-radius: 3px;
      overflow: hidden;
    }

    .tm-fill {
      height: 100%;
      border-radius: 3px;
      transition: width .5s ease;
    }

    .tm-fill.sp { background: var(--amber); }
    .tm-fill.se { background: var(--blue); }
    .tm-fill.sg { background: var(--green); }

    .tm-ref-line {
      position: absolute;
      top: -14px;
      font-size: .6rem;
      color: var(--text-muted);
      transform: translateX(-50%);
    }

    /* TM detail */
    .tm-detail {
      background: var(--surface-1);
      border: 1px solid var(--border);
      border-radius: 14px;
      overflow: hidden;
    }

    .tmd-header {
      padding: .75rem 1.2rem;
      background: var(--surface-2);
      border-bottom: 1px solid var(--border);
      font-size: .78rem;
      color: var(--text-secondary);
      font-weight: 600;
    }

    .tmd-list { max-height: 300px; overflow-y: auto; }

    .tmd-row {
      display: flex;
      align-items: center;
      gap: .75rem;
      padding: .5rem 1.2rem;
      border-bottom: 1px solid var(--border);
      font-size: .8rem;
      border-left: 3px solid transparent;
    }

    .tmd-row:last-child { border-bottom: none; }
    .tmd-row.type-sp { border-color: var(--amber); }
    .tmd-row.type-se { border-color: var(--blue); }
    .tmd-row.type-sg { border-color: var(--green); }

    .tmd-id {
      font-family: 'Orbitron', monospace;
      font-size: .72rem;
      color: var(--text-primary);
      width: 120px;
    }

    .tmd-type {
      font-family: 'Orbitron', monospace;
      font-size: .65rem;
      color: var(--text-muted);
      width: 30px;
    }

    .tmd-guiche {
      color: var(--text-secondary);
      width: 70px;
    }

    .tmd-dur {
      font-family: 'Orbitron', monospace;
      font-size: .8rem;
      font-weight: 700;
      color: var(--text-primary);
      width: 65px;
    }

    .tmd-mini-bar {
      flex: 1;
      height: 4px;
      background: var(--surface-2);
      border-radius: 2px;
      overflow: hidden;
    }

    .tmd-fill {
      height: 100%;
      border-radius: 2px;
    }

    .tmd-fill.SP { background: var(--amber); }
    .tmd-fill.SE { background: var(--blue); }
    .tmd-fill.SG { background: var(--green); }

    .tmd-empty {
      text-align: center;
      padding: 1.5rem;
      color: var(--text-muted);
      font-size: .82rem;
    }
  `]
})
export class ReportsComponent {
  activeTab = signal<'daily' | 'monthly' | 'detail' | 'tm'>('daily');
  selectedReport = signal<DailyReport | null>(null);
  monthlyReport = signal<MonthlyReport | null>(null);
  filterType = signal<string>('ALL');
  monthYear = new Date().getFullYear();
  monthNum = new Date().getMonth() + 1;

  constructor(public qs: QueueService) {}

  attendRate(r: DailyReport): number {
    if (!r.totalIssued) return 0;
    return Math.round((r.totalAttended / r.totalIssued) * 100);
  }

  monthAttendRate(): number {
    const r = this.monthlyReport();
    if (!r || !r.totalIssued) return 0;
    return Math.round((r.totalAttended / r.totalIssued) * 100);
  }

  barPct(value: number, total: number): number {
    if (!total) return 0;
    return Math.min(100, (value / total) * 100);
  }

  generateMonthly(): void {
    this.monthlyReport.set(this.qs.getMonthlyReport(this.monthYear, this.monthNum));
  }

  filteredTickets = computed(() => {
    const r = this.selectedReport();
    if (!r) return [];
    const f = this.filterType();
    return r.tickets.filter(t => {
      if (f === 'ALL') return true;
      if (f === 'ATT') return !!t.attendedAt;
      if (f === 'DIS') return !t.attendedAt;
      return t.type === f;
    });
  });

  tmTickets(r: DailyReport): Ticket[] {
    return r.tickets.filter(t => !!t.attendedAt && !!t.finishedAt);
  }

  tmDuration(t: Ticket): number {
    if (!t.attendedAt || !t.finishedAt) return 0;
    return (t.finishedAt.getTime() - t.attendedAt.getTime()) / 60000;
  }

  tmBarPct(value: number, max: number): number {
    if (!value || !max) return 0;
    return Math.min(100, (value / max) * 100);
  }

  tmdBarPct(t: Ticket): number {
    const dur = this.tmDuration(t);
    const max = { SP: 20, SG: 8, SE: 6 }[t.type] ?? 20;
    return Math.min(100, (dur / max) * 100);
  }
}