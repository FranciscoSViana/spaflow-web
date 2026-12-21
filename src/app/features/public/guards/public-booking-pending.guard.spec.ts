import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import type { Home } from '../home/home';
import type { PublicBookingManagementComponent } from '../booking-management/public-booking-management.component';
import { pendingPublicBookingGuard, pendingPublicManagementGuard } from './public-booking-pending.guard';

describe('public booking navigation safeguards', () => {
  const route={} as ActivatedRouteSnapshot;
  const state={} as RouterStateSnapshot;
  afterEach(()=>vi.restoreAllMocks());
  it('does not prompt when there is no outstanding mutation', () => {
    const confirm=vi.spyOn(globalThis,'confirm').mockReturnValue(false);
    const home={booking:{hasPendingBooking:()=>false}} as unknown as Home;
    expect(pendingPublicBookingGuard(home,route,state,state)).toBe(true);expect(confirm).not.toHaveBeenCalled();
  });
  it('prevents leaving when pending management operation is not acknowledged', () => {
    const confirm=vi.spyOn(globalThis,'confirm').mockReturnValue(false);
    const management={flow:{hasPendingOperation:()=>true}} as unknown as PublicBookingManagementComponent;
    expect(pendingPublicManagementGuard(management,route,state,state)).toBe(false);expect(confirm).toHaveBeenCalledTimes(1);
  });
  it('allows deliberate departure after a warning', () => {
    vi.spyOn(globalThis,'confirm').mockReturnValue(true);
    const home={booking:{hasPendingBooking:()=>true}} as unknown as Home;
    expect(pendingPublicBookingGuard(home,route,state,state)).toBe(true);
  });
});
