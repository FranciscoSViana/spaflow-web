import { computed, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subscription } from 'rxjs';
import type { CustomerLinkDetails, CustomerPortalBooking, CustomerPortalPage, CustomerPortalPayment, CustomerPortalProfile,
  CustomerPortalSpa } from '../models/customer-portal.model';
import { CustomerPortalService } from '../services/customer-portal.service';
import { customerId, customerLinkSlug } from '../validators/customer-portal.validator';

export type PortalSection='profile'|'spas'|'bookings'|'payments'|'links';
export type PortalTenantFilter=Readonly<{id:string;name:string}>;
interface PortalState {
  readonly sessionKey:string|null;
  readonly section:PortalSection;
  readonly busy:boolean;
  readonly error:string;
  readonly notice:string;
  readonly profile:CustomerPortalProfile|null;
  readonly spas:CustomerPortalPage<CustomerPortalSpa>|null;
  readonly bookings:CustomerPortalPage<CustomerPortalBooking>|null;
  readonly payments:CustomerPortalPage<CustomerPortalPayment>|null;
  readonly booking:CustomerPortalBooking|null;
  readonly payment:CustomerPortalPayment|null;
  readonly filter:PortalTenantFilter|null;
  readonly reference:string;
  readonly requestedSlug:string;
  readonly requestedTenant:string|null;
  readonly link:CustomerLinkDetails|null;
  readonly accepted:boolean;
}
const PAGE_SIZE=20;
function initial(key:string|null=null):PortalState {
  return {sessionKey:key,section:'profile',busy:false,error:'',notice:'',profile:null,spas:null,bookings:null,payments:null,
    booking:null,payment:null,filter:null,reference:'',requestedSlug:'',requestedTenant:null,link:null,accepted:false};
}
const EMPTY=initial();
export class CustomerPortalFlow {
  private readonly state=signal<PortalState>(EMPTY);
  readonly view=computed(()=>this.api.session()?.key===this.state().sessionKey ? this.state() : EMPTY);
  private active?:Subscription;

  constructor(private readonly api:CustomerPortalService) {}

  syncSession(key:string|null):void {
    if(this.state().sessionKey===key)return;
    this.stop();this.state.set(initial(key));
    if(key)this.refreshProfile();
  }
  destroy():void {this.stop();this.state.set(EMPTY);}
  refreshProfile():void {
    if(!this.valid(false))return;
    this.patch({profile:null,section:'profile',spas:null,bookings:null,payments:null,filter:null,booking:null,payment:null,
      link:null,accepted:false});
    this.run(this.api.profile(),value=>this.patch({profile:value}));
  }
  open(section:PortalSection):void {
    if(!this.valid())return;
    this.patch({section,booking:null,payment:null,error:'',notice:'',accepted:false});
    if(section==='spas')this.readSpas(0);
    if(section==='bookings')this.readBookings(0);
    if(section==='payments')this.readPayments(0);
  }
  readSpas(page:number):void {
    if(!this.valid()||this.state().section!=='spas')return;
    this.patch({spas:null});this.run(this.api.spas(page,PAGE_SIZE),value=>this.patch({spas:value}));
  }
  readBookings(page:number):void {
    if(!this.valid()||this.state().section!=='bookings')return;
    this.patch({bookings:null,booking:null});
    this.run(this.api.bookings(page,PAGE_SIZE,this.state().filter?.id),value=>this.patch({bookings:value}));
  }
  readPayments(page:number):void {
    if(!this.valid()||this.state().section!=='payments')return;
    this.patch({payments:null,payment:null});
    this.run(this.api.payments(page,PAGE_SIZE,this.state().filter?.id),value=>this.patch({payments:value}));
  }
  selectSpa(tenantId:string,section:'bookings'|'payments'):void {
    if(!this.valid()||this.state().section!=='spas')return;
    const spa=this.state().spas?.items.find(row=>row.tenantId===tenantId);
    if(!spa)return;
    this.patch({filter:{id:spa.tenantId,name:spa.name}});this.open(section);
  }
  clearFilter():void {
    if(!this.valid())return;
    this.patch({filter:null});
    if(this.state().section==='bookings')this.readBookings(0);
    if(this.state().section==='payments')this.readPayments(0);
  }
  openBooking(id:string):void {
    if(!this.valid()||this.state().section!=='bookings')return;
    const row=this.state().bookings?.items.find(item=>item.id===id);
    if(!row)return;
    this.patch({booking:null});
    this.run(this.api.booking(id,row.tenantId),value=>this.patch({booking:value}));
  }
  openPayment(id:string):void {
    if(!this.valid()||this.state().section!=='payments')return;
    const row=this.state().payments?.items.find(item=>item.id===id);
    if(!row)return;
    this.patch({payment:null});
    this.run(this.api.payment(id,row.tenantId),value=>this.patch({payment:value}));
  }
  closeDetail():void {
    if(this.valid())this.patch({booking:null,payment:null,error:'',notice:''});
  }
  setReference(value:string):void {
    if(!this.valid()||this.state().section!=='links')return;
    this.patch({reference:value,requestedSlug:'',requestedTenant:null,link:null,accepted:false,error:'',notice:''});
  }
  setAccepted(value:boolean):void {
    if(this.valid()&&this.state().section==='links')this.patch({accepted:value});
  }
  createLink(slug:string):void {
    if(!this.valid()||this.state().section!=='links')return;
    let value:string;
    try {value=customerLinkSlug(slug);} catch {this.patch({error:'Informe o endereço do estabelecimento, por exemplo spa-da-lu.'});return;}
    // Never start a fresh request while a known request is displayed. The user can
    // deliberately clear its reference to start another relationship.
    if(this.state().reference.trim()||this.state().link)return;
    this.patch({link:null,accepted:false});
    this.run(this.api.createLink(value),result=>{
      this.patch({reference:result.requestId,requestedSlug:value,requestedTenant:result.tenantId});
      this.loadLink(result.requestId,result.tenantId,'Solicitação registrada. Guarde a referência para acompanhar a revisão.');
    },'Não foi possível confirmar o registro. Se não tiver a referência, consulte o estabelecimento antes de repetir.');
  }
  findLink():void {
    if(!this.valid()||this.state().section!=='links')return;
    try {
      const id=customerId(this.state().reference.trim());
      this.patch({reference:id});
      this.loadLink(id,this.state().requestedTenant??undefined);
    }catch {this.patch({link:null,accepted:false,error:'Informe uma referência de solicitação válida.'});}
  }
  confirmLink():void {
    const current=this.state().link;
    if(!this.valid()||this.state().section!=='links'||!this.state().accepted||!current?.canConfirm
      ||current.status!=='APPROVED'||current.linked)return;
    this.patch({link:null,accepted:false});
    this.run(this.api.confirmLink(current.requestId,current.tenantId),()=>{
      this.patch({spas:null,bookings:null,payments:null,filter:null,booking:null,payment:null});
      this.loadLink(current.requestId,current.tenantId,'Relacionamento confirmado. Consulte Meus spas para atualizar a lista.');
    },'Não foi possível confirmar o resultado do vínculo. Consulte novamente a mesma referência.');
  }
  cancelLink():void {
    const current=this.state().link;
    if(!this.valid()||this.state().section!=='links'||!this.state().accepted||current?.status!=='PENDING'||current.linked)return;
    this.patch({link:null,accepted:false});
    this.run(this.api.cancelLink(current.requestId),()=>{
      this.loadLink(current.requestId,current.tenantId,'Cancelamento registrado.');
    },'Não foi possível confirmar o cancelamento. Consulte novamente a mesma referência.');
  }
  private loadLink(id:string,tenantId?:string,message=''):void {
    this.patch({link:null,accepted:false});
    this.run(this.api.linkDetails(id,tenantId),value=>this.patch({link:value,notice:message}),
      message?message+' Não foi possível atualizar a situação; consulte a mesma referência.':undefined);
  }
  reportCopied():void {
    if(this.valid())this.patch({notice:'Referência copiada.',error:''});
  }
  reportCopyFailed():void {
    if(this.valid())this.patch({error:'Não foi possível copiar a referência. Tente novamente.'});
  }
  private valid(requireProfile=true):boolean {
    const value=this.state();
    return !!value.sessionKey&&this.api.session()?.key===value.sessionKey&&!value.busy&&(!requireProfile||!!value.profile);
  }
  private patch(value:Partial<PortalState>):void {this.state.update(old=>({...old,...value}));}
  private stop():void {this.active?.unsubscribe();this.active=undefined;}
  private run<T>(source:Observable<T>,receive:(value:T)=>void,customError?:string):void {
    const key=this.state().sessionKey;
    if(!key||this.api.session()?.key!==key||this.state().busy)return;
    this.stop();
    this.patch({busy:true,error:'',notice:''});
    const tracked=new Subscription();this.active=tracked;
    const current=():boolean=>this.active===tracked&&this.api.session()?.key===key&&this.state().sessionKey===key;
    tracked.add(source.subscribe({
      next:value=>{if(current()){this.patch({busy:false});receive(value);}},
      error:error=>{
        if(!current())return;
        const status=error instanceof HttpErrorResponse?error.status:0;
        if(status===401||status===403){
          this.state.set({...initial(key),error:'Acesso indisponível. Confira sua sessão e tente novamente.'});
          return;
        }
        this.patch({busy:false,error:customError??(status===404?'Registro não encontrado ou indisponível.':
          status===429?'Limite de consultas atingido. Aguarde e tente novamente.':'Não foi possível concluir a consulta. Tente novamente.')});
      }
    }));
  }
}
