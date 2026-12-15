import {
    computed,
    inject,
    Injectable,
    signal
} from '@angular/core';

import {
    HttpClient
} from '@angular/common/http';

import {
    Observable,
    catchError,
    defer,
    finalize,
    map,
    of,
    shareReplay,
    throwError,
    timeout
} from 'rxjs';

import {
    environment
} from '../../../../environments/environment';

import {
    withAuthenticationContext
} from '../context/authentication-context';

import {
    TenantEffectivePermissions
} from '../models/tenant-effective-permissions.model';

import {
    TenantPermissionSession,
    isSameTenantPermissionSession
} from '../models/tenant-permission-session.model';

import {
    INITIAL_TENANT_PERMISSION_STATE,
    TenantPermissionState
} from '../models/tenant-permission-state.model';

import {
    isTenantPermissionCode,
    isTenantPermissionUuid,
    normalizeTenantEffectivePermissions
} from '../validators/tenant-permission-response.validator';

import {
    AuthService
} from './auth';

interface TenantPermissionRequest {

    readonly id: number;

    readonly session: TenantPermissionSession;

    readonly observable: Observable<TenantEffectivePermissions>;
}

const EMPTY_PERMISSIONS: readonly string[] =
    Object.freeze([]);

const REQUEST_TIMEOUT_MS: number = 15000;

@Injectable({
    providedIn: 'root'
})
export class TenantPermissionService {

    private readonly http = inject(HttpClient);

    private readonly auth = inject(AuthService);

    private readonly endpoint: string =
        `${environment.apiUrl}/access/me/permissions`;

    private readonly internalState =
        signal<TenantPermissionState>(
            INITIAL_TENANT_PERMISSION_STATE
        );

    private requestSequence: number = 0;

    private activeRequest: TenantPermissionRequest | null = null;

    readonly state = computed<TenantPermissionState>(() => {

        const current = this.currentSession();

        const stored = this.internalState();

        if (!isSameTenantPermissionSession(
            current,
            stored.session
        )) {

            return INITIAL_TENANT_PERMISSION_STATE;
        }

        return stored;
    });

    readonly status = computed(() =>
        this.state().status
    );

    readonly ready = computed<boolean>(() =>
        this.status() === 'ready'
    );

    readonly loading = computed<boolean>(() =>
        this.status() === 'loading'
    );

    readonly permissions = computed<readonly string[]>(() => {

        const state = this.state();

        return state.status === 'ready'
            ? state.data.permissions
            : EMPTY_PERMISSIONS;
    });

    private readonly permissionIndex =
        computed<ReadonlySet<string>>(() =>
            new Set<string>(this.permissions())
        );

    load(): Observable<TenantEffectivePermissions> {

        return defer(() =>
            this.resolvePermissions(false)
        );
    }

    refresh(): Observable<TenantEffectivePermissions> {

        return defer(() =>
            this.resolvePermissions(true)
        );
    }

    invalidate(): void {

        this.requestSequence++;

        this.activeRequest = null;

        this.internalState.set(
            INITIAL_TENANT_PERMISSION_STATE
        );
    }

    hasPermission(permission: string): boolean {

        return this.ready()
            && isTenantPermissionCode(permission)
            && this.permissionIndex().has(permission);
    }

    hasAnyPermission(
        permissions: readonly string[]
    ): boolean {

        if (!this.ready()
            || !Array.isArray(permissions)
            || permissions.length === 0) {

            return false;
        }

        if (!Array.from(permissions).every(
            isTenantPermissionCode
        )) {
            return false;
        }

        return permissions.some(permission =>
            this.permissionIndex().has(permission)
        );
    }

    hasAllPermissions(
        permissions: readonly string[]
    ): boolean {

        if (!this.ready()
            || !Array.isArray(permissions)
            || permissions.length === 0) {

            return false;
        }

        if (!Array.from(permissions).every(
            isTenantPermissionCode
        )) {
            return false;
        }

        return permissions.every(permission =>
            this.permissionIndex().has(permission)
        );
    }

    private resolvePermissions(
        forceRefresh: boolean
    ): Observable<TenantEffectivePermissions> {

        const session = this.currentSession();

        if (session === null) {

            this.invalidate();

            return throwError(() =>
                this.sessionUnavailable()
            );
        }

        const active = this.activeRequest;

        if (active !== null) {

            if (isSameTenantPermissionSession(
                active.session,
                session
            )) {

                return active.observable;
            }

            this.invalidate();
        }

        const state = this.state();

        if (!forceRefresh && state.status === 'ready') {

            return of(state.data);
        }

        return this.startRequest(session);
    }

    private startRequest(
        session: TenantPermissionSession
    ): Observable<TenantEffectivePermissions> {

        const requestId: number =
            ++this.requestSequence;

        this.internalState.set(
            Object.freeze({
                status: 'loading',
                session,
                data: null
            })
        );

        const observable:
            Observable<TenantEffectivePermissions> =
            this.http.get<unknown>(
                this.endpoint,
                {
                    context:
                        withAuthenticationContext('TENANT'),
                    observe: 'response'
                }
            ).pipe(

                timeout({
                    first: REQUEST_TIMEOUT_MS
                }),

                map(response => {

                    this.assertCurrentRequest(
                        requestId,
                        session
                    );

                    if (response.status !== 200) {

                        throw new Error(
                            'Status de permissões inválido.'
                        );
                    }

                    const data =
                        normalizeTenantEffectivePermissions(
                            response.body,
                            session
                        );

                    this.assertCurrentRequest(
                        requestId,
                        session
                    );

                    this.internalState.set(
                        Object.freeze({
                            status: 'ready',
                            session,
                            data
                        })
                    );

                    return data;
                }),

                catchError((error: unknown) => {

                    if (!this.isCurrentRequest(
                        requestId,
                        session
                    )) {

                        return throwError(() =>
                            this.sessionUnavailable()
                        );
                    }

                    this.internalState.set(
                        Object.freeze({
                            status: 'error',
                            session,
                            data: null
                        })
                    );

                    return throwError(() => error);
                }),

                finalize(() => {

                    if (this.activeRequest?.id
                        === requestId) {

                        this.activeRequest = null;
                    }
                }),

                shareReplay({
                    bufferSize: 1,
                    refCount: false
                })
            );

        this.activeRequest = Object.freeze({
            id: requestId,
            session,
            observable
        });

        return observable;
    }

    private currentSession():
        TenantPermissionSession | null {

        if (!this.auth.isAuthenticated('TENANT')) {
            return null;
        }

        const user = this.auth.user('TENANT');

        if (user === null
            || user.context !== 'TENANT'
            || !isTenantPermissionUuid(user.userId)
            || !isTenantPermissionUuid(user.tenantId)) {

            return null;
        }

        const generation: number =
            this.auth.generation('TENANT');

        if (!Number.isSafeInteger(generation)
            || generation < 0) {

            return null;
        }

        return Object.freeze({
            userId: user.userId,
            tenantId: user.tenantId,
            generation
        });
    }

    private isCurrentRequest(
        requestId: number,
        session: TenantPermissionSession
    ): boolean {

        return this.requestSequence === requestId
            && isSameTenantPermissionSession(
                session,
                this.currentSession()
            );
    }

    private assertCurrentRequest(
        requestId: number,
        session: TenantPermissionSession
    ): void {

        if (!this.isCurrentRequest(
            requestId,
            session
        )) {

            throw this.sessionUnavailable();
        }
    }

    private sessionUnavailable(): Error {

        return new Error(
            'Sessão de permissões indisponível ou substituída.'
        );
    }
}
