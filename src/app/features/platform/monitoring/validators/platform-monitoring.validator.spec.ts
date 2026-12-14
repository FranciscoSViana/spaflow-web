import {
    describe,
    expect,
    it
} from 'vitest';

import {
    PlatformAuditEvent
} from '../models/platform-audit-event.model';

import {
    PlatformAuditQueryRequest
} from '../requests/platform-audit-query.request';

import {
    isPlatformAuditEvent,
    isPlatformAuditInstant,
    isPlatformAuditPage,
    isPlatformAuditQuery,
    isPlatformMonitoringUuid,
    isPlatformTenantSummary
} from './platform-monitoring.validator';

describe('PlatformMonitoringValidator', () => {

    const id =
        '11111111-1111-4111-8111-111111111111';

    const tenantId =
        '22222222-2222-4222-8222-222222222222';

    const actorId =
        '33333333-3333-4333-8333-333333333333';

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

    const event: PlatformAuditEvent = {

        id,

        source: 'ACCESS',

        actorUserId: actorId,

        targetUserId: null,

        tenantId,

        action: 'SUPPORT_GRANT_REVOKED',

        outcome: null,

        createdAt: '2026-12-10T10:00:00Z'
    };

    function page(
        content: readonly unknown[] = [event]
    ) {

        return {

            content,

            page: 0,

            size: 20,

            totalElements: content.length,

            totalPages:
                content.length === 0 ? 0 : 1
        };
    }

    describe('UUID validation', () => {

        it('should accept a valid UUID', () => {

            expect(
                isPlatformMonitoringUuid(id)
            ).toBe(true);
        });

        it.each([
            null,
            undefined,
            '',
            'invalid',
            '00000000-0000-0000-0000-000000000000',
            ` ${id}`,
            `${id} `
        ])(
            'should reject invalid UUID %s',
            value => {

                expect(
                    isPlatformMonitoringUuid(value)
                ).toBe(false);
            }
        );
    });

    describe('instant validation', () => {

        it.each([
            '2026-12-10T10:00:00Z',
            '2026-12-10T10:00:00.123Z',
            '2026-12-10T10:00:00.123456Z',
            '2026-12-10T10:00:00.123456789Z'
        ])(
            'should accept UTC instant %s',
            value => {

                expect(
                    isPlatformAuditInstant(value)
                ).toBe(true);
            }
        );

        it.each([
            null,
            '',
            '2026-12-10',
            '2026-02-30T10:00:00Z',
            '2026-12-10T25:00:00Z',
            '2026-12-10T10:00:00',
            '2026-12-10T10:00:00-03:00'
        ])(
            'should reject invalid instant %s',
            value => {

                expect(
                    isPlatformAuditInstant(value)
                ).toBe(false);
            }
        );
    });

    describe('tenant summary', () => {

        it('should accept a consistent summary', () => {

            expect(
                isPlatformTenantSummary(summary)
            ).toBe(true);
        });

        it('should accept zero tenants', () => {

            expect(
                isPlatformTenantSummary({

                    total: 0,

                    trial: 0,

                    active: 0,

                    suspended: 0,

                    cancelled: 0
                })
            ).toBe(true);
        });

        it.each([
            -1,
            1.5,
            NaN,
            Infinity,
            Number.MAX_SAFE_INTEGER + 1,
            '5',
            null
        ])(
            'should reject invalid count %s',
            value => {

                expect(
                    isPlatformTenantSummary({
                        ...summary,
                        active: value
                    })
                ).toBe(false);
            }
        );

        it('should reject inconsistent totals', () => {

            expect(
                isPlatformTenantSummary({
                    ...summary,
                    total: 99
                })
            ).toBe(false);
        });

        it.each([
            null,
            undefined,
            [],
            {},
            'invalid'
        ])(
            'should reject invalid summary %s',
            value => {

                expect(
                    isPlatformTenantSummary(value)
                ).toBe(false);
            }
        );
    });

    describe('audit query', () => {

        it('should accept a valid query', () => {

            expect(
                isPlatformAuditQuery(query)
            ).toBe(true);
        });

        it('should accept all supported filters', () => {

            expect(
                isPlatformAuditQuery({

                    ...query,

                    source: 'ACCESS',

                    tenantId,

                    actorUserId: actorId,

                    action: event.action
                })
            ).toBe(true);
        });

        it.each([
            -1,
            1.5,
            10001,
            Infinity
        ])(
            'should reject invalid page %s',
            value => {

                expect(
                    isPlatformAuditQuery({
                        ...query,
                        page: value
                    })
                ).toBe(false);
            }
        );

        it.each([
            0,
            -1,
            1.5,
            101
        ])(
            'should reject invalid size %s',
            value => {

                expect(
                    isPlatformAuditQuery({
                        ...query,
                        size: value
                    })
                ).toBe(false);
            }
        );

        it('should accept maximum pagination values', () => {

            expect(
                isPlatformAuditQuery({

                    ...query,

                    page: 10000,

                    size: 100
                })
            ).toBe(true);
        });

        it('should reject reversed periods', () => {

            expect(
                isPlatformAuditQuery({

                    ...query,

                    from: query.to,

                    to: query.from
                })
            ).toBe(false);
        });

        it('should reject empty periods', () => {

            expect(
                isPlatformAuditQuery({
                    ...query,
                    to: query.from
                })
            ).toBe(false);
        });

        it('should accept exactly ninety days', () => {

            expect(
                isPlatformAuditQuery({

                    ...query,

                    from: '2026-01-01T00:00:00Z',

                    to: '2026-04-01T00:00:00Z'
                })
            ).toBe(true);
        });

        it('should reject periods above ninety days', () => {

            expect(
                isPlatformAuditQuery({

                    ...query,

                    from: '2026-01-01T00:00:00Z',

                    to: '2026-04-02T00:00:00Z'
                })
            ).toBe(false);
        });

        it.each([
            '',
            'login',
            'LOGIN SUCCESS',
            'LOGIN;DROP TABLE',
            'A'.repeat(101)
        ])(
            'should reject invalid action %s',
            action => {

                expect(
                    isPlatformAuditQuery({
                        ...query,
                        action
                    })
                ).toBe(false);
            }
        );

        it('should reject unknown audit source', () => {

            expect(
                isPlatformAuditQuery({
                    ...query,
                    source: 'UNKNOWN'
                })
            ).toBe(false);
        });

        it('should reject invalid tenant filter', () => {

            expect(
                isPlatformAuditQuery({
                    ...query,
                    tenantId: 'invalid'
                })
            ).toBe(false);
        });

        it('should reject invalid actor filter', () => {

            expect(
                isPlatformAuditQuery({
                    ...query,
                    actorUserId: 'invalid'
                })
            ).toBe(false);
        });
    });

    describe('audit event', () => {

        it('should accept an access event', () => {

            expect(
                isPlatformAuditEvent(event)
            ).toBe(true);
        });

        it('should accept historical null references', () => {

            expect(
                isPlatformAuditEvent({

                    ...event,

                    actorUserId: null,

                    targetUserId: null,

                    tenantId: null
                })
            ).toBe(true);
        });

        it.each([
            'SUCCESS',
            'FAILURE'
        ])(
            'should accept security outcome %s',
            outcome => {

                expect(
                    isPlatformAuditEvent({

                        ...event,

                        source: 'SECURITY',

                        outcome
                    })
                ).toBe(true);
            }
        );

        it('should reject outcome on access event', () => {

            expect(
                isPlatformAuditEvent({
                    ...event,
                    outcome: 'SUCCESS'
                })
            ).toBe(false);
        });

        it('should reject null security outcome', () => {

            expect(
                isPlatformAuditEvent({
                    ...event,
                    source: 'SECURITY'
                })
            ).toBe(false);
        });

        it('should reject security target user', () => {

            expect(
                isPlatformAuditEvent({

                    ...event,

                    source: 'SECURITY',

                    outcome: 'SUCCESS',

                    targetUserId: actorId
                })
            ).toBe(false);
        });

        it('should reject malformed actor identifier', () => {

            expect(
                isPlatformAuditEvent({
                    ...event,
                    actorUserId: 'invalid'
                })
            ).toBe(false);
        });

        it('should reject malformed tenant identifier', () => {

            expect(
                isPlatformAuditEvent({
                    ...event,
                    tenantId: 'invalid'
                })
            ).toBe(false);
        });

        it('should reject missing action', () => {

            expect(
                isPlatformAuditEvent({
                    ...event,
                    action: undefined
                })
            ).toBe(false);
        });
    });

    describe('audit page', () => {

        it('should accept a valid page', () => {

            expect(
                isPlatformAuditPage(
                    page(),
                    query
                )
            ).toBe(true);
        });

        it('should accept an empty page', () => {

            expect(
                isPlatformAuditPage(
                    page([]),
                    query
                )
            ).toBe(true);
        });

        it('should accept a page beyond available results', () => {

            expect(
                isPlatformAuditPage(

                    {
                        content: [],
                        page: 2,
                        size: 20,
                        totalElements: 1,
                        totalPages: 1
                    },

                    {
                        ...query,
                        page: 2
                    }
                )
            ).toBe(true);
        });

        it('should reject incorrect page number', () => {

            expect(
                isPlatformAuditPage(
                    {
                        ...page(),
                        page: 1
                    },
                    query
                )
            ).toBe(false);
        });

        it('should reject incorrect page size', () => {

            expect(
                isPlatformAuditPage(
                    {
                        ...page(),
                        size: 10
                    },
                    query
                )
            ).toBe(false);
        });

        it('should reject incorrect total pages', () => {

            expect(
                isPlatformAuditPage(
                    {
                        ...page(),
                        totalPages: 10
                    },
                    query
                )
            ).toBe(false);
        });

        it('should reject incomplete page content', () => {

            expect(
                isPlatformAuditPage(
                    {
                        ...page(),
                        totalElements: 5
                    },
                    query
                )
            ).toBe(false);
        });

        it('should reject duplicated events', () => {

            expect(
                isPlatformAuditPage(
                    page([event, event]),
                    query
                )
            ).toBe(false);
        });

        it('should allow the same UUID across different sources', () => {

            expect(
                isPlatformAuditPage(

                    page([
                        event,
                        {
                            ...event,
                            source: 'SECURITY',
                            outcome: 'SUCCESS'
                        }
                    ]),

                    query
                )
            ).toBe(true);
        });

        it('should reject events outside the requested period', () => {

            expect(
                isPlatformAuditPage(

                    page([
                        {
                            ...event,
                            createdAt: query.to
                        }
                    ]),

                    query
                )
            ).toBe(false);
        });

        it('should reject mismatched source', () => {

            expect(
                isPlatformAuditPage(
                    page(),
                    {
                        ...query,
                        source: 'SECURITY'
                    }
                )
            ).toBe(false);
        });

        it('should reject mismatched tenant', () => {

            expect(
                isPlatformAuditPage(
                    page(),
                    {
                        ...query,
                        tenantId: id
                    }
                )
            ).toBe(false);
        });

        it('should reject mismatched actor', () => {

            expect(
                isPlatformAuditPage(
                    page(),
                    {
                        ...query,
                        actorUserId: id
                    }
                )
            ).toBe(false);
        });

        it('should reject mismatched action', () => {

            expect(
                isPlatformAuditPage(
                    page(),
                    {
                        ...query,
                        action: 'LOGIN'
                    }
                )
            ).toBe(false);
        });

        it('should reject ascending event order', () => {

            expect(
                isPlatformAuditPage(

                    page([
                        event,
                        {
                            ...event,
                            id: actorId,
                            createdAt:
                                '2026-12-11T10:00:00Z'
                        }
                    ]),

                    query
                )
            ).toBe(false);
        });
    });
});
