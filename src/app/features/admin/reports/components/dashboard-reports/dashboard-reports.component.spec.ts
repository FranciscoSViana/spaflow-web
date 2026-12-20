import { signal } from '@angular/core';
import { ComponentFixture,TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Observable,of,Subject,throwError } from 'rxjs';
import { beforeEach,describe,expect,it,vi } from 'vitest';
import { TENANT_PERMISSIONS as P,TenantPermissionCode } from '../../../../../core/auth/constants/tenant-permissions.constants';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { DashboardReportArea,DashboardReportKind,DashboardReportQuery,DashboardReportView } from '../../models/dashboard-report.model';
import { DashboardReportService } from '../../services/dashboard-report.service';
import { validateDashboardReport } from '../../validators/dashboard-report.validator';
import { REPORT_ID,REPORT_QUERY,reportFixture } from '../../tests/dashboard-report.fixture';
import { DashboardReportsComponent } from './dashboard-reports.component';

describe('DashboardReportsComponent',()=>{
  let fixture:ComponentFixture<DashboardReportsComponent>,component:DashboardReportsComponent;
  const grants=signal<readonly TenantPermissionCode[]>([]);
  const get=vi.fn<(kind:DashboardReportKind,query:DashboardReportQuery)=>Observable<DashboardReportView>>();
  const view=(kind:DashboardReportKind)=>validateDashboardReport(kind,REPORT_QUERY,reportFixture(kind));
  const body=():string=>fixture.nativeElement.textContent as string;
  async function mount(area:DashboardReportArea,permission?:TenantPermissionCode):Promise<void>{
    grants.set(permission?[permission]:[]);
    TestBed.configureTestingModule({declarations:[DashboardReportsComponent],imports:[CommonModule,ReactiveFormsModule],
      providers:[{provide:ActivatedRoute,useValue:{snapshot:{data:{reportArea:area}}}}]});
    TestBed.overrideComponent(DashboardReportsComponent,{set:{providers:[
      {provide:TenantActionAuthorizationService,useValue:{canRead:(p:TenantPermissionCode)=>grants().includes(p)}},
      {provide:DashboardReportService,useValue:{get}}
    ]}});
    await TestBed.compileComponents();
    fixture=TestBed.createComponent(DashboardReportsComponent);component=fixture.componentInstance;
    component.from.setValue(REPORT_QUERY.from);component.to.setValue(REPORT_QUERY.to);
    fixture.detectChanges();
  }
  beforeEach(()=>{get.mockReset();get.mockImplementation((kind,query)=>of(kind==='occupancy'?validateDashboardReport(kind,query,reportFixture(kind,query)):view(kind)));grants.set([]);});
  it.each([
    ['operational',P.DASHBOARD_OPERATIONAL_READ,'bookingTrend','Indicadores de agenda'],
    ['financial',P.DASHBOARD_FINANCIAL_READ,'financialSummary','Dashboard financeiro'],
    ['performance',P.DASHBOARD_PERFORMANCE_READ,'servicePerformance','Dashboard de desempenho']
  ] as const)('loads only the selected %s report',async(area,permission,kind,title)=>{
    await mount(area,permission);
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith(kind,REPORT_QUERY);
    expect(body()).toContain(title);
    expect(body()).not.toContain(REPORT_ID);
    expect(component.view()?.kind).toBe(kind);
  });
  it('does not request restricted reports',async()=>{
    await mount('financial',P.FINANCE_READ);
    expect(get).not.toHaveBeenCalled();expect(component.view()).toBeNull();
    expect(body()).toContain('Consulta indisponível');
  });
  it('hides date inputs when the current receivables report is selected',async()=>{
    await mount('financial',P.DASHBOARD_FINANCIAL_READ);
    component.select('receivables');fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input[type=date]')).toBeNull();
    expect(body()).toContain('Posição atual da carteira');
    expect(component.view()?.kind).toBe('receivables');
  });
  it('ignores selections from another permission area',async()=>{
    await mount('operational',P.DASHBOARD_OPERATIONAL_READ);
    component.select('financialSummary');
    expect(get).toHaveBeenCalledTimes(1);expect(component.selected()).toBe('bookingTrend');
  });
  it('rejects invalid dates and clears prior data',async()=>{
    await mount('operational',P.DASHBOARD_OPERATIONAL_READ);
    component.to.setValue('2026-11-01');component.load();fixture.detectChanges();
    expect(get).toHaveBeenCalledTimes(1);expect(component.view()).toBeNull();expect(body()).toContain('Informe datas válidas');
  });
  it('cancels old requests when changing report',async()=>{
    const pending=new Subject<DashboardReportView>();
    get.mockImplementationOnce(()=>pending);
    await mount('operational',P.DASHBOARD_OPERATIONAL_READ);
    expect(component.loading()).toBe(true);
    component.select('occupancy');
    pending.next(view('bookingTrend'));
    fixture.detectChanges();
    expect(component.view()?.kind).toBe('occupancy');expect(component.loading()).toBe(false);
  });
  it('removes results and cancels pending data on permission revocation',async()=>{
    await mount('financial',P.DASHBOARD_FINANCIAL_READ);
    expect(component.view()).not.toBeNull();
    const pending=new Subject<DashboardReportView>();
    get.mockImplementationOnce(()=>pending);component.load();
    grants.set([]);fixture.detectChanges();
    pending.next(view('financialSummary'));fixture.detectChanges();
    expect(component.view()).toBeNull();expect(component.loading()).toBe(false);expect(body()).not.toContain('Saldo de caixa no período');
  });
  it('reports request failure without displaying previous data',async()=>{
    await mount('financial',P.DASHBOARD_FINANCIAL_READ);
    get.mockImplementationOnce(()=>throwError(()=>new Error('server')));
    component.load();fixture.detectChanges();
    expect(component.view()).toBeNull();expect(component.loading()).toBe(false);expect(body()).toContain('Não foi possível consultar');
  });
  it('renders a useful empty state and no UUID',async()=>{
    get.mockImplementationOnce(()=>of(validateDashboardReport('servicePerformance',REPORT_QUERY,{...reportFixture('servicePerformance'),itemCount:0,items:[]})));
    await mount('performance',P.DASHBOARD_PERFORMANCE_READ);
    expect(body()).toContain('Nenhum registro encontrado');expect(body()).not.toContain(REPORT_ID);
  });
  it('selects the tenant current week after historical booking dates',async()=>{
    await mount('operational',P.DASHBOARD_OPERATIONAL_READ);
    component.from.setValue('2026-11-01');component.to.setValue('2026-11-30');
    component.select('occupancy');fixture.detectChanges();
    expect(get).toHaveBeenCalledTimes(3);
    expect(get).toHaveBeenLastCalledWith('occupancy',{from:'2026-12-19',to:'2026-12-25',granularity:'DAY'});
    expect(fixture.nativeElement.querySelector('input[type=date]').min).toBe('2026-12-19');
    expect(fixture.nativeElement.querySelector('input[type=date]').max).toBe('2027-03-19');
    expect(component.view()?.from).toBe('2026-12-19');
    expect(body()).toContain('até 19/03/2027');
    component.select('bookingTrend');
    expect(get).toHaveBeenLastCalledWith('bookingTrend',{from:'2026-11-01',to:'2026-11-30',granularity:'DAY'});
  });
  it('never queries occupancy with past dates or beyond 90 days',async()=>{
    await mount('operational',P.DASHBOARD_OPERATIONAL_READ);
    component.select('occupancy');
    const initial=get.mock.calls.filter(([kind])=>kind==='occupancy').length;
    component.from.setValue('2026-12-18');component.load();fixture.detectChanges();
    expect(body()).toContain('Informe um período de projeção');
    expect(component.view()).toBeNull();
    component.from.setValue('2026-12-19');component.to.setValue('2027-03-20');component.load();
    expect(get.mock.calls.filter(([kind])=>kind==='occupancy')).toHaveLength(initial);
  });
  it('preserves a valid manually requested occupancy period on refresh',async()=>{
    await mount('operational',P.DASHBOARD_OPERATIONAL_READ);
    component.select('occupancy');
    component.from.setValue('2027-01-01');component.to.setValue('2027-01-08');component.load();
    expect(get).toHaveBeenLastCalledWith('occupancy',{from:'2027-01-01',to:'2027-01-08',granularity:'DAY'});
  });
  it('does not query occupancy when the server clock cannot be obtained',async()=>{
    await mount('operational',P.DASHBOARD_OPERATIONAL_READ);
    get.mockImplementationOnce(()=>throwError(()=>new Error('unavailable')));
    component.select('occupancy');fixture.detectChanges();
    expect(get.mock.calls.filter(([kind])=>kind==='occupancy')).toHaveLength(0);
    expect(component.view()).toBeNull();
    expect(body()).toContain('Não foi possível consultar');
  });
  it('cancels the auxiliary context request when changing report',async()=>{
    await mount('operational',P.DASHBOARD_OPERATIONAL_READ);
    const clock=new Subject<DashboardReportView>();
    get.mockImplementationOnce(()=>clock);
    component.select('occupancy');
    expect(component.loading()).toBe(true);
    component.select('bookingTrend');
    clock.next(view('bookingTrend'));fixture.detectChanges();
    expect(get.mock.calls.filter(([kind])=>kind==='occupancy')).toHaveLength(0);
    expect(component.view()?.kind).toBe('bookingTrend');
  });
  it('cancels context before occupancy when authorization is revoked',async()=>{
    await mount('operational',P.DASHBOARD_OPERATIONAL_READ);
    const clock=new Subject<DashboardReportView>();
    get.mockImplementationOnce(()=>clock);
    component.select('occupancy');grants.set([]);fixture.detectChanges();
    clock.next(view('bookingTrend'));fixture.detectChanges();
    expect(get.mock.calls.filter(([kind])=>kind==='occupancy')).toHaveLength(0);
    expect(component.view()).toBeNull();
    expect(component.occupancyWindow()).toBeNull();
  });

  function useDynamicFixtures():void {
    get.mockImplementation((kind,query)=>of(validateDashboardReport(kind,query,reportFixture(kind,query))));
  }
  function filterForm():HTMLFormElement {
    const form=fixture.nativeElement.querySelector('form.filters') as HTMLFormElement|null;
    expect(form).not.toBeNull();
    return form!;
  }
  function chooseGrouping(value:DashboardReportQuery['granularity']):void {
    const select=filterForm().querySelector('select') as HTMLSelectElement;
    select.value=value;
    select.dispatchEvent(new Event('change',{bubbles:true}));
    fixture.detectChanges();
    expect(component.granularity.value).toBe(value);
  }
  function editDate(name:'from'|'to',value:string):void {
    const input=filterForm().querySelector('input[formControlName="'+name+'"]') as HTMLInputElement;
    input.value=value;
    input.dispatchEvent(new Event('input',{bubbles:true}));
    fixture.detectChanges();
    expect(component.filters.controls[name].value).toBe(value);
  }
  function submitFilters():void {
    const form=filterForm();
    // The cancelable submit event must be handled by Angular's FormGroupDirective,
    // not by a native navigation that reinitializes the component with DAY.
    const event=new Event('submit',{bubbles:true,cancelable:true});
    expect(form.dispatchEvent(event)).toBe(false);
    expect(event.defaultPrevented).toBe(true);
    fixture.detectChanges();
  }
  it.each([
    ['operational',P.DASHBOARD_OPERATIONAL_READ,'bookingTrend'],
    ['financial',P.DASHBOARD_FINANCIAL_READ,'financialTrend']
  ] as const)('submits DAY WEEK MONTH in the %s native form without navigation',async(area,permission,kind)=>{
    useDynamicFixtures();
    await mount(area,permission);
    if(component.selected()!==kind){component.select(kind);fixture.detectChanges();}
    for(const granularity of ['WEEK','MONTH','DAY'] as const){
      const before=get.mock.calls.length;
      chooseGrouping(granularity);
      expect(get.mock.calls.length).toBe(before);
      submitFilters();
      expect(get.mock.calls.length).toBe(before+1);
      expect(get).toHaveBeenLastCalledWith(kind,{...REPORT_QUERY,granularity});
      expect(component.view()?.kind).toBe(kind);
      expect((filterForm().querySelector('select') as HTMLSelectElement).value).toBe(granularity);
    }
  });
  it('submits the edited start and end dates together with the selected grouping',async()=>{
    useDynamicFixtures();
    await mount('operational',P.DASHBOARD_OPERATIONAL_READ);
    editDate('from','2026-12-20');editDate('to','2026-12-20');chooseGrouping('WEEK');
    submitFilters();
    expect(get).toHaveBeenLastCalledWith('bookingTrend',{from:'2026-12-20',to:'2026-12-20',granularity:'WEEK'});
    expect(component.view()?.from).toBe('2026-12-20');
    expect(component.view()?.to).toBe('2026-12-20');
  });
  it('uses the native submit button without reinitializing the selected report',async()=>{
    useDynamicFixtures();
    await mount('operational',P.DASHBOARD_OPERATIONAL_READ);
    chooseGrouping('MONTH');
    const form=filterForm(),button=form.querySelector('button[type=submit]') as HTMLButtonElement;
    let event:Event|undefined;
    form.addEventListener('submit',value=>{event=value;},{once:true});
    const before=get.mock.calls.length;
    button.click();fixture.detectChanges();
    expect(event?.defaultPrevented).toBe(true);
    expect(get.mock.calls.length).toBe(before+1);
    expect(get).toHaveBeenLastCalledWith('bookingTrend',{...REPORT_QUERY,granularity:'MONTH'});
  });
  it('preserves the historical grouping and dates across the occupancy form',async()=>{
    useDynamicFixtures();
    await mount('operational',P.DASHBOARD_OPERATIONAL_READ);
    chooseGrouping('WEEK');submitFilters();
    component.select('occupancy');fixture.detectChanges();
    expect(filterForm().querySelector('select')).toBeNull();
    editDate('from','2026-12-20');editDate('to','2026-12-20');submitFilters();
    expect(get).toHaveBeenLastCalledWith('occupancy',{from:'2026-12-20',to:'2026-12-20',granularity:'WEEK'});
    component.select('bookingTrend');fixture.detectChanges();
    expect((filterForm().querySelector('select') as HTMLSelectElement).value).toBe('WEEK');
    expect(get).toHaveBeenLastCalledWith('bookingTrend',{...REPORT_QUERY,granularity:'WEEK'});
  });
  it('cancels native submission and rejects an out-of-window occupancy date',async()=>{
    useDynamicFixtures();
    await mount('operational',P.DASHBOARD_OPERATIONAL_READ);
    component.select('occupancy');fixture.detectChanges();
    const count=get.mock.calls.filter(([kind])=>kind==='occupancy').length;
    editDate('from','2026-12-18');editDate('to','2026-12-19');submitFilters();
    expect(get.mock.calls.filter(([kind])=>kind==='occupancy')).toHaveLength(count);
    expect(component.view()).toBeNull();
    expect(body()).toContain('Informe um período de projeção');
  });
});
