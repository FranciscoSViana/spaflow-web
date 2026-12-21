import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import type { CustomerBookingComponent } from '../booking/customer-booking.component';
import { pendingCustomerBookingGuard } from './customer-booking-pending.guard';

describe('pendingCustomerBookingGuard',()=>{
  afterEach(()=>vi.unstubAllGlobals());
  function leave(pending:boolean):ReturnType<typeof pendingCustomerBookingGuard> {
    const component={flow:{hasPendingBooking:()=>pending}} as unknown as CustomerBookingComponent;
    const current={} as RouterStateSnapshot;
    return pendingCustomerBookingGuard(component,{} as ActivatedRouteSnapshot,current,current);
  }
  it('allows a normal navigation without confirmation',()=>{
    const confirm=vi.fn(()=>false);vi.stubGlobal('confirm',confirm);expect(leave(false)).toBe(true);expect(confirm).not.toHaveBeenCalled();
  });
  it('blocks navigation if the user chooses to preserve an unresolved submission',()=>{
    vi.stubGlobal('confirm',vi.fn(()=>false));expect(leave(true)).toBe(false);
  });
  it('permits deliberate departure after explicit confirmation',()=>{
    vi.stubGlobal('confirm',vi.fn(()=>true));expect(leave(true)).toBe(true);
  });
});
