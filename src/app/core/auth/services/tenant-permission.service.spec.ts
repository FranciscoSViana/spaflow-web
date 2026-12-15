import {
    signal
} from '@angular/core';

import {
    TestBed
} from '@angular/core/testing';

import {
    provideHttpClient
} from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import {
    firstValueFrom
} from 'rxjs';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import {
    environment
} from '../../../../environments/environment';

import {
    AUTHENTICATION_CONTEXT
} from '../context/authentication-context';

import {
    AuthenticatedUser
} from '../models/auth';

import {
    AuthService
} from './auth';

import {
    TenantPermissionService
} from './tenant-permission.service';

describe('TenantPermissionService', () => {

    const userId: string =
        '33333333-3333-4333-8333-333333333333';

    const tenantId: string =
        '11111111-1111-4111-8111-111111111111';

    const anotherTenantId: string =
        '22222222-2222-4222-8222-222222222222';

    const anotherUserId: string =
        '44444444-4444-4444-8444-444444444444';

    const readPermission: string =
        'tenant.services.read';

    const managePermission: string =
        'tenant.services.manage';

    const endpoint: string =
        `${environment.apiUrl}/access/me/permissions`;

    let service: TenantPermissionService;

    let http: HttpTestingController;

    const authenticated = signal<boolean>(true);

    const sessionGeneration = signal<number>(1);

    const currentUser =
        signal<AuthenticatedUser | null>(null);

    function user(
        currentTenantId: string = tenantId,
        currentUserId: string = userId
    ): AuthenticatedUser {

        return {
            userId: currentUserId,
            tenantId: currentTenantId,
            fullName: 'Usuario de teste',
            email: 'usuario@example.invalid',
            role: 'TENANT_OWNER',
            context: 'TENANT'
        };
    }

    function response(
        permissions: readonly string[] = [readPermission],
        currentTenantId: string = tenantId,
        currentUserId: string = userId
    ): Record<string, unknown> {

        return {
            userId: currentUserId,
            tenantId: currentTenantId,
            permissions
        };
    }

    async function load(
        permissions: readonly string[] = [readPermission]
    ): Promise<void> {

        const result = firstValueFrom(service.load());

        http.expectOne(endpoint).flush(
            response(permissions)
        );

        await result;
    }

    beforeEach(() => {

        authenticated.set(true);

        sessionGeneration.set(1);

        currentUser.set(user());

        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                TenantPermissionService,
                {
                    provide: AuthService,
                    useValue: {
                        user: vi.fn(() => currentUser()),
                        isAuthenticated: vi.fn(
                            () => authenticated()
                        ),
                        generation: vi.fn(
                            () => sessionGeneration()
                        )
                    }
                }
            ]
        });

        service = TestBed.inject(
            TenantPermissionService
        );

        http = TestBed.inject(
            HttpTestingController
        );
    });

    afterEach(() => {

        http.verify();

        TestBed.resetTestingModule();

        vi.restoreAllMocks();
    });

    it('should create the service', () => {

        expect(service).toBeTruthy();
    });

    it('should initialize without permissions', () => {

        expect(service.status()).toBe('idle');

        expect(service.ready()).toBe(false);

        expect(service.loading()).toBe(false);

        expect(service.permissions()).toEqual([]);
    });

    it('should deny permission before loading', () => {

        expect(
            service.hasPermission(readPermission)
        ).toBe(false);
    });

    it('should not grant implicit owner permissions', () => {

        expect(currentUser()?.role).toBe('TENANT_OWNER');

        expect(
            service.hasPermission(managePermission)
        ).toBe(false);
    });

    it('should defer HTTP until subscription', () => {

        service.load();

        http.expectNone(endpoint);

        expect(service.status()).toBe('idle');
    });

    it('should request permissions using GET', async () => {

        const result = firstValueFrom(service.load());

        const request = http.expectOne(endpoint);

        expect(request.request.method).toBe('GET');

        expect(request.request.body).toBeNull();

        expect(request.request.params.keys()).toEqual([]);

        request.flush(response());

        await result;
    });

    it('should use explicit TENANT context', async () => {

        const result = firstValueFrom(service.load());

        const request = http.expectOne(endpoint);

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('TENANT');

        request.flush(response());

        await result;
    });

    it('should not send session identifiers in the URL', async () => {

        const result = firstValueFrom(service.load());

        const request = http.expectOne(endpoint);

        expect(request.request.url).not.toContain(tenantId);

        expect(request.request.url).not.toContain(userId);

        request.flush(response());

        await result;
    });

    it('should use only TENANT session methods', async () => {

        await load();

        const auth = TestBed.inject(AuthService);

        expect(auth.user).toHaveBeenCalledWith('TENANT');

        expect(auth.isAuthenticated)
            .toHaveBeenCalledWith('TENANT');

        expect(auth.generation)
            .toHaveBeenCalledWith('TENANT');
    });

    it('should expose loading state', async () => {

        const result = firstValueFrom(service.load());

        expect(service.status()).toBe('loading');

        expect(service.loading()).toBe(true);

        expect(service.ready()).toBe(false);

        http.expectOne(endpoint).flush(response());

        await result;
    });

    it('should expose ready state after success', async () => {

        await load();

        expect(service.status()).toBe('ready');

        expect(service.ready()).toBe(true);

        expect(service.loading()).toBe(false);

        expect(service.permissions()).toEqual([
            readPermission
        ]);
    });

    it('should allow an effective permission', async () => {

        await load();

        expect(
            service.hasPermission(readPermission)
        ).toBe(true);
    });

    it('should deny an absent permission', async () => {

        await load();

        expect(
            service.hasPermission(managePermission)
        ).toBe(false);
    });

    it('should allow empty effective permissions', async () => {

        await load([]);

        expect(service.ready()).toBe(true);

        expect(service.permissions()).toEqual([]);

        expect(
            service.hasPermission(readPermission)
        ).toBe(false);
    });

    it('should expose immutable permissions', async () => {

        await load();

        expect(
            Object.isFrozen(service.permissions())
        ).toBe(true);
    });

    it('should share concurrent load requests', async () => {

        const first = firstValueFrom(service.load());

        const second = firstValueFrom(service.load());

        http.expectOne(endpoint).flush(response());

        expect(await first).toBe(await second);
    });

    it('should share concurrent refresh requests', async () => {

        await load();

        const first = firstValueFrom(service.refresh());

        const second = firstValueFrom(service.refresh());

        http.expectOne(endpoint).flush(
            response([managePermission])
        );

        expect(await first).toBe(await second);
    });

    it('should share concurrent load and refresh', async () => {

        const first = firstValueFrom(service.load());

        const second = firstValueFrom(service.refresh());

        http.expectOne(endpoint).flush(response());

        expect(await first).toBe(await second);
    });

    it('should reuse permissions for the current session', async () => {

        await load();

        const result = await firstValueFrom(
            service.load()
        );

        http.expectNone(endpoint);

        expect(result.permissions).toEqual([
            readPermission
        ]);
    });

    it('should request fresh permissions on refresh', async () => {

        await load();

        const result = firstValueFrom(
            service.refresh()
        );

        http.expectOne(endpoint).flush(
            response([managePermission])
        );

        await result;

        expect(
            service.hasPermission(readPermission)
        ).toBe(false);

        expect(
            service.hasPermission(managePermission)
        ).toBe(true);
    });

    it('should deny previous permissions during refresh', async () => {

        await load();

        const result = firstValueFrom(
            service.refresh()
        );

        expect(service.permissions()).toEqual([]);

        expect(
            service.hasPermission(readPermission)
        ).toBe(false);

        http.expectOne(endpoint).flush(response());

        await result;
    });

    it('should deny access immediately after logout', async () => {

        await load();

        authenticated.set(false);

        currentUser.set(null);

        sessionGeneration.update(value => value + 1);

        expect(service.status()).toBe('idle');

        expect(service.permissions()).toEqual([]);

        expect(
            service.hasPermission(readPermission)
        ).toBe(false);
    });

    it('should reject unauthenticated requests', async () => {

        authenticated.set(false);

        await expect(
            firstValueFrom(service.load())
        ).rejects.toThrow();

        http.expectNone(endpoint);
    });

    it('should reject a missing authenticated user', async () => {

        currentUser.set(null);

        await expect(
            firstValueFrom(service.load())
        ).rejects.toThrow();

        http.expectNone(endpoint);
    });

    it('should reject invalid user identifiers', async () => {

        currentUser.set(
            user(tenantId, 'invalid-user')
        );

        await expect(
            firstValueFrom(service.load())
        ).rejects.toThrow();

        http.expectNone(endpoint);
    });

    it('should reject invalid tenant identifiers', async () => {

        currentUser.set(
            user('invalid-tenant')
        );

        await expect(
            firstValueFrom(service.load())
        ).rejects.toThrow();

        http.expectNone(endpoint);
    });

    it('should reject invalid session generation', async () => {

        sessionGeneration.set(-1);

        await expect(
            firstValueFrom(service.load())
        ).rejects.toThrow();

        http.expectNone(endpoint);
    });

    it('should reject PLATFORM identity', async () => {

        currentUser.set({
            ...user(),
            context: 'PLATFORM',
            role: 'PLATFORM_OWNER'
        });

        await expect(
            firstValueFrom(service.load())
        ).rejects.toThrow();

        http.expectNone(endpoint);
    });

    it('should reject CUSTOMER identity', async () => {

        currentUser.set({
            ...user(),
            context: 'CUSTOMER',
            role: 'CUSTOMER'
        });

        await expect(
            firstValueFrom(service.load())
        ).rejects.toThrow();

        http.expectNone(endpoint);
    });

    it('should invalidate permissions on tenant change', async () => {

        await load();

        currentUser.set(user(anotherTenantId));

        sessionGeneration.update(value => value + 1);

        expect(service.ready()).toBe(false);

        expect(service.permissions()).toEqual([]);
    });

    it('should invalidate permissions on user change', async () => {

        await load();

        currentUser.set(
            user(tenantId, anotherUserId)
        );

        expect(service.ready()).toBe(false);

        expect(service.permissions()).toEqual([]);
    });

    it('should invalidate permissions on generation change', async () => {

        await load();

        sessionGeneration.update(value => value + 1);

        expect(service.status()).toBe('idle');

        expect(
            service.hasPermission(readPermission)
        ).toBe(false);
    });

    it('should reject responses from another tenant', async () => {

        const result = firstValueFrom(service.load());

        const assertion = expect(result).rejects.toThrow();

        http.expectOne(endpoint).flush(
            response([readPermission], anotherTenantId)
        );

        await assertion;

        expect(service.status()).toBe('error');

        expect(service.permissions()).toEqual([]);
    });

    it('should reject responses from another user', async () => {

        const result = firstValueFrom(service.load());

        const assertion = expect(result).rejects.toThrow();

        http.expectOne(endpoint).flush(
            response(
                [readPermission],
                tenantId,
                anotherUserId
            )
        );

        await assertion;

        expect(service.status()).toBe('error');
    });

    it('should reject platform permissions in responses', async () => {

        const result = firstValueFrom(service.load());

        const assertion = expect(result).rejects.toThrow();

        http.expectOne(endpoint).flush(
            response([
                readPermission,
                'platform.tenants.manage'
            ])
        );

        await assertion;

        expect(service.permissions()).toEqual([]);
    });

    it('should reject invalid HTTP success status', async () => {

        const result = firstValueFrom(service.load());

        const assertion = expect(result).rejects.toThrow();

        http.expectOne(endpoint).flush(
            response(),
            {
                status: 201,
                statusText: 'Created'
            }
        );

        await assertion;

        expect(service.status()).toBe('error');
    });

    it.each([
        400,
        401,
        403,
        404,
        429,
        500,
        503
    ])('should fail closed after HTTP %s', async status => {

        const result = firstValueFrom(service.load());

        const assertion = expect(result).rejects.toThrow();

        http.expectOne(endpoint).flush(
            {},
            {
                status,
                statusText: 'Request failed'
            }
        );

        await assertion;

        expect(service.status()).toBe('error');

        expect(service.ready()).toBe(false);

        expect(service.permissions()).toEqual([]);

        expect(
            service.hasPermission(readPermission)
        ).toBe(false);
    });

    it('should clear previous permissions after refresh failure', async () => {

        await load();

        const result = firstValueFrom(service.refresh());

        const assertion = expect(result).rejects.toThrow();

        http.expectOne(endpoint).flush(
            {},
            {
                status: 503,
                statusText: 'Unavailable'
            }
        );

        await assertion;

        expect(service.permissions()).toEqual([]);

        expect(service.ready()).toBe(false);
    });

    it('should allow retry after failure', async () => {

        const first = firstValueFrom(service.load());

        const assertion = expect(first).rejects.toThrow();

        http.expectOne(endpoint).flush(
            {},
            {
                status: 500,
                statusText: 'Error'
            }
        );

        await assertion;

        const second = firstValueFrom(service.load());

        http.expectOne(endpoint).flush(response());

        await second;

        expect(service.ready()).toBe(true);
    });

    it('should discard a response received after logout', async () => {

        const result = firstValueFrom(service.load());

        const assertion = expect(result).rejects.toThrow();

        const request = http.expectOne(endpoint);

        authenticated.set(false);

        currentUser.set(null);

        sessionGeneration.update(value => value + 1);

        request.flush(response());

        await assertion;

        expect(service.status()).toBe('idle');

        expect(service.permissions()).toEqual([]);
    });

    it('should discard a response from a previous generation', async () => {

        const result = firstValueFrom(service.load());

        const assertion = expect(result).rejects.toThrow();

        const request = http.expectOne(endpoint);

        sessionGeneration.update(value => value + 1);

        request.flush(response());

        await assertion;

        expect(service.ready()).toBe(false);
    });

    it('should not overwrite a new tenant with an old response', async () => {

        const first = firstValueFrom(service.load());

        const assertion = expect(first).rejects.toThrow();

        const oldRequest = http.expectOne(endpoint);

        currentUser.set(user(anotherTenantId));

        sessionGeneration.update(value => value + 1);

        const second = firstValueFrom(service.load());

        http.expectOne(endpoint).flush(
            response([managePermission], anotherTenantId)
        );

        await second;

        oldRequest.flush(response());

        await assertion;

        expect(service.ready()).toBe(true);

        expect(service.permissions()).toEqual([
            managePermission
        ]);
    });

    it('should not clear new permissions after an old HTTP failure', async () => {

        const first = firstValueFrom(service.load());

        const assertion = expect(first).rejects.toThrow();

        const oldRequest = http.expectOne(endpoint);

        currentUser.set(user(anotherTenantId));

        sessionGeneration.update(value => value + 1);

        const second = firstValueFrom(service.load());

        http.expectOne(endpoint).flush(
            response([managePermission], anotherTenantId)
        );

        await second;

        oldRequest.flush(
            {},
            {
                status: 403,
                statusText: 'Forbidden'
            }
        );

        await assertion;

        expect(service.ready()).toBe(true);

        expect(service.permissions()).toEqual([
            managePermission
        ]);
    });

    it('should invalidate loaded permissions explicitly', async () => {

        await load();

        service.invalidate();

        expect(service.status()).toBe('idle');

        expect(service.permissions()).toEqual([]);
    });

    it('should reject a response after explicit invalidation', async () => {

        const result = firstValueFrom(service.load());

        const assertion = expect(result).rejects.toThrow();

        const request = http.expectOne(endpoint);

        service.invalidate();

        request.flush(response());

        await assertion;

        expect(service.status()).toBe('idle');
    });

    it('should not overwrite a newer request after invalidation', async () => {

        const first = firstValueFrom(service.load());

        const assertion = expect(first).rejects.toThrow();

        const oldRequest = http.expectOne(endpoint);

        service.invalidate();

        const second = firstValueFrom(service.load());

        http.expectOne(endpoint).flush(
            response([managePermission])
        );

        await second;

        oldRequest.flush(response());

        await assertion;

        expect(service.permissions()).toEqual([
            managePermission
        ]);
    });

    it('should allow any matching permission', async () => {

        await load();

        expect(
            service.hasAnyPermission([
                readPermission,
                managePermission
            ])
        ).toBe(true);
    });

    it('should deny any when no permission matches', async () => {

        await load();

        expect(
            service.hasAnyPermission([
                managePermission
            ])
        ).toBe(false);
    });

    it('should allow all matching permissions', async () => {

        await load([
            readPermission,
            managePermission
        ]);

        expect(
            service.hasAllPermissions([
                readPermission,
                managePermission
            ])
        ).toBe(true);
    });

    it('should deny all when one permission is missing', async () => {

        await load();

        expect(
            service.hasAllPermissions([
                readPermission,
                managePermission
            ])
        ).toBe(false);
    });

    it('should deny empty permission requirements', async () => {

        await load();

        expect(
            service.hasAnyPermission([])
        ).toBe(false);

        expect(
            service.hasAllPermissions([])
        ).toBe(false);
    });

    it('should deny invalid permission requirements', async () => {

        await load();

        expect(
            service.hasPermission('tenant.*')
        ).toBe(false);

        expect(
            service.hasAnyPermission([
                readPermission,
                'platform.tenants.read'
            ])
        ).toBe(false);

        expect(
            service.hasAllPermissions([
                readPermission,
                'tenant.*'
            ])
        ).toBe(false);
    });

    it('should deny sparse permission requirements', async () => {

        await load();

        const permissions: string[] = new Array(2);

        permissions[0] = readPermission;

        expect(
            service.hasAnyPermission(permissions)
        ).toBe(false);

        expect(
            service.hasAllPermissions(permissions)
        ).toBe(false);
    });

    it('should deny any and all before loading', () => {

        expect(
            service.hasAnyPermission([readPermission])
        ).toBe(false);

        expect(
            service.hasAllPermissions([readPermission])
        ).toBe(false);
    });

    it('should not expose permissions through mutable response arrays', async () => {

        const permissions: string[] = [
            readPermission
        ];

        const result = firstValueFrom(service.load());

        http.expectOne(endpoint).flush(
            response(permissions)
        );

        await result;

        permissions.push(managePermission);

        expect(
            service.hasPermission(managePermission)
        ).toBe(false);
    });

    it('should keep a shared request when one consumer unsubscribes', async () => {

        const subscription = service.load().subscribe();

        const request = http.expectOne(endpoint);

        const result = firstValueFrom(service.load());

        subscription.unsubscribe();

        expect(request.cancelled).toBe(false);

        request.flush(response());

        await result;

        expect(service.ready()).toBe(true);
    });

    it('should re-evaluate the session when a load observable is reused', async () => {

        const observable = service.load();

        const first = firstValueFrom(observable);

        http.expectOne(endpoint).flush(response());

        await first;

        currentUser.set(user(anotherTenantId));

        sessionGeneration.update(value => value + 1);

        const second = firstValueFrom(observable);

        http.expectOne(endpoint).flush(
            response([managePermission], anotherTenantId)
        );

        await second;

        expect(service.permissions()).toEqual([
            managePermission
        ]);
    });

    it('should fail closed when the request times out', async () => {

        vi.useFakeTimers();

        try {

            const result = firstValueFrom(service.load());

            const assertion =
                expect(result).rejects.toThrow();

            const request = http.expectOne(endpoint);

            await vi.advanceTimersByTimeAsync(15001);

            await assertion;

            expect(request.cancelled).toBe(true);

            expect(service.status()).toBe('error');

            expect(service.permissions()).toEqual([]);

        } finally {

            vi.useRealTimers();
        }
    });
});
