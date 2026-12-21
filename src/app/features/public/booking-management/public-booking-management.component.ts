import { Component, HostListener, inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { distinctUntilChanged, map, Subscription } from 'rxjs';
import { PublicBookingManagementService } from '../services/public-booking-management.service';
import { PublicBookingManagementFlow } from './public-booking-management-flow';

@Component({
  selector: 'app-public-booking-management',
  standalone: false,
  templateUrl: './public-booking-management.component.html',
  styleUrl: './public-booking-management.component.scss'
})
export class PublicBookingManagementComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  readonly flow = new PublicBookingManagementFlow(inject(PublicBookingManagementService));
  private subscription?: Subscription;

  ngOnInit(): void {
    this.subscription = (this.route.parent?.paramMap ?? this.route.paramMap).pipe(map(params => params.get('slug') ?? ''), distinctUntilChanged())
      .subscribe(slug => this.flow.open(slug));
  }
  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
    this.flow.reset();
  }
  @HostListener('window:beforeunload', ['$event'])
  warnPending(event: BeforeUnloadEvent): void {
    if (this.flow.hasPendingOperation()) { event.preventDefault(); event.returnValue = ''; }
  }
  @HostListener('window:focus')
  focus(): void { this.flow.checkExpiry(); }

  time(value: string, timezone: string): string {
    return new Intl.DateTimeFormat('pt-BR', {hour:'2-digit', minute:'2-digit', timeZone:timezone}).format(new Date(value));
  }
  date(value: string, timezone: string): string {
    return new Intl.DateTimeFormat('pt-BR', {dateStyle:'short', timeZone:timezone}).format(new Date(value));
  }
  localDate(value: string): string {
    return value.split('-').reverse().join('/');
  }
  money(value: number): string {
    return new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'}).format(value);
  }
}
