import {
    describe,
    expect,
    it
} from 'vitest';

import {
    TenantPermissionSession
} from '../models/tenant-permission-session.model';

import {
    isTenantPermissionUuid,
    isTenantPermissionCode,
    normalizeTenantEffectivePermissions
} from './tenant-permission-response.validator';

describe('TenantPermissionResponseValidator', () => {

    const userId: string =
        '33333333-3333-4333-8333-333333333333';

    const tenantId: string =
        '11111111-1111-4111-8111-111111111111';

    const anotherId: string =
        '22222222-2222-4222-8222-222222222222';

    const session: TenantPermissionSession = {
        userId,
        tenantId,
        generation: 1
    };

    function response(
        permissions: unknown = ['tenant.services.read']
    ): Record<string, unknown> {

        return {
            userId,
            tenantId,
            permissions
        };
    }

    it.each([
        userId,
        tenantId,
        anotherId
    ])('should accept UUID %s', value => {

        expect(isTenantPermissionUuid(value)).toBe(true);
    });

    it.each([
        null,
        undefined,
        123,
        '',
        'invalid',
        '00000000-0000-0000-0000-000000000000',
        ` ${tenantId}`,
        `${tenantId} `,
        `${tenantId}\n`,
        'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA'
    ])('should reject invalid UUID %s', value => {

        expect(isTenantPermissionUuid(value)).toBe(false);
    });

    it.each([
        'tenant.services.read',
        'tenant.services.manage',
        'tenant.availability.read',
        'tenant.professionals.manage',
        'tenant.customer_accounts.read',
        'tenant.support-grants.read',
        `tenant.${'a'.repeat(143)}`
    ])('should accept permission %s', value => {

        expect(isTenantPermissionCode(value)).toBe(true);
    });

    it.each([
        null,
        undefined,
        123,
        true,
        '',
        'tenant',
        'tenant.',
        'tenant.*',
        'tenant.services.*',
        'platform.tenants.read',
        'customer.bookings.read',
        'TENANT.services.read',
        'tenant.Services.read',
        ' tenant.services.read',
        'tenant.services.read ',
        'tenant..read',
        'tenant.services.',
        'tenant.services/read',
        'tenant.services.read\n',
        `tenant.${'a'.repeat(144)}`
    ])('should reject invalid permission %s', value => {

        expect(isTenantPermissionCode(value)).toBe(false);
    });

    it('should normalize a valid response', () => {

        expect(
            normalizeTenantEffectivePermissions(
                response(),
                session
            )
        ).toEqual(response());
    });

    it('should accept empty permissions', () => {

        const result = normalizeTenantEffectivePermissions(
            response([]),
            session
        );

        expect(result.permissions).toEqual([]);
    });

    it('should sort permissions', () => {

        const result = normalizeTenantEffectivePermissions(
            response([
                'tenant.services.read',
                'tenant.availability.read'
            ]),
            session
        );

        expect(result.permissions).toEqual([
            'tenant.availability.read',
            'tenant.services.read'
        ]);
    });

    it('should freeze the response and permissions', () => {

        const result = normalizeTenantEffectivePermissions(
            response(),
            session
        );

        expect(Object.isFrozen(result)).toBe(true);

        expect(
            Object.isFrozen(result.permissions)
        ).toBe(true);
    });

    it('should defensively copy permissions', () => {

        const permissions: string[] = [
            'tenant.services.read'
        ];

        const result = normalizeTenantEffectivePermissions(
            response(permissions),
            session
        );

        permissions.push('tenant.services.manage');

        expect(result.permissions).toEqual([
            'tenant.services.read'
        ]);
    });

    it('should discard unexpected fields', () => {

        const result = normalizeTenantEffectivePermissions(
            {
                ...response(),
                role: 'TENANT_OWNER',
                internalField: 'unexpected'
            },
            session
        );

        expect(Object.keys(result).sort()).toEqual([
            'permissions',
            'tenantId',
            'userId'
        ]);
    });

    it.each([
        null,
        undefined,
        [],
        '',
        123,
        true,
        {}
    ])('should reject invalid response %s', value => {

        expect(() =>
            normalizeTenantEffectivePermissions(
                value,
                session
            )
        ).toThrow();
    });

    it('should reject another user', () => {

        expect(() =>
            normalizeTenantEffectivePermissions(
                {
                    ...response(),
                    userId: anotherId
                },
                session
            )
        ).toThrow();
    });

    it('should reject another tenant', () => {

        expect(() =>
            normalizeTenantEffectivePermissions(
                {
                    ...response(),
                    tenantId: anotherId
                },
                session
            )
        ).toThrow();
    });

    it('should reject missing user identifier', () => {

        expect(() =>
            normalizeTenantEffectivePermissions(
                {
                    tenantId,
                    permissions: []
                },
                session
            )
        ).toThrow();
    });

    it('should reject missing tenant identifier', () => {

        expect(() =>
            normalizeTenantEffectivePermissions(
                {
                    userId,
                    permissions: []
                },
                session
            )
        ).toThrow();
    });

    it('should reject missing permissions', () => {

        expect(() =>
            normalizeTenantEffectivePermissions(
                {
                    userId,
                    tenantId
                },
                session
            )
        ).toThrow();
    });

    it.each([
        null,
        {},
        123,
        'tenant.services.read',
        true
    ])('should reject non-array permissions %s', value => {

        expect(() =>
            normalizeTenantEffectivePermissions(
                response(value),
                session
            )
        ).toThrow();
    });

    it('should reject duplicate permissions', () => {

        expect(() =>
            normalizeTenantEffectivePermissions(
                response([
                    'tenant.services.read',
                    'tenant.services.read'
                ]),
                session
            )
        ).toThrow();
    });

    it('should reject mixed tenant and platform permissions', () => {

        expect(() =>
            normalizeTenantEffectivePermissions(
                response([
                    'tenant.services.read',
                    'platform.tenants.manage'
                ]),
                session
            )
        ).toThrow();
    });

    it('should reject non-string permission elements', () => {

        expect(() =>
            normalizeTenantEffectivePermissions(
                response([
                    'tenant.services.read',
                    123
                ]),
                session
            )
        ).toThrow();
    });

    it('should reject sparse permission arrays', () => {

        expect(() =>
            normalizeTenantEffectivePermissions(
                response(new Array(1)),
                session
            )
        ).toThrow();
    });
});
