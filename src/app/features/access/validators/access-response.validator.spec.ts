import {
    isAccessUser,
    isAccessRole,
    isAccessPermission,
    isAccessPermissionOverride,
    isAccessRoleList,
    isAccessPermissionList,
    isAccessUserPageResponse,
    isAccessRolePermissionsResponse,
    isAccessUserRolesResponse,
    isAccessUserPermissionsResponse,
    isCreateAccessRoleResponse
} from './access-response.validator';

describe('AccessResponseValidator', () => {

    const tenantId =
        'abcdef12-1234-4321-abcd-abcdef123451';

    const otherTenantId =
        'abcdef12-1234-4321-abcd-abcdef123452';

    const userId =
        'abcdef12-1234-4321-abcd-abcdef123453';

    const otherUserId =
        'abcdef12-1234-4321-abcd-abcdef123454';

    const roleId =
        'abcdef12-1234-4321-abcd-abcdef123455';

    const otherRoleId =
        'abcdef12-1234-4321-abcd-abcdef123456';

    const nilUuid =
        '00000000-0000-0000-0000-000000000000';

    const user = {

        id: userId,

        fullName: 'Usuário Teste',

        email: 'user@example.test',

        userStatus: 'ACTIVE',

        emailVerified: true,

        membershipStatus: 'ACTIVE',

        membershipRole: 'TENANT_OWNER'
    };

    const role = {

        id: roleId,

        tenantId,

        code: 'BOOKING_MANAGER',

        displayName: 'Gestor de agendamentos',

        systemRole: false,

        protectedRole: false
    };

    const platformRole = {

        ...role,

        tenantId: null,

        code: 'PLATFORM_OWNER',

        displayName: 'Administrador global',

        systemRole: true,

        protectedRole: true
    };

    const permission = {

        code: 'tenant.bookings.manage',

        description: 'Gerenciar agendamentos',

        scope: 'TENANT'
    };

    const platformPermission = {

        code: 'platform.users.manage',

        description: 'Gerenciar usuários globais',

        scope: 'PLATFORM'
    };

    const override = {

        permissionCode: permission.code,

        description: permission.description,

        effect: 'DENY'
    };

    const userPage = {

        content: [user],

        page: 0,

        size: 20,

        totalElements: 1,

        totalPages: 1
    };

    const rolePermissions = {

        tenantId,

        roleId,

        permissions: [permission]
    };

    const userRoles = {

        tenantId,

        userId,

        roles: [role]
    };

    const userPermissions = {

        tenantId,

        userId,

        assignedPermissions: [permission],

        overrides: [override]
    };

    // =====================================================
    // USUÁRIOS
    // =====================================================

    describe('isAccessUser', () => {

        for (const userStatus of [
            'ACTIVE',
            'BLOCKED',
            'DISABLED'
        ]) {

            it(`should accept user status ${userStatus}`, () => {

                expect(isAccessUser({

                    ...user,

                    userStatus

                })).toBe(true);
            });
        }

        for (const membershipStatus of [
            'ACTIVE',
            'SUSPENDED',
            'REVOKED'
        ]) {

            it(`should accept membership ${membershipStatus}`, () => {

                expect(isAccessUser({

                    ...user,

                    membershipStatus

                })).toBe(true);
            });
        }

        const invalidUsers = [

            null,

            [],

            {},

            { ...user, id: nilUuid },

            { ...user, id: 'invalid' },

            { ...user, fullName: '' },

            { ...user, fullName: '   ' },

            { ...user, fullName: 'A'.repeat(151) },

            { ...user, email: '' },

            { ...user, email: 'A'.repeat(255) },

            { ...user, userStatus: 'UNKNOWN' },

            { ...user, membershipStatus: 'UNKNOWN' },

            { ...user, emailVerified: 'true' },

            { ...user, membershipRole: 'invalid-role' }
        ];

        invalidUsers.forEach((value, index) => {

            it(`should reject invalid user ${index + 1}`, () => {

                expect(isAccessUser(value)).toBe(false);
            });
        });
    });

    // =====================================================
    // PAPÉIS
    // =====================================================

    describe('isAccessRole', () => {

        it('should accept tenant role', () => {

            expect(isAccessRole(role)).toBe(true);
        });

        it('should accept global role', () => {

            expect(isAccessRole(platformRole)).toBe(true);
        });

        const invalidRoles = [

            null,

            [],

            {},

            { ...role, id: nilUuid },

            { ...role, tenantId: 'invalid' },

            { ...role, tenantId: undefined },

            { ...role, code: 'invalid-role' },

            { ...role, displayName: '' },

            { ...role, displayName: 'A'.repeat(121) },

            { ...role, systemRole: 'false' },

            { ...role, protectedRole: 0 }
        ];

        invalidRoles.forEach((value, index) => {

            it(`should reject invalid role ${index + 1}`, () => {

                expect(isAccessRole(value)).toBe(false);
            });
        });
    });

    // =====================================================
    // PERMISSÕES
    // =====================================================

    describe('isAccessPermission', () => {

        it('should accept tenant permission', () => {

            expect(
                isAccessPermission(permission)
            ).toBe(true);
        });

        it('should accept platform permission', () => {

            expect(
                isAccessPermission(platformPermission)
            ).toBe(true);
        });

        const invalidPermissions = [

            null,

            {},

            { ...permission, code: 'invalid' },

            { ...permission, description: '' },

            {
                ...permission,
                description: 'A'.repeat(241)
            },

            { ...permission, scope: 'CUSTOMER' },

            { ...permission, scope: 'PLATFORM' },

            { ...platformPermission, scope: 'TENANT' }
        ];

        invalidPermissions.forEach((value, index) => {

            it(`should reject invalid permission ${index + 1}`, () => {

                expect(
                    isAccessPermission(value)
                ).toBe(false);
            });
        });
    });

    describe('isAccessPermissionOverride', () => {

        for (const effect of ['ALLOW', 'DENY']) {

            it(`should accept ${effect}`, () => {

                expect(isAccessPermissionOverride({

                    ...override,

                    effect

                })).toBe(true);
            });
        }

        const invalidOverrides = [

            null,

            {},

            {
                ...override,
                permissionCode: platformPermission.code
            },

            { ...override, permissionCode: 'invalid' },

            { ...override, effect: 'INHERIT' },

            { ...override, description: '' },

            { ...override, effect: null }
        ];

        invalidOverrides.forEach((value, index) => {

            it(`should reject invalid override ${index + 1}`, () => {

                expect(
                    isAccessPermissionOverride(value)
                ).toBe(false);
            });
        });
    });

    // =====================================================
    // LISTAS DE PAPÉIS
    // =====================================================

    describe('isAccessRoleList', () => {

        it('should accept an empty tenant role list', () => {

            expect(
                isAccessRoleList([], tenantId)
            ).toBe(true);
        });

        it('should accept an empty global role list', () => {

            expect(
                isAccessRoleList([], null)
            ).toBe(true);
        });

        it('should accept matching tenant roles', () => {

            expect(
                isAccessRoleList([role], tenantId)
            ).toBe(true);
        });

        it('should accept global roles', () => {

            expect(
                isAccessRoleList([platformRole], null)
            ).toBe(true);
        });

        it('should compare UUIDs case-insensitively', () => {

            expect(isAccessRoleList([{

                ...role,

                tenantId: tenantId.toUpperCase()

            }], tenantId)).toBe(true);
        });

        it('should reject roles from another tenant', () => {

            expect(isAccessRoleList([{

                ...role,

                tenantId: otherTenantId

            }], tenantId)).toBe(false);
        });

        it('should reject global roles in tenant list', () => {

            expect(
                isAccessRoleList([platformRole], tenantId)
            ).toBe(false);
        });

        it('should reject tenant roles in global list', () => {

            expect(
                isAccessRoleList([role], null)
            ).toBe(false);
        });

        it('should reject duplicate role identifiers', () => {

            expect(isAccessRoleList([

                role,

                {
                    ...role,
                    id: roleId.toUpperCase(),
                    code: 'OTHER_ROLE'
                }

            ], tenantId)).toBe(false);
        });

        it('should reject duplicate role codes', () => {

            expect(isAccessRoleList([

                role,

                {
                    ...role,
                    id: otherRoleId
                }

            ], tenantId)).toBe(false);
        });

        it('should reject invalid expected tenant', () => {

            expect(
                isAccessRoleList([], nilUuid)
            ).toBe(false);
        });

        it('should reject non-array role response', () => {

            expect(
                isAccessRoleList({}, tenantId)
            ).toBe(false);
        });
    });

    // =====================================================
    // LISTAS DE PERMISSÕES
    // =====================================================

    describe('isAccessPermissionList', () => {

        it('should accept empty permission list', () => {

            expect(
                isAccessPermissionList([], 'TENANT')
            ).toBe(true);
        });

        it('should accept tenant permission list', () => {

            expect(isAccessPermissionList(

                [permission],

                'TENANT'

            )).toBe(true);
        });

        it('should accept platform permission list', () => {

            expect(isAccessPermissionList(

                [platformPermission],

                'PLATFORM'

            )).toBe(true);
        });

        it('should reject duplicate permissions', () => {

            expect(isAccessPermissionList(

                [permission, permission],

                'TENANT'

            )).toBe(false);
        });

        it('should reject mixed permission scopes', () => {

            expect(isAccessPermissionList(

                [permission, platformPermission],

                'TENANT'

            )).toBe(false);
        });

        it('should reject platform permission in tenant scope', () => {

            expect(isAccessPermissionList(

                [platformPermission],

                'TENANT'

            )).toBe(false);
        });

        it('should reject tenant permission in platform scope', () => {

            expect(isAccessPermissionList(

                [permission],

                'PLATFORM'

            )).toBe(false);
        });

        it('should reject non-array permissions', () => {

            expect(
                isAccessPermissionList(null, 'TENANT')
            ).toBe(false);
        });
    });

    // =====================================================
    // PAGINAÇÃO
    // =====================================================

    describe('isAccessUserPageResponse', () => {

        it('should accept a valid page', () => {

            expect(isAccessUserPageResponse(

                userPage,

                0,

                20

            )).toBe(true);
        });

        it('should accept an empty result', () => {

            expect(isAccessUserPageResponse({

                content: [],

                page: 0,

                size: 20,

                totalElements: 0,

                totalPages: 0

            }, 0, 20)).toBe(true);
        });

        it('should accept a partial final page', () => {

            expect(isAccessUserPageResponse({

                content: [user],

                page: 1,

                size: 20,

                totalElements: 21,

                totalPages: 2

            }, 1, 20)).toBe(true);
        });

        it('should accept an empty out-of-range page', () => {

            expect(isAccessUserPageResponse({

                content: [],

                page: 5,

                size: 20,

                totalElements: 21,

                totalPages: 2

            }, 5, 20)).toBe(true);
        });

        it('should reject duplicate user identifiers', () => {

            expect(isAccessUserPageResponse({

                ...userPage,

                content: [

                    user,

                    {
                        ...user,
                        id: userId.toUpperCase()
                    }
                ],

                totalElements: 2

            }, 0, 20)).toBe(false);
        });

        const invalidPages = [

            null,

            {},

            { ...userPage, page: 1 },

            { ...userPage, size: 50 },

            { ...userPage, totalElements: -1 },

            { ...userPage, totalElements: 1.5 },

            {
                ...userPage,
                totalElements: Number.MAX_SAFE_INTEGER + 1
            },

            { ...userPage, totalPages: 2 },

            { ...userPage, totalPages: -1 },

            { ...userPage, totalPages: '1' },

            { ...userPage, content: [] },

            { ...userPage, content: null },

            {
                ...userPage,
                content: [
                    user,
                    { ...user, id: otherUserId }
                ]
            },

            {
                ...userPage,
                content: [{ ...user, id: 'invalid' }]
            }
        ];

        invalidPages.forEach((value, index) => {

            it(`should reject inconsistent page ${index + 1}`, () => {

                expect(isAccessUserPageResponse(

                    value,

                    0,

                    20

                )).toBe(false);
            });
        });

        it('should reject invalid expected pagination', () => {

            expect(isAccessUserPageResponse(

                userPage,

                -1,

                20

            )).toBe(false);

            expect(isAccessUserPageResponse(

                userPage,

                0,

                101

            )).toBe(false);
        });
    });

    // =====================================================
    // PERMISSÕES DE UM PAPEL
    // =====================================================

    describe('isAccessRolePermissionsResponse', () => {

        it('should accept tenant role permissions', () => {

            expect(isAccessRolePermissionsResponse(

                rolePermissions,

                tenantId,

                roleId

            )).toBe(true);
        });

        it('should accept platform role permissions', () => {

            expect(isAccessRolePermissionsResponse({

                tenantId: null,

                roleId,

                permissions: [platformPermission]

            }, null, roleId)).toBe(true);
        });

        it('should accept empty role permissions', () => {

            expect(isAccessRolePermissionsResponse({

                ...rolePermissions,

                permissions: []

            }, tenantId, roleId)).toBe(true);
        });

        const invalidResponses = [

            null,

            {},

            {
                ...rolePermissions,
                tenantId: otherTenantId
            },

            {
                ...rolePermissions,
                tenantId: null
            },

            {
                ...rolePermissions,
                roleId: otherRoleId
            },

            {
                ...rolePermissions,
                permissions: [platformPermission]
            },

            {
                ...rolePermissions,
                permissions: [permission, permission]
            }
        ];

        invalidResponses.forEach((value, index) => {

            it(`should reject role permissions ${index + 1}`, () => {

                expect(isAccessRolePermissionsResponse(

                    value,

                    tenantId,

                    roleId

                )).toBe(false);
            });
        });

        it('should reject invalid expected role ID', () => {

            expect(isAccessRolePermissionsResponse(

                rolePermissions,

                tenantId,

                nilUuid

            )).toBe(false);
        });
    });

    // =====================================================
    // PAPÉIS DE UM USUÁRIO
    // =====================================================

    describe('isAccessUserRolesResponse', () => {

        it('should accept matching user roles', () => {

            expect(isAccessUserRolesResponse(

                userRoles,

                tenantId,

                userId

            )).toBe(true);
        });

        it('should accept empty user roles', () => {

            expect(isAccessUserRolesResponse({

                ...userRoles,

                roles: []

            }, tenantId, userId)).toBe(true);
        });

        const invalidResponses = [

            null,

            {},

            {
                ...userRoles,
                tenantId: otherTenantId
            },

            {
                ...userRoles,
                userId: otherUserId
            },

            {
                ...userRoles,
                roles: [platformRole]
            },

            {
                ...userRoles,
                roles: [{
                    ...role,
                    tenantId: otherTenantId
                }]
            },

            {
                ...userRoles,
                roles: [role, role]
            }
        ];

        invalidResponses.forEach((value, index) => {

            it(`should reject user roles ${index + 1}`, () => {

                expect(isAccessUserRolesResponse(

                    value,

                    tenantId,

                    userId

                )).toBe(false);
            });
        });
    });

    // =====================================================
    // PERMISSÕES DE UM USUÁRIO
    // =====================================================

    describe('isAccessUserPermissionsResponse', () => {

        it('should accept assigned permissions and overrides', () => {

            expect(isAccessUserPermissionsResponse(

                userPermissions,

                tenantId,

                userId

            )).toBe(true);
        });

        it('should accept empty permissions and overrides', () => {

            expect(isAccessUserPermissionsResponse({

                ...userPermissions,

                assignedPermissions: [],

                overrides: []

            }, tenantId, userId)).toBe(true);
        });

        it('should accept an override without an assigned permission', () => {

            expect(isAccessUserPermissionsResponse({

                ...userPermissions,

                assignedPermissions: [],

                overrides: [{
                    ...override,
                    effect: 'ALLOW'
                }]

            }, tenantId, userId)).toBe(true);
        });

        const invalidResponses = [

            null,

            {},

            {
                ...userPermissions,
                tenantId: otherTenantId
            },

            {
                ...userPermissions,
                userId: otherUserId
            },

            {
                ...userPermissions,
                assignedPermissions: [platformPermission]
            },

            {
                ...userPermissions,
                assignedPermissions: [permission, permission]
            },

            {
                ...userPermissions,
                overrides: null
            },

            {
                ...userPermissions,
                overrides: [override, override]
            },

            {
                ...userPermissions,
                overrides: [
                    override,
                    { ...override, effect: 'ALLOW' }
                ]
            },

            {
                ...userPermissions,
                overrides: [{
                    ...override,
                    permissionCode: platformPermission.code
                }]
            },

            {
                ...userPermissions,
                overrides: [{
                    ...override,
                    effect: 'UNKNOWN'
                }]
            }
        ];

        invalidResponses.forEach((value, index) => {

            it(`should reject user permissions ${index + 1}`, () => {

                expect(isAccessUserPermissionsResponse(

                    value,

                    tenantId,

                    userId

                )).toBe(false);
            });
        });
    });

    // =====================================================
    // CRIAÇÃO DE PAPEL
    // =====================================================

    describe('isCreateAccessRoleResponse', () => {

        it('should accept a valid created role ID', () => {

            expect(
                isCreateAccessRoleResponse({ id: roleId })
            ).toBe(true);
        });

        for (const value of [
            null,
            [],
            {},
            { id: nilUuid },
            { id: 'invalid' },
            { id: 123 }
        ]) {

            it(`should reject creation response ${JSON.stringify(value)}`, () => {

                expect(
                    isCreateAccessRoleResponse(value)
                ).toBe(false);
            });
        }
    });
});
