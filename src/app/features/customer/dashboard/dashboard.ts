import { Component, effect, inject, OnDestroy, untracked } from '@angular/core';
import { CustomerPortalService } from '../services/customer-portal.service';
import { CustomerPortalFlow } from './customer-portal-flow';
import type { CustomerBookingStatus, CustomerLinkState, CustomerPaymentMethod, CustomerPaymentSource,
  CustomerPaymentStatus, CustomerSpaStatus } from '../models/customer-portal.model';

const BOOKINGS:Record<CustomerBookingStatus,string>={PENDING_CONFIRMATION:'Aguardando confirmação',CONFIRMED:'Confirmado',
  CANCELLED:'Cancelado',COMPLETED:'Concluído',NO_SHOW:'Não compareceu',EXPIRED:'Expirado'};
const SPAS:Record<CustomerSpaStatus,string>={TRIAL:'Em avaliação',ACTIVE:'Ativo',SUSPENDED:'Suspenso',CANCELLED:'Cancelado'};
const PAYMENTS:Record<CustomerPaymentStatus,string>={RECEIVED:'Recebido',REFUNDED:'Estornado',PARTIALLY_REFUNDED:'Estornado parcialmente',
  INCONSISTENT:'Divergência registrada'};
const METHODS:Record<CustomerPaymentMethod,string>={PIX:'Pix',CASH:'Dinheiro',CREDIT_CARD:'Cartão de crédito',DEBIT_CARD:'Cartão de débito',
  BANK_TRANSFER:'Transferência',OTHER:'Outro'};
const SOURCES:Record<CustomerPaymentSource,string>={MANUAL:'Registrado pelo estabelecimento',ONLINE:'Online'};
const LINKS:Record<CustomerLinkState,string>={PENDING:'Aguardando revisão',APPROVED:'Aprovado — requer confirmação',
  REJECTED:'Recusado',CANCELLED:'Cancelado',EXPIRED:'Expirado',CONFIRMED:'Confirmado',AUTHORIZATION_EXPIRED:'Autorização expirada',
  AUTHORIZATION_REVOKED:'Autorização revogada',AUTHORIZATION_UNAVAILABLE:'Autorização indisponível'};

@Component({
  selector:'app-dashboard',standalone:false,templateUrl:'./dashboard.html',styleUrl:'./dashboard.scss'
})
export class Dashboard implements OnDestroy {
  private readonly api=inject(CustomerPortalService);
  readonly portal=new CustomerPortalFlow(this.api);
  private readonly sessionEffect=effect(()=>{
    const key=this.api.session()?.key??null;
    untracked(()=>this.portal.syncSession(key));
  });
  ngOnDestroy():void {this.sessionEffect.destroy();this.portal.destroy();}

  bookingStatus(value:CustomerBookingStatus):string{return BOOKINGS[value];}
  spaStatus(value:CustomerSpaStatus):string{return SPAS[value];}
  paymentStatus(value:CustomerPaymentStatus):string{return PAYMENTS[value];}
  paymentMethod(value:CustomerPaymentMethod):string{return METHODS[value];}
  paymentSource(value:CustomerPaymentSource):string{return SOURCES[value];}
  linkStatus(value:CustomerLinkState):string{return LINKS[value];}
  date(value:string):string {
    return new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(value));
  }
  money(value:number,currency='BRL'):string {
    return new Intl.NumberFormat('pt-BR',{style:'currency',currency}).format(value);
  }
  async copyReference(value:string):Promise<void> {
    const key=this.api.session()?.key;
    if(!key||!value||this.portal.view().busy)return;
    // The browser's clipboard is written only on an explicit user action.
    try {
      await navigator.clipboard.writeText(value);
      if(this.api.session()?.key===key)this.portal.reportCopied();
    }catch {if(this.api.session()?.key===key)this.portal.reportCopyFailed();}
  }
}
