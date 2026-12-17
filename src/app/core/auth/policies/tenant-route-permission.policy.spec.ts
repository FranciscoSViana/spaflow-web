import {
    ActivatedRouteSnapshot,
    Data,
    Route
} from '@angular/router';

import {
    describe,
    expect,
    it,
    vi
} from 'vitest';

import {
    TENANT_PERMISSIONS,
    TENANT_PERMISSION_CODES,
    isKnownTenantPermission
} from '../constants/tenant-permissions.constants';

import {
    TENANT_ROUTE_PERMISSION_DATA_KEY,
    TenantRoutePermission
} from '../models/tenant-route-permission.model';

import {
    evaluateTenantRoutePermissions,
    normalizeTenantRoutePermission,
    resolveTenantRoutePermissions,
    tenantPermissionData
} from './tenant-route-permission.policy';

describe('TenantRoutePermissionPolicy', () => {

    const READ =
        TENANT_PERMISSIONS.SERVICES_READ;

    const MANAGE =
        TENANT_PERMISSIONS.SERVICES_MANAGE;

    function snapshot(
        data?: Data,
        parent: ActivatedRouteSnapshot | null = null,
        inheritedData: Data = {}
    ): ActivatedRouteSnapshot {

        const route = {

            routeConfig: {

                path: 'test',

                data

            } as Route,

            data: {

                ...inheritedData,

                ...data
            },

            parent

        } as unknown as ActivatedRouteSnapshot;

        Object.defineProperty(
            route,
            'pathFromRoot',
            {
                get: () => [

                    ...(parent?.pathFromRoot ?? []),

                    route
                ]
            }
        );

        return route;
    }

    function evaluator(
        granted: readonly string[]
    ) {

        return {

            hasAllPermissions: vi.fn(
                (required: readonly string[]) =>
                    required.every(
                        permission =>
                            granted.includes(permission)
                    )
            ),

            hasAnyPermission: vi.fn(
                (required: readonly string[]) =>
                    required.some(
                        permission =>
                            granted.includes(permission)
                    )
            )
        };
    }

    describe('Permission catalog', () => {

        it('should contain unique permission codes', () => {

            expect(
                new Set(TENANT_PERMISSION_CODES).size
            ).toBe(
                TENANT_PERMISSION_CODES.length
            );
        });

        it('should freeze the catalog', () => {

            expect(
                Object.isFrozen(TENANT_PERMISSIONS)
            ).toBe(true);

            expect(
                Object.isFrozen(TENANT_PERMISSION_CODES)
            ).toBe(true);
        });

        it.each(TENANT_PERMISSION_CODES)(
            'should recognize %s',
            permission => {

                expect(
                    isKnownTenantPermission(permission)
                ).toBe(true);
            }
        );

        it.each([
            null,
            undefined,
            '',
            'tenant.unknown.read',
            'platform.users.read',
            'tenant.services.read ',
            'TENANT.SERVICES.READ',
            123,
            {}
        ])(
            'should reject unknown permission %s',
            value => {

                expect(
                    isKnownTenantPermission(value)
                ).toBe(false);
            }
        );
    });

    describe('Normalization', () => {

        it.each(['ALL', 'ANY'] as const)(
            'should normalize mode %s',
            mode => {

                expect(
                    normalizeTenantRoutePermission({

                        mode,

                        permissions: [READ, MANAGE]
                    })
                ).toEqual({

                    mode,

                    permissions: [READ, MANAGE]
                });
            }
        );

        it.each([
            null,
            undefined,
            [],
            '',
            123,
            {},
            {
                mode: 'INVALID',
                permissions: [READ]
            },
            {
                mode: 'ALL',
                permissions: []
            },
            {
                mode: 'ANY',
                permissions: []
            },
            {
                mode: 'ALL',
                permissions: READ
            },
            {
                mode: 'ALL',
                permissions: [READ, READ]
            },
            {
                mode: 'ALL',
                permissions: [
                    READ,
                    'tenant.unknown.read'
                ]
            },
            {
                mode: 'ALL',
                permissions: [
                    READ,
                    null
                ]
            },
            {
                mode: 'ALL',
                permissions: new Array(1)
            }
        ])(
            'should reject malformed requirement %#',
            value => {

                expect(
                    normalizeTenantRoutePermission(value)
                ).toBeNull();
            }
        );

        it('should create an immutable requirement', () => {

            const result =
                normalizeTenantRoutePermission({

                    mode: 'ALL',

                    permissions: [READ]
                });

            expect(result).not.toBeNull();

            expect(
                Object.isFrozen(result)
            ).toBe(true);

            expect(
                Object.isFrozen(result!.permissions)
            ).toBe(true);
        });

        it('should copy the original permissions', () => {

            const original = [READ];

            const result =
                normalizeTenantRoutePermission({

                    mode: 'ALL',

                    permissions: original
                });

            original.length = 0;

            expect(
                result?.permissions
            ).toEqual([READ]);
        });
    });

    describe('Route data', () => {

        it('should create explicit route metadata', () => {

            const data =
                tenantPermissionData(
                    'ALL',
                    READ,
                    MANAGE
                );

            expect(
                data[TENANT_ROUTE_PERMISSION_DATA_KEY]
            ).toEqual({

                mode: 'ALL',

                permissions: [READ, MANAGE]
            });
        });

        it('should reject empty configuration', () => {

            expect(() =>
                tenantPermissionData('ALL')
            ).toThrow();
        });

        it('should reject duplicate configuration', () => {

            expect(() =>
                tenantPermissionData(
                    'ALL',
                    READ,
                    READ
                )
            ).toThrow();
        });
    });

    describe('Route resolution', () => {

        it('should deny missing route metadata', () => {

            expect(
                resolveTenantRoutePermissions(
                    snapshot()
                )
            ).toBeNull();
        });

        it('should resolve explicit metadata', () => {

            const route = snapshot(
                tenantPermissionData('ALL', READ)
            );

            expect(
                resolveTenantRoutePermissions(route)
            ).toEqual([{

                mode: 'ALL',

                permissions: [READ]
            }]);
        });

        it('should reject inherited metadata alone', () => {

            const data =
                tenantPermissionData('ALL', READ);

            const parent = snapshot(data);

            const child = snapshot(
                undefined,
                parent,
                data
            );

            expect(
                resolveTenantRoutePermissions(child)
            ).toBeNull();
        });

        it('should accumulate parent requirements', () => {

            const parent = snapshot(
                tenantPermissionData('ALL', READ)
            );

            const child = snapshot(

                tenantPermissionData(
                    'ALL',
                    MANAGE
                ),

                parent
            );

            expect(
                resolveTenantRoutePermissions(child)
            ).toEqual([

                {
                    mode: 'ALL',
                    permissions: [READ]
                },

                {
                    mode: 'ALL',
                    permissions: [MANAGE]
                }
            ]);
        });

        it('should reject malformed parent metadata', () => {

            const parent = snapshot({

                [TENANT_ROUTE_PERMISSION_DATA_KEY]:
                    null
            });

            const child = snapshot(

                tenantPermissionData(
                    'ALL',
                    READ
                ),

                parent
            );

            expect(
                resolveTenantRoutePermissions(child)
            ).toBeNull();
        });

        it('should reject malformed child metadata', () => {

            const parent = snapshot(
                tenantPermissionData('ALL', READ)
            );

            const child = snapshot({

                [TENANT_ROUTE_PERMISSION_DATA_KEY]: {

                    mode: 'ALL',

                    permissions: []
                }

            }, parent);

            expect(
                resolveTenantRoutePermissions(child)
            ).toBeNull();
        });

        it('should ignore ancestors without requirements', () => {

            const parent = snapshot({

                context: 'TENANT'
            });

            const child = snapshot(

                tenantPermissionData(
                    'ALL',
                    READ
                ),

                parent
            );

            expect(
                resolveTenantRoutePermissions(child)
            ).toHaveLength(1);
        });
    });

    describe('Evaluation', () => {

        const all: TenantRoutePermission = {

            mode: 'ALL',

            permissions: [READ, MANAGE]
        };

        const any: TenantRoutePermission = {

            mode: 'ANY',

            permissions: [READ, MANAGE]
        };

        it('should allow all required permissions', () => {

            expect(
                evaluateTenantRoutePermissions(
                    [all],
                    evaluator([READ, MANAGE])
                )
            ).toBe(true);
        });

        it('should deny partial ALL permissions', () => {

            expect(
                evaluateTenantRoutePermissions(
                    [all],
                    evaluator([READ])
                )
            ).toBe(false);
        });

        it('should allow a matching ANY permission', () => {

            expect(
                evaluateTenantRoutePermissions(
                    [any],
                    evaluator([MANAGE])
                )
            ).toBe(true);
        });

        it('should deny unmatched ANY permissions', () => {

            expect(
                evaluateTenantRoutePermissions(
                    [any],
                    evaluator([])
                )
            ).toBe(false);
        });

        it('should require every route requirement', () => {

            expect(
                evaluateTenantRoutePermissions(

                    [
                        any,
                        all
                    ],

                    evaluator([READ])
                )
            ).toBe(false);
        });

        it('should deny empty requirements', () => {

            expect(
                evaluateTenantRoutePermissions(
                    [],
                    evaluator([READ, MANAGE])
                )
            ).toBe(false);
        });

        it('should deny null requirements', () => {

            expect(
                evaluateTenantRoutePermissions(
                    null,
                    evaluator([READ, MANAGE])
                )
            ).toBe(false);
        });

        it('should reject malformed requirements', () => {

            const invalid = {

                mode: 'ALL',

                permissions: []

            } as TenantRoutePermission;

            expect(
                evaluateTenantRoutePermissions(
                    [invalid],
                    evaluator([READ])
                )
            ).toBe(false);
        });

        it('should reject sparse requirements', () => {

            const requirements =
                new Array<TenantRoutePermission>(1);

            expect(
                evaluateTenantRoutePermissions(
                    requirements,
                    evaluator([READ])
                )
            ).toBe(false);
        });
    });
});
