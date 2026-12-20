import { Component,OnInit,DestroyRef,computed,effect,inject,signal } from '@angular/core';
import { FormControl,FormGroup } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { EMPTY,Observable,Subscription,switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TenantActionAuthorizationService } from '../../../../../core/auth/services/tenant-action-authorization.service';
import { DashboardReportArea,DashboardReportKind,DashboardGranularity,DashboardReportView,DASHBOARD_REPORTS,dashboardReportDefinition } from '../../models/dashboard-report.model';
import { DashboardReportService } from '../../services/dashboard-report.service';
import { formatDashboardCell,validateDashboardReportQuery,OccupancyReportWindow,occupancyReportWindow,validateOccupancyReportPeriod } from '../../validators/dashboard-report.validator';

function localDate(d: Date): string {
  return String(d.getFullYear()).padStart(4,'0')+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}

@Component({
  selector:'app-dashboard-reports',standalone:false,
  templateUrl:'./dashboard-reports.component.html',styleUrl:'./dashboard-reports.component.scss',
  providers:[TenantActionAuthorizationService,DashboardReportService]
})
export class DashboardReportsComponent implements OnInit {
  private readonly route=inject(ActivatedRoute);
  private readonly authorization=inject(TenantActionAuthorizationService);
  private readonly service=inject(DashboardReportService);
  private readonly destroyRef=inject(DestroyRef);
  private subscription?:Subscription;
  private revision=0;
  private historyPeriod:{from:string;to:string}|null=null;
  private initializeOccupancy=true;
  readonly occupancyWindow=signal<OccupancyReportWindow|null>(null);
  private readonly area=this.route.snapshot.data['reportArea'] as DashboardReportArea;
  readonly title=this.area==='operational'?'Indicadores de agenda':this.area==='financial'?'Dashboard financeiro':'Dashboard de desempenho';
  readonly definitions=DASHBOARD_REPORTS.filter(item=>item.area===this.area);
  readonly selected=signal<DashboardReportKind>(this.definitions[0].kind);
  readonly definition=computed(()=>dashboardReportDefinition(this.selected()));
  readonly from=new FormControl(localDate(new Date(new Date().getFullYear(),new Date().getMonth(),1)),{nonNullable:true});
  readonly to=new FormControl(localDate(new Date()),{nonNullable:true});
  readonly granularity=new FormControl<DashboardGranularity>('DAY',{nonNullable:true});
  // FormGroupDirective recebe o submit nativo, impede a navegacao e emite ngSubmit.
  readonly filters=new FormGroup({from:this.from,to:this.to,granularity:this.granularity});
  private readonly result=signal<DashboardReportView|null>(null);
  readonly loading=signal(false);
  readonly error=signal('');
  readonly canRead=computed(()=>this.authorization.canRead(this.definition().permission));
  readonly view=computed(()=>this.canRead()?this.result():null);
  readonly format=formatDashboardCell;
  readonly formatDate=(date:string):string=>date.split('-').reverse().join('/');

  constructor(){
    effect(()=>{
      if(!this.canRead()){
        this.cancel();
        this.occupancyWindow.set(null);
        this.error.set('');
      }
    });
  }
  ngOnInit():void { this.load(); }
  select(kind:DashboardReportKind):void {
    if(!this.definitions.some(item=>item.kind===kind)||kind===this.selected())return;
    this.cancel();
    const previous=this.selected();
    if(kind==='occupancy'){
      this.historyPeriod={from:this.from.value,to:this.to.value};
      this.initializeOccupancy=true;
      this.occupancyWindow.set(null);
    } else if(previous==='occupancy'){
      if(this.historyPeriod){
        this.from.setValue(this.historyPeriod.from);
        this.to.setValue(this.historyPeriod.to);
      }
      this.historyPeriod=null;
      this.occupancyWindow.set(null);
    }
    this.selected.set(kind);this.load();
  }
  private cancel():void {
    this.revision++;this.subscription?.unsubscribe();this.subscription=undefined;
    this.loading.set(false);this.result.set(null);
  }
  load():void {
    this.cancel();this.error.set('');
    if(!this.canRead())return;
    const kind=this.selected();
    const query={from:this.from.value,to:this.to.value,granularity:this.granularity.value};
    const revision=this.revision;
    let request:Observable<DashboardReportView>;
    if(kind==='occupancy'){
      // Booking trend aceita datas históricas/futuras e fornece o horário do banco e o fuso do tenant.
      // A consulta auxiliar requer a mesma permissão operacional e não usa outro tenant.
      const lookupDate=localDate(new Date());
      request=this.service.get('bookingTrend',{from:lookupDate,to:lookupDate,granularity:'DAY'}).pipe(
        switchMap(clock=>{
          if(revision!==this.revision||!this.canRead())return EMPTY;
          if(clock.kind!=='bookingTrend'||clock.timezone===null)throw new Error('Contexto de agenda inválido.');
          const window=occupancyReportWindow(clock.generatedAt,clock.timezone);
          this.occupancyWindow.set(window);
          let occupancyQuery=query;
          if(this.initializeOccupancy){
            occupancyQuery={...query,from:window.min,to:window.defaultTo};
            this.from.setValue(occupancyQuery.from);
            this.to.setValue(occupancyQuery.to);
            this.initializeOccupancy=false;
          }
          try{validateOccupancyReportPeriod(occupancyQuery,window);}
          catch{
            this.error.set('Informe um período de projeção entre hoje e os próximos 90 dias, no fuso do estabelecimento.');
            return EMPTY;
          }
          return this.service.get('occupancy',occupancyQuery);
        })
      );
    } else {
      try { validateDashboardReportQuery(kind,query); }
      catch {this.error.set('Informe datas válidas em um período de até 366 dias.');return;}
      request=this.service.get(kind,query);
    }
    this.loading.set(true);
    this.subscription=request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next:view=>{
        if(revision!==this.revision||!this.canRead()||view.kind!==kind)return;
        this.result.set(view);this.loading.set(false);
      },
      error:()=>{
        if(revision!==this.revision||!this.canRead())return;
        this.error.set('Não foi possível consultar o relatório. Confira as datas e tente novamente.');this.loading.set(false);
      },
      complete:()=>{if(revision===this.revision)this.loading.set(false);}
    });
  }
}
