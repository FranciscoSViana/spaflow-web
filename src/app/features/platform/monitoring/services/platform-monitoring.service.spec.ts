import {
    provideHttpClient
} from '@angular/common/http';

import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import {
    TestBed
} from '@angular/core/testing';

import {
    firstValueFrom
} from 'rxjs';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it
} from 'vitest';

import {
    environment
} from '../../../../../environments/environment';

import {
    AUTHENTICATION_CONTEXT
} from '../../../../core/auth/context/authentication-context';

import {
    PlatformAuditQueryRequest
} from '../requests/platform-audit-query.request';

import {
    PlatformMonitoringService
} from './platform-monitoring.service';

describe('PlatformMonitoringService', () => {

    let service: PlatformMonitoringService;

    let http: HttpTestingController;

    const baseUrl =
        `${environment.apiUrl}/platform`;

    const summaryUrl =
        `${baseUrl}/dashboard/tenants`;

    const auditUrl =
        `${baseUrl}/audit/events`;

    const id =
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

    const tenantId =
        'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    const summary = {

        total: 10,

        trial: 2,

        active: 5,

        suspended: 1,

        cancelled: 2
    };

    const query: PlatformAuditQueryRequest = {

        from: '2026-12-01T00:00:00Z',

        to: '2026-12-15T00:00:00Z',

        page: 0,

        size: 20
    };

    const event = {

        id,

        source: 'ACCESS',

        actorUserId: id,

        targetUserId: null,

        tenantId,

        action: 'SUPPORT_GRANT_REVOKED',

        outcome: null,

        createdAt: '2026-12-10T10:00:00Z'
    };

    const page = {

        content: [event],

        page: 0,

        size: 20,

        totalElements: 1,

        totalPages: 1
    };

    beforeEach(() => {

        TestBed.configureTestingModule({

            providers: [

                provideHttpClient(),

                provideHttpClientTesting()
            ]
        });

        service =
            TestBed.inject(
                PlatformMonitoringService
            );

        http =
            TestBed.inject(
                HttpTestingController
            );
    });

    afterEach(() => {

        http.verify();
    });

    it('should create the service', () => {

        expect(service).toBeTruthy();
    });

    it('should request tenant summary in platform context', async () => {

        const result = firstValueFrom(
            service.summarizeTenants()
        );

        const request =
            http.expectOne(summaryUrl);

        expect(
            request.request.method
        ).toBe('GET');

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('PLATFORM');

        request.flush(summary);

        expect(
            await result
        ).toEqual(summary);
    });

    it('should return an immutable tenant summary', async () => {

        const result = firstValueFrom(
            service.summarizeTenants()
        );

        http.expectOne(summaryUrl)
            .flush(summary);

        expect(
            Object.isFrozen(await result)
        ).toBe(true);
    });

    it('should discard unexpected summary fields', async () => {

        const result = firstValueFrom(
            service.summarizeTenants()
        );

        http.expectOne(summaryUrl)
            .flush({
                ...summary,
                unexpected: 'hidden'
            });

        expect(
            await result
        ).toEqual(summary);
    });

    it('should reject inconsistent tenant totals', async () => {

        const result = firstValueFrom(
            service.summarizeTenants()
        );

        const assertion =
            expect(result).rejects.toThrow(
                'Invalid platform tenant summary response.'
            );

        http.expectOne(summaryUrl)
            .flush({
                ...summary,
                total: 999
            });

        await assertion;
    });

    it('should reject null tenant summary', async () => {

        const result = firstValueFrom(
            service.summarizeTenants()
        );

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(summaryUrl)
            .flush(null);

        await assertion;
    });

    it('should reject unexpected successful status', async () => {

        const result = firstValueFrom(
            service.summarizeTenants()
        );

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(summaryUrl)
            .flush(
                summary,
                {
                    status: 201,
                    statusText: 'Created'
                }
            );

        await assertion;
    });

    it.each([
        401,
        403,
        500,
        503
    ])(
        'should propagate HTTP error %s',
        async status => {

            const result = firstValueFrom(
                service.summarizeTenants()
            );

            const assertion =
                expect(result).rejects.toMatchObject({
                    status
                });

            http.expectOne(summaryUrl)
                .flush(
                    {},
                    {
                        status,
                        statusText: 'Error'
                    }
                );

            await assertion;
        }
    );

    it('should query audit events using platform context', async () => {

        const result = firstValueFrom(
            service.findAuditEvents(query)
        );

        const request =
            http.expectOne(
                candidate =>
                    candidate.url === auditUrl
            );

        expect(
            request.request.method
        ).toBe('GET');

        expect(
            request.request.context.get(
                AUTHENTICATION_CONTEXT
            )
        ).toBe('PLATFORM');

        expect(
            request.request.params.get('from')
        ).toBe(query.from);

        expect(
            request.request.params.get('to')
        ).toBe(query.to);

        expect(
            request.request.params.get('page')
        ).toBe('0');

        expect(
            request.request.params.get('size')
        ).toBe('20');

        request.flush(page);

        expect(
            await result
        ).toEqual(page);
    });

    it('preserves authorized audit identities without exposing additional UUIDs', async () => {
        const result = firstValueFrom(service.findAuditEvents(query));
        const enriched = { ...page, content: [{ ...event,
            actorIdentity: { recordNumber: '3', name: 'Ana Oliveira' },
            tenantIdentity: { recordNumber: '2', name: 'Spa Homologação' },
            targetIdentity: null
        }] };
        http.expectOne(candidate => candidate.url === auditUrl).flush(enriched);
        const actual = await result;
        expect(actual).toEqual(enriched);
        expect(Object.isFrozen(actual.content[0].actorIdentity)).toBe(true);
    });

    it('should send all optional filters', async () => {

        const result = firstValueFrom(
            service.findAuditEvents({

                ...query,

                source: 'ACCESS',

                tenantId: tenantId.toUpperCase(),

                actorUserId: id.toUpperCase(),

                action: event.action
            })
        );

        const request =
            http.expectOne(
                candidate =>
                    candidate.url === auditUrl
            );

        const params =
            request.request.params;

        expect(
            params.get('source')
        ).toBe('ACCESS');

        expect(
            params.get('tenantId')
        ).toBe(tenantId);

        expect(
            params.get('actorUserId')
        ).toBe(id);

        expect(
            params.get('action')
        ).toBe(event.action);

        request.flush(page);

        expect(
            await result
        ).toEqual(page);
    });

    it('should omit undefined optional filters', async () => {

        const result = firstValueFrom(
            service.findAuditEvents(query)
        );

        const request =
            http.expectOne(
                candidate =>
                    candidate.url === auditUrl
            );

        const params =
            request.request.params;

        expect(
            params.has('source')
        ).toBe(false);

        expect(
            params.has('tenantId')
        ).toBe(false);

        expect(
            params.has('actorUserId')
        ).toBe(false);

        expect(
            params.has('action')
        ).toBe(false);

        request.flush(page);

        await result;
    });

    it('should reject invalid query without HTTP request', async () => {

        await expect(

            firstValueFrom(
                service.findAuditEvents({
                    ...query,
                    size: 101
                })
            )

        ).rejects.toThrow(
            'Invalid platform audit query.'
        );

        http.expectNone(
            request =>
                request.url === auditUrl
        );
    });

    it('should reject malformed audit response', async () => {

        const result = firstValueFrom(
            service.findAuditEvents(query)
        );

        const assertion =
            expect(result).rejects.toThrow(
                'Invalid platform audit page response.'
            );

        http.expectOne(
            request =>
                request.url === auditUrl
        ).flush({
            ...page,
            totalPages: 99
        });

        await assertion;
    });

    it('should reject events that do not match filters', async () => {

        const result = firstValueFrom(
            service.findAuditEvents({
                ...query,
                source: 'SECURITY'
            })
        );

        const assertion =
            expect(result).rejects.toThrow();

        http.expectOne(
            request =>
                request.url === auditUrl
        ).flush(page);

        await assertion;
    });

    it('should return immutable audit page and events', async () => {

        const result = firstValueFrom(
            service.findAuditEvents(query)
        );

        http.expectOne(
            request =>
                request.url === auditUrl
        ).flush(page);

        const response = await result;

        expect(
            Object.isFrozen(response)
        ).toBe(true);

        expect(
            Object.isFrozen(response.content)
        ).toBe(true);

        expect(
            Object.isFrozen(response.content[0])
        ).toBe(true);
    });

    it('should discard unexpected audit details', async () => {

        const result = firstValueFrom(
            service.findAuditEvents(query)
        );

        http.expectOne(
            request =>
                request.url === auditUrl
        ).flush({

            ...page,

            content: [

                {
                    ...event,

                    details: {
                        sensitive: 'hidden'
                    },

                    ipAddress: '127.0.0.1',

                    userAgent: 'hidden'
                }
            ]
        });

        expect(
            await result
        ).toEqual(page);
    });

    it('should accept an empty audit page', async () => {

        const emptyPage = {

            content: [],

            page: 0,

            size: 20,

            totalElements: 0,

            totalPages: 0
        };

        const result = firstValueFrom(
            service.findAuditEvents(query)
        );

        http.expectOne(
            request =>
                request.url === auditUrl
        ).flush(emptyPage);

        expect(
            await result
        ).toEqual(emptyPage);
    });

    it('should cancel pending request on unsubscribe', () => {

        const subscription =
            service.findAuditEvents(query)
                .subscribe();

        const request =
            http.expectOne(
                candidate =>
                    candidate.url === auditUrl
            );

        subscription.unsubscribe();

        expect(
            request.cancelled
        ).toBe(true);
    });

    it('should not request data before subscription', () => {

        service.summarizeTenants();

        service.findAuditEvents(query);

        http.expectNone(summaryUrl);

        http.expectNone(
            request =>
                request.url === auditUrl
        );
    });
});
