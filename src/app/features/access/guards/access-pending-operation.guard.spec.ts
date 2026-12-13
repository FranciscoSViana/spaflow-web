import {
    signal
} from '@angular/core';

import {
    ActivatedRouteSnapshot,
    RouterStateSnapshot
} from '@angular/router';

import {
    accessPendingOperationGuard
} from './access-pending-operation.guard';

import {
    AccessNavigationState
} from '../models/access-navigation-state.model';

describe('AccessPendingOperationGuard', () => {

    const route =
        new ActivatedRouteSnapshot();

    const currentState =
        {} as RouterStateSnapshot;

    const nextState =
        {} as RouterStateSnapshot;

    function evaluate(
        executing: boolean,
        confirmation: unknown
    ) {

        const component: AccessNavigationState = {

            executing: signal(executing),

            confirmation: signal(confirmation)
        };

        return accessPendingOperationGuard(

            component,

            route,

            currentState,

            nextState
        );
    }

    it('deve permitir navegação sem operação pendente', () => {

        expect(
            evaluate(false, null)
        ).toBe(true);
    });

    it('deve bloquear durante execução', () => {

        expect(
            evaluate(true, null)
        ).toBe(false);
    });

    it('deve bloquear durante confirmação', () => {

        expect(
            evaluate(false, {
                type: 'CREATE_ROLE'
            })
        ).toBe(false);
    });

    it('deve bloquear execução com confirmação', () => {

        expect(
            evaluate(true, {
                type: 'ASSIGN_USER_ROLE'
            })
        ).toBe(false);
    });

    it('deve permitir confirmação cancelada', () => {

        expect(
            evaluate(false, false)
        ).toBe(true);
    });

    it('deve permitir confirmação ausente', () => {

        expect(
            evaluate(false, undefined)
        ).toBe(true);
    });

    it('deve bloquear confirmação booleana ativa', () => {

        expect(
            evaluate(false, true)
        ).toBe(false);
    });

    it('deve avaliar o estado atual da operação', () => {

        const executing = signal(true);

        const confirmation = signal<unknown>(null);

        const component: AccessNavigationState = {

            executing,

            confirmation
        };

        expect(
            accessPendingOperationGuard(
                component,
                route,
                currentState,
                nextState
            )
        ).toBe(false);

        executing.set(false);

        expect(
            accessPendingOperationGuard(
                component,
                route,
                currentState,
                nextState
            )
        ).toBe(true);
    });

    it('deve permitir navegação após cancelar confirmação', () => {

        const confirmation = signal<unknown>({
            type: 'REMOVE_USER_ROLE'
        });

        const component: AccessNavigationState = {

            executing: signal(false),

            confirmation
        };

        expect(
            accessPendingOperationGuard(
                component,
                route,
                currentState,
                nextState
            )
        ).toBe(false);

        confirmation.set(null);

        expect(
            accessPendingOperationGuard(
                component,
                route,
                currentState,
                nextState
            )
        ).toBe(true);
    });
});
