import {
    CanDeactivateFn
} from '@angular/router';

import {
    AccessNavigationState
} from '../models/access-navigation-state.model';

export const accessPendingOperationGuard:
    CanDeactivateFn<AccessNavigationState> =

    component => {

        if (component.executing()) {

            return false;
        }

        const confirmation =
            component.confirmation();

        return confirmation === null

            || confirmation === undefined

            || confirmation === false;
    };
    