import { describe,it,expect } from 'vitest';
import { DASHBOARD_REPORTS,DashboardReportKind } from '../models/dashboard-report.model';
import { formatDashboardCell,validateDashboardReport,validateDashboardReportQuery,occupancyReportWindow,validateOccupancyReportPeriod } from './dashboard-report.validator';
import { REPORT_ID,REPORT_QUERY,reportFixture } from '../tests/dashboard-report.fixture';

describe('DashboardReportValidator',()=>{
  it.each(DASHBOARD_REPORTS)('validates $kind without exposing technical identity',({kind})=>{
    const view=validateDashboardReport(kind,REPORT_QUERY,reportFixture(kind));
    expect(view.kind).toBe(kind);
    expect(view.rows.every(row=>row.length===view.columns.length)).toBe(true);
    expect(JSON.stringify(view)).not.toContain(REPORT_ID);
    expect(view.metrics.length+view.rows.length).toBeGreaterThan(0);
  });
  it.each([
    {kind:'bookingTrend',patch:{points:[]}},
    {kind:'bookingTrend',patch:{professionalId:REPORT_ID}},
    {kind:'bookingTrend',patch:{granularity:'MONTH'}},
    {kind:'financialSummary',patch:{currency:'USD'}},
    {kind:'financialSummary',patch:{accountingBasis:'ACCRUAL'}},
    {kind:'occupancy',patch:{professionalCount:2}},
    {kind:'receivables',patch:{balanceBasis:'HISTORICAL'}},
    {kind:'serviceRevenue',patch:{dimension:'PROFESSIONAL'}},
    {kind:'professionalPerformance',patch:{itemCount:2}},
    {kind:'customers',patch:{registeredCustomers:-1}},
    {kind:'demand',patch:{totalBookings:100}},
    {kind:'customers',patch:{timezone:'Invalid/Timezone'}},
    {kind:'customers',patch:{generatedAt:'yesterday'}},
    {kind:'customers',patch:{from:'2026-12-18'}}
  ] as const)('rejects incompatible $kind contract',({kind,patch})=>{
    expect(()=>validateDashboardReport(kind,REPORT_QUERY,{...reportFixture(kind),...patch})).toThrow();
  });
  it('preserves negative cash balance and formats BRL',()=>{
    const view=validateDashboardReport('financialSummary',REPORT_QUERY,reportFixture('financialSummary'));
    const amount=view.metrics.find(metric=>metric.label==='Saldo de caixa no período')!;
    expect(amount.value).toBe(-25);
    expect(formatDashboardCell(amount)).toMatch(/-R\$\s*25,00/);
  });
  it('replaces technical UUID-like names, not normal names',()=>{
    const raw=reportFixture('servicePerformance');
    const items=raw['items'] as Record<string,unknown>[];
    expect(validateDashboardReport('servicePerformance',REPORT_QUERY,raw).rows[0][0].value).toBe('Ana Oliveira');
    items[0]['name']=REPORT_ID;
    expect(validateDashboardReport('servicePerformance',REPORT_QUERY,raw).rows[0][0].value).toBe('Nome indisponível');
  });
  it('accepts missing optional filters and null occupancy rate',()=>{
    const raw=reportFixture('occupancy');
    delete raw['professionalId'];
    raw['totals']={...(raw['totals'] as object),occupancyRate:null};
    const view=validateDashboardReport('occupancy',REPORT_QUERY,raw);
    expect(view.metrics.find(m=>m.label==='Taxa de ocupação')?.value).toBeNull();
    expect(formatDashboardCell({value:null,format:'percent'})).toBe('—');
  });
  it('rejects impossible dates and reversed or excessive periods',()=>{
    for(const q of [{...REPORT_QUERY,from:'2026-02-30'},{...REPORT_QUERY,from:'2026-12-20'},{...REPORT_QUERY,from:'2025-01-01'}]){
      expect(()=>validateDashboardReportQuery('customers',q)).toThrow();
    }
    expect(()=>validateDashboardReportQuery('receivables',{...REPORT_QUERY,from:''})).not.toThrow();
  });
  it('accepts a clipped weekly bucket',()=>{
    const q={from:'2026-12-19',to:'2026-12-20',granularity:'WEEK'} as const;
    expect(validateDashboardReport('bookingTrend',q,reportFixture('bookingTrend',q)).rows[0][0].value).toBe('19/12/2026 a 20/12/2026');
  });
  it('accepts a clipped monthly bucket and rejects gaps',()=>{
    const q={from:'2026-12-19',to:'2026-12-31',granularity:'MONTH'} as const;
    const raw=reportFixture('financialTrend',q);
    expect(validateDashboardReport('financialTrend',q,raw).rows).toHaveLength(1);
    (raw['points'] as Record<string,unknown>[])[0]['from']='2026-12-20';
    expect(()=>validateDashboardReport('financialTrend',q,raw)).toThrow();
  });
  it('rejects duplicate performance identities',()=>{
    const raw=reportFixture('professionalRevenue');
    const items=raw['items'] as unknown[];
    expect(()=>validateDashboardReport('professionalRevenue',REPORT_QUERY,{...raw,itemCount:2,items:[...items,...items]})).toThrow();
  });
  it('allows a valid empty breakdown',()=>{
    const kind:DashboardReportKind='servicePerformance';
    expect(validateDashboardReport(kind,REPORT_QUERY,{...reportFixture(kind),itemCount:0,items:[]}).rows).toEqual([]);
  });
  it('uses the business date before UTC midnight in Sao Paulo',()=>{
    expect(occupancyReportWindow('2026-12-20T01:00:00Z','America/Sao_Paulo')).toEqual({min:'2026-12-19',max:'2027-03-19',defaultTo:'2026-12-25'});
  });
  it('uses the next local date in a positive-offset timezone',()=>{
    expect(occupancyReportWindow('2026-12-19T23:30:00Z','Asia/Tokyo')).toEqual({min:'2026-12-20',max:'2027-03-20',defaultTo:'2026-12-26'});
  });
  it('handles leap dates and DST without changing the calendar-day interval',()=>{
    expect(occupancyReportWindow('2028-02-28T12:00:00Z','America/New_York')).toEqual({min:'2028-02-28',max:'2028-05-28',defaultTo:'2028-03-05'});
  });
  it('allows the inclusive 90-day projection boundary',()=>{
    const window=occupancyReportWindow('2026-12-19T12:00:00Z','America/Sao_Paulo');
    expect(()=>validateOccupancyReportPeriod({...REPORT_QUERY,from:window.min,to:window.max},window)).not.toThrow();
  });
  it.each([
    {from:'2026-12-18',to:'2026-12-19'},
    {from:'2026-12-19',to:'2027-03-20'},
    {from:'2026-12-20',to:'2026-12-19'},
    {from:'2026-02-30',to:'2026-12-19'}
  ])('rejects invalid projection period $from to $to',({from,to})=>{
    const window=occupancyReportWindow('2026-12-19T12:00:00Z','America/Sao_Paulo');
    expect(()=>validateOccupancyReportPeriod({...REPORT_QUERY,from,to},window)).toThrow();
  });
  it('rejects invalid server instant or timezone',()=>{
    expect(()=>occupancyReportWindow('invalid','America/Sao_Paulo')).toThrow();
    expect(()=>occupancyReportWindow('2026-12-19T12:00:00Z','Invalid/Timezone')).toThrow();
  });
});
