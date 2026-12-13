import {
    isAccessRecord,
    isAccessUuid,
    isAccessRoleCode,
    isAccessPermissionCode,
    isTenantPermissionCode,
    isPlatformPermissionCode,
    isPlatformAccessContext,
    isTenantAccessContext,
    isAccessPaginationRequest,
    isCreateAccessRoleRequest,
    normalizeCreateAccessRoleRequest,
    isAssignAccessRoleRequest,
    isChangeAccessRolePermissionRequest,
    isSetAccessPermissionOverrideRequest
} from './access-request.validator';

import {
    DEFAULT_ACCESS_PAGINATION,
    MAX_ACCESS_PAGE_NUMBER,
    MAX_ACCESS_PAGE_SIZE
} from '../requests/access-pagination.request';

describe('AccessRequestValidator', () => {

    const tenantId =
        'abcdef12-1234-4321-abcd-abcdef123456';

    const roleId =
        'abcdef12-1234-4321-abcd-abcdef123457';

    const nilUuid =
        '00000000-0000-0000-0000-000000000000';

    describe('isAccessRecord', () => {

        it('should accept objects', () => {

            expect(isAccessRecord({})).toBe(true);

            expect(
                isAccessRecord({ id: tenantId })
            ).toBe(true);
        });

        for (const value of [
            null,
            undefined,
            [],
            '',
            123,
            true
        ]) {

            it(`should reject non-record ${String(value)}`, () => {

                expect(isAccessRecord(value)).toBe(false);
            });
        }
    });

    describe('isAccessUuid', () => {

        for (const value of [
            tenantId,
            tenantId.toUpperCase(),
            roleId
        ]) {

            it(`should accept UUID ${value}`, () => {

                expect(isAccessUuid(value)).toBe(true);
            });
        }

        for (const value of [
            null,
            undefined,
            123,
            '',
            'invalid',
            nilUuid,
            ` ${tenantId}`,
            `${tenantId} `,
            tenantId.replace(/-/g, ''),
            tenantId.replace('a', 'z'),
            `${tenantId}/roles`
        ]) {

            it(`should reject UUID ${String(value)}`, () => {

                expect(isAccessUuid(value)).toBe(false);
            });
        }
    });

    describe('isAccessRoleCode', () => {

        for (const value of [
            'AB',
            'TENANT_OWNER',
            'PLATFORM_OWNER',
            'CUSTOM_ROLE_01',
            'A'.repeat(80)
        ]) {

            it(`should accept role code ${value}`, () => {

                expect(isAccessRoleCode(value)).toBe(true);
            });
        }

        for (const value of [
            null,
            undefined,
            123,
            '',
            'A',
            'tenant_owner',
            '1ROLE',
            'CUSTOM-ROLE',
            'CUSTOM ROLE',
            ' ROLE',
            'ROLE ',
            'A'.repeat(81)
        ]) {

            it(`should reject role code ${String(value)}`, () => {

                expect(isAccessRoleCode(value)).toBe(false);
            });
        }
    });

    describe('permission codes', () => {

        for (const value of [
            'tenant.bookings.read',
            'tenant.bookings.manage',
            'tenant.customers.read',
            'tenant.roles.manage',
            'platform.users.manage',
            'platform.roles.manage',
            `tenant.${'a'.repeat(91)}.b`
        ]) {

            it(`should accept permission ${value}`, () => {

                expect(
                    isAccessPermissionCode(value)
                ).toBe(true);
            });
        }

        for (const value of [
            null,
            undefined,
            123,
            '',
            'tenant',
            'tenant.read',
            'customer.bookings.read',
            'TENANT.bookings.read',
            'tenant.Bookings.read',
            'tenant..read',
            'tenant.bookings.',
            'tenant.bookings.*',
            'tenant.bookings.read ',
            ' tenant.bookings.read',
            `tenant.${'a'.repeat(92)}.b`
        ]) {

            it(`should reject permission ${String(value)}`, () => {

                expect(
                    isAccessPermissionCode(value)
                ).toBe(false);
            });
        }

        it('should distinguish permission scopes', () => {

            expect(
                isTenantPermissionCode('tenant.bookings.read')
            ).toBe(true);

            expect(
                isTenantPermissionCode('platform.users.manage')
            ).toBe(false);

            expect(
                isPlatformPermissionCode('platform.users.manage')
            ).toBe(true);

            expect(
                isPlatformPermissionCode('tenant.bookings.read')
            ).toBe(false);
        });
    });

    describe('authentication contexts', () => {

        it('should accept global PLATFORM context', () => {

            expect(isPlatformAccessContext({

                authenticationContext: 'PLATFORM'

            })).toBe(true);
        });

        for (const value of [
            null,
            {},
            { authenticationContext: 'TENANT' },
            { authenticationContext: 'CUSTOMER' },
            { authenticationContext: 'PLATFORM', tenantId },
            {
                authenticationContext: 'PLATFORM',
                tenantId: null
            }
        ]) {

            it(`should reject global context ${JSON.stringify(value)}`, () => {

                expect(
                    isPlatformAccessContext(value)
                ).toBe(false);
            });
        }

        for (const authenticationContext of [
            'PLATFORM',
            'TENANT'
        ]) {

            it(`should accept tenant context ${authenticationContext}`, () => {

                expect(isTenantAccessContext({

                    authenticationContext,
                    tenantId

                })).toBe(true);
            });
        }

        for (const value of [
            null,
            {},
            { authenticationContext: 'TENANT' },
            {
                authenticationContext: 'CUSTOMER',
                tenantId
            },
            {
                authenticationContext: 'UNKNOWN',
                tenantId
            },
            {
                authenticationContext: 'TENANT',
                tenantId: nilUuid
            },
            {
                authenticationContext: 'PLATFORM',
                tenantId: 'invalid'
            }
        ]) {

            it(`should reject tenant context ${JSON.stringify(value)}`, () => {

                expect(
                    isTenantAccessContext(value)
                ).toBe(false);
            });
        }
    });

    describe('pagination', () => {

        for (const value of [
            DEFAULT_ACCESS_PAGINATION,
            { page: 0, size: 1 },
            { page: 2, size: 50 },
            {
                page: MAX_ACCESS_PAGE_NUMBER,
                size: MAX_ACCESS_PAGE_SIZE
            }
        ]) {

            it(`should accept pagination ${JSON.stringify(value)}`, () => {

                expect(
                    isAccessPaginationRequest(value)
                ).toBe(true);
            });
        }

        for (const value of [
            null,
            {},
            { page: -1, size: 20 },
            { page: 0, size: 0 },
            { page: 0, size: 101 },
            { page: 1.5, size: 20 },
            { page: 0, size: 1.5 },
            { page: '0', size: 20 },
            { page: 0, size: '20' },
            { page: NaN, size: 20 },
            { page: Infinity, size: 20 },
            {
                page: MAX_ACCESS_PAGE_NUMBER + 1,
                size: 20
            }
        ]) {

            it(`should reject pagination ${JSON.stringify(value)}`, () => {

                expect(
                    isAccessPaginationRequest(value)
                ).toBe(false);
            });
        }
    });

    describe('role creation', () => {

        it('should accept valid role creation', () => {

            expect(isCreateAccessRoleRequest({

                code: 'BOOKING_MANAGER',

                name: 'Gestor de agendamentos'

            })).toBe(true);
        });

        it('should normalize role code and name', () => {

            const original = Object.freeze({

                code: ' booking_manager ',

                name: ' Gestor de agendamentos '
            });

            expect(
                normalizeCreateAccessRoleRequest(original)
            ).toEqual({

                code: 'BOOKING_MANAGER',

                name: 'Gestor de agendamentos'
            });

            expect(original.code).toBe(' booking_manager ');
        });

        for (const value of [
            { code: '', name: 'Gestor' },
            { code: 'A', name: 'Gestor' },
            { code: 'ROLE', name: '' },
            { code: 'ROLE', name: '   ' },
            { code: 'ROLE', name: 'A'.repeat(121) },
            { code: 'ROLE-INVALID', name: 'Gestor' }
        ]) {

            it(`should reject role creation ${JSON.stringify(value)}`, () => {

                expect(
                    isCreateAccessRoleRequest(value)
                ).toBe(false);

                expect(() =>
                    normalizeCreateAccessRoleRequest(value)
                ).toThrow(TypeError);
            });
        }

        it('should accept maximum role field lengths', () => {

            expect(isCreateAccessRoleRequest({

                code: 'A'.repeat(80),

                name: 'B'.repeat(120)

            })).toBe(true);
        });
    });

    describe('role assignment', () => {

        it('should accept a valid role identifier', () => {

            expect(
                isAssignAccessRoleRequest({ roleId })
            ).toBe(true);
        });

        for (const value of [
            null,
            {},
            { roleId: nilUuid },
            { roleId: 'invalid' },
            { roleId: 123 }
        ]) {

            it(`should reject assignment ${JSON.stringify(value)}`, () => {

                expect(
                    isAssignAccessRoleRequest(value)
                ).toBe(false);
            });
        }
    });

    describe('role permission changes', () => {

        for (const enabled of [true, false]) {

            it(`should accept enabled=${enabled}`, () => {

                expect(isChangeAccessRolePermissionRequest({

                    permission: 'tenant.bookings.manage',

                    enabled

                })).toBe(true);
            });
        }

        for (const value of [
            null,
            {},
            {
                permission: 'platform.users.manage',
                enabled: true
            },
            {
                permission: 'tenant.bookings.manage',
                enabled: 'true'
            },
            {
                permission: 'tenant.bookings.manage'
            },
            {
                permission: 'invalid',
                enabled: false
            }
        ]) {

            it(`should reject permission change ${JSON.stringify(value)}`, () => {

                expect(
                    isChangeAccessRolePermissionRequest(value)
                ).toBe(false);
            });
        }
    });

    describe('permission overrides', () => {

        for (const effect of ['ALLOW', 'DENY']) {

            it(`should accept ${effect} override`, () => {

                expect(isSetAccessPermissionOverrideRequest({

                    permission: 'tenant.bookings.manage',

                    effect

                })).toBe(true);
            });
        }

        for (const value of [
            null,
            {},
            {
                permission: 'platform.users.manage',
                effect: 'ALLOW'
            },
            {
                permission: 'tenant.bookings.manage',
                effect: 'INHERIT'
            },
            {
                permission: 'tenant.bookings.manage',
                effect: 'allow'
            },
            {
                permission: 'tenant.bookings.manage',
                effect: null
            },
            {
                permission: 'invalid',
                effect: 'DENY'
            }
        ]) {

            it(`should reject override ${JSON.stringify(value)}`, () => {

                expect(
                    isSetAccessPermissionOverrideRequest(value)
                ).toBe(false);
            });
        }
    });
});
