export type TicketType = 'SP' | 'SG' | 'SE';

export interface Ticket {
  id: string;          // YYMMDD-PPSQ
  type: TicketType;
  sequence: number;
  issuedAt: Date;
  calledAt?: Date;
  attendedAt?: Date;
  finishedAt?: Date;
  guiche?: number;
  discarded: boolean;  // 5% no-show
  cancelled: boolean;  // end of shift
}

export interface Guiche {
  id: number;
  busy: boolean;
  currentTicket?: Ticket;
  finishesAt?: Date;
}

export interface QueueState {
  spQueue: Ticket[];
  sgQueue: Ticket[];
  seQueue: Ticket[];
  lastCalledTickets: Ticket[];  // last 5
  guiches: Guiche[];
  isOpen: boolean;
  currentTime: Date;
  spSeqToday: number;
  sgSeqToday: number;
  seSeqToday: number;
}

export interface DailyReport {
  date: Date;
  totalIssued: number;
  totalAttended: number;
  spIssued: number;
  sgIssued: number;
  seIssued: number;
  spAttended: number;
  sgAttended: number;
  seAttended: number;
  tickets: Ticket[];
  avgTmSP: number;
  avgTmSG: number;
  avgTmSE: number;
}

export interface MonthlyReport {
  year: number;
  month: number;
  totalIssued: number;
  totalAttended: number;
  spIssued: number;
  sgIssued: number;
  seIssued: number;
  spAttended: number;
  sgAttended: number;
  seAttended: number;
  dailyReports: DailyReport[];
}