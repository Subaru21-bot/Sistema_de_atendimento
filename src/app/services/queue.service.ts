import { Injectable, signal, computed } from '@angular/core';
import { Ticket, TicketType, Guiche, QueueState, DailyReport, MonthlyReport } from '../models/queue.model';

const SHIFT_START_HOUR = 7;
const SHIFT_END_HOUR = 17;
const NUM_GUICHES = 3;
const LAST_CALLED_COUNT = 5;

// TM in minutes
function getTM(type: TicketType): number {
  switch (type) {
    case 'SP': {
      const base = 15;
      const variation = (Math.random() * 10) - 5; // -5 to +5
      return Math.max(1, base + variation);
    }
    case 'SG': {
      const base = 5;
      const variation = (Math.random() * 6) - 3; // -3 to +3
      return Math.max(1, base + variation);
    }
    case 'SE': {
      return Math.random() < 0.95 ? 1 : 5;
    }
  }
}

function formatId(type: TicketType, seq: number, date: Date): string {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const sq = String(seq).padStart(2, '0');
  return `${yy}${mm}${dd}-${type}${sq}`;
}

@Injectable({ providedIn: 'root' })
export class QueueService {
  // ── State ────────────────────────────────────────────────
  private _spQueue = signal<Ticket[]>([]);
  private _sgQueue = signal<Ticket[]>([]);
  private _seQueue = signal<Ticket[]>([]);
  private _lastCalled = signal<Ticket[]>([]);
  private _guiches = signal<Guiche[]>(
    Array.from({ length: NUM_GUICHES }, (_, i) => ({ id: i + 1, busy: false }))
  );
  private _isOpen = signal(false);
  private _currentTime = signal(new Date());
  private _allTickets = signal<Ticket[]>([]);
  private _allDailyReports = signal<DailyReport[]>([]);

  // sequences per day per type
  private seqSP = 0;
  private seqSG = 0;
  private seqSE = 0;

  // Next-call rotation tracking: last called type
  private lastCalledType: TicketType | null = null;

  // Shift simulation clock
  private clockInterval: any;
  private simulatedHour = SHIFT_START_HOUR;
  private simulatedMinute = 0;
  private todayDate = new Date();

  // ── Public readonly signals ──────────────────────────────
  readonly spQueue = this._spQueue.asReadonly();
  readonly sgQueue = this._sgQueue.asReadonly();
  readonly seQueue = this._seQueue.asReadonly();
  readonly lastCalled = this._lastCalled.asReadonly();
  readonly guiches = this._guiches.asReadonly();
  readonly isOpen = this._isOpen.asReadonly();
  readonly currentTime = this._currentTime.asReadonly();
  readonly allTickets = this._allTickets.asReadonly();
  readonly allDailyReports = this._allDailyReports.asReadonly();

  readonly totalQueued = computed(() =>
    this._spQueue().length + this._sgQueue().length + this._seQueue().length
  );

  readonly availableGuiches = computed(() =>
    this._guiches().filter(g => !g.busy)
  );

  // ── Shift controls ────────────────────────────────────────
  openShift(): void {
    this.simulatedHour = SHIFT_START_HOUR;
    this.simulatedMinute = 0;
    this.todayDate = new Date();
    this.seqSP = 0;
    this.seqSG = 0;
    this.seqSE = 0;
    this.lastCalledType = null;
    this._spQueue.set([]);
    this._sgQueue.set([]);
    this._seQueue.set([]);
    this._lastCalled.set([]);
    this._guiches.set(
      Array.from({ length: NUM_GUICHES }, (_, i) => ({ id: i + 1, busy: false }))
    );
    this._isOpen.set(true);
    this.tickClock();
    this.clockInterval = setInterval(() => this.tickClock(), 1000);
  }

  closeShift(): void {
    clearInterval(this.clockInterval);
    this._isOpen.set(false);
    // Discard remaining tickets
    const discard = (list: Ticket[]) =>
      list.map(t => ({ ...t, cancelled: true }));
    this._allTickets.update(all => [
      ...all,
      ...discard(this._spQueue()),
      ...discard(this._sgQueue()),
      ...discard(this._seQueue())
    ]);
    this._spQueue.set([]);
    this._sgQueue.set([]);
    this._seQueue.set([]);
    this.saveDailyReport();
  }

  private tickClock(): void {
    this.simulatedMinute++;
    if (this.simulatedMinute >= 60) {
      this.simulatedMinute = 0;
      this.simulatedHour++;
    }
    const t = new Date(this.todayDate);
    t.setHours(this.simulatedHour, this.simulatedMinute, 0, 0);
    this._currentTime.set(t);

    // Check end of shift
    if (this.simulatedHour >= SHIFT_END_HOUR && this._isOpen()) {
      this.closeShift();
      return;
    }

    // Auto-finish guiches whose time has come
    this._guiches.update(gs =>
      gs.map(g => {
        if (g.busy && g.finishesAt && t >= g.finishesAt) {
          if (g.currentTicket) {
            const finished: Ticket = {
              ...g.currentTicket,
              finishedAt: t
            };
            this._allTickets.update(all => {
              const idx = all.findIndex(tk => tk.id === finished.id);
              if (idx >= 0) {
                const copy = [...all];
                copy[idx] = finished;
                return copy;
              }
              return [...all, finished];
            });
          }
          return { id: g.id, busy: false };
        }
        return g;
      })
    );
  }

  // ── Ticket emission (Totem) ───────────────────────────────
  issueTicket(type: TicketType): Ticket | null {
    if (!this._isOpen()) return null;
    const now = this._currentTime();
    let seq: number;
    switch (type) {
      case 'SP': seq = ++this.seqSP; break;
      case 'SG': seq = ++this.seqSG; break;
      case 'SE': seq = ++this.seqSE; break;
    }
    const ticket: Ticket = {
      id: formatId(type, seq, now),
      type,
      sequence: seq,
      issuedAt: now,
      discarded: Math.random() < 0.05, // 5% no-show
      cancelled: false
    };

    if (!ticket.discarded) {
      switch (type) {
        case 'SP': this._spQueue.update(q => [...q, ticket]); break;
        case 'SG': this._sgQueue.update(q => [...q, ticket]); break;
        case 'SE': this._seQueue.update(q => [...q, ticket]); break;
      }
    }
    this._allTickets.update(all => [...all, ticket]);
    return ticket;
  }

  // ── Call next (Attendant) ────────────────────────────────
  /**
   * Rotation: SP -> SE|SG -> SP -> SE|SG ...
   * After SP: try SE, else SG
   * After SE or SG: try SP, else SE/SG
   */
  callNext(guicheId: number): Ticket | null {
    if (!this._isOpen()) return null;
    const freeGuiche = this._guiches().find(g => g.id === guicheId && !g.busy);
    if (!freeGuiche) return null;

    const ticket = this.pickNext();
    if (!ticket) return null;

    const now = this._currentTime();
    const tm = getTM(ticket.type);
    const finishAt = new Date(now.getTime() + tm * 60 * 1000);

    const called: Ticket = { ...ticket, calledAt: now, attendedAt: now, guiche: guicheId };

    // Update queues
    this.removeFromQueue(called);

    // Update guiche
    this._guiches.update(gs =>
      gs.map(g =>
        g.id === guicheId
          ? { ...g, busy: true, currentTicket: called, finishesAt: finishAt }
          : g
      )
    );

    // Update last called (max 5, no preview of next)
    this._lastCalled.update(lc => [called, ...lc].slice(0, LAST_CALLED_COUNT));

    // Persist
    this._allTickets.update(all => {
      const idx = all.findIndex(t => t.id === called.id);
      if (idx >= 0) {
        const copy = [...all];
        copy[idx] = called;
        return copy;
      }
      return [...all, called];
    });

    this.lastCalledType = called.type;
    return called;
  }

  private pickNext(): Ticket | null {
    const sp = this._spQueue();
    const se = this._seQueue();
    const sg = this._sgQueue();

    // Rotation: if last was SP → try SE, then SG
    // If last was SE/SG/null → try SP first
    if (this.lastCalledType === 'SP') {
      if (se.length > 0) return se[0];
      if (sg.length > 0) return sg[0];
      if (sp.length > 0) return sp[0];
    } else {
      if (sp.length > 0) return sp[0];
      if (se.length > 0) return se[0];
      if (sg.length > 0) return sg[0];
    }
    return null;
  }

  private removeFromQueue(ticket: Ticket): void {
    switch (ticket.type) {
      case 'SP': this._spQueue.update(q => q.filter(t => t.id !== ticket.id)); break;
      case 'SG': this._sgQueue.update(q => q.filter(t => t.id !== ticket.id)); break;
      case 'SE': this._seQueue.update(q => q.filter(t => t.id !== ticket.id)); break;
    }
  }

  // ── Reports ──────────────────────────────────────────────
  private saveDailyReport(): void {
    const tickets = this._allTickets();
    const today = this.todayDate;
    const dayTickets = tickets.filter(t => {
      const d = t.issuedAt;
      return d.getFullYear() === today.getFullYear() &&
        d.getMonth() === today.getMonth() &&
        d.getDate() === today.getDate();
    });

    const attended = dayTickets.filter(t => !!t.attendedAt);
    const calcAvgTm = (type: TicketType) => {
      const ts = attended.filter(t => t.type === type && t.finishedAt && t.attendedAt);
      if (!ts.length) return 0;
      const totalMs = ts.reduce((s, t) => s + (t.finishedAt!.getTime() - t.attendedAt!.getTime()), 0);
      return totalMs / ts.length / 60000;
    };

    const report: DailyReport = {
      date: today,
      totalIssued: dayTickets.length,
      totalAttended: attended.length,
      spIssued: dayTickets.filter(t => t.type === 'SP').length,
      sgIssued: dayTickets.filter(t => t.type === 'SG').length,
      seIssued: dayTickets.filter(t => t.type === 'SE').length,
      spAttended: attended.filter(t => t.type === 'SP').length,
      sgAttended: attended.filter(t => t.type === 'SG').length,
      seAttended: attended.filter(t => t.type === 'SE').length,
      tickets: dayTickets,
      avgTmSP: calcAvgTm('SP'),
      avgTmSG: calcAvgTm('SG'),
      avgTmSE: calcAvgTm('SE')
    };

    this._allDailyReports.update(rs => {
      const idx = rs.findIndex(r =>
        r.date.toDateString() === today.toDateString()
      );
      if (idx >= 0) {
        const copy = [...rs];
        copy[idx] = report;
        return copy;
      }
      return [...rs, report];
    });
  }

  getMonthlyReport(year: number, month: number): MonthlyReport {
    const daily = this._allDailyReports().filter(
      r => r.date.getFullYear() === year && r.date.getMonth() + 1 === month
    );
    return {
      year, month,
      totalIssued: daily.reduce((s, r) => s + r.totalIssued, 0),
      totalAttended: daily.reduce((s, r) => s + r.totalAttended, 0),
      spIssued: daily.reduce((s, r) => s + r.spIssued, 0),
      sgIssued: daily.reduce((s, r) => s + r.sgIssued, 0),
      seIssued: daily.reduce((s, r) => s + r.seIssued, 0),
      spAttended: daily.reduce((s, r) => s + r.spAttended, 0),
      sgAttended: daily.reduce((s, r) => s + r.sgAttended, 0),
      seAttended: daily.reduce((s, r) => s + r.seAttended, 0),
      dailyReports: daily
    };
  }

  getSimulatedTimeStr(): string {
    const h = String(this.simulatedHour).padStart(2, '0');
    const m = String(this.simulatedMinute).padStart(2, '0');
    return `${h}:${m}`;
  }
}