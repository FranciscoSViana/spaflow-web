import {
    describe,
    expect,
    it
} from 'vitest';

import {
    environment
} from '../../../../environments/environment';

import {
    isAccessApiDestination,
    isAccessContextAllowed,
    isSupportGrantEndpoint,
    isSupportGrantWriteEndpoint,
    isTenantEffectivePermissionsEndpoint,
    resolveAccessEndpointPolicy
} from './access-endpoint.policy';

import {
    resolveRequestContext
} from '../interceptors/auth-interceptor';

describe('TenantSelfEndpointPolicy', () => {

    const endpoint =
        `${environment.apiUrl}/access/me/permissions`;

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const tenantEndpoint =
        `${environment.apiUrl}/access/tenants/${tenantId}/permissions`;

    const platformEndpoint =
        `${environment.apiUrl}/access/platform/permissions`;

    it('should identify the endpoint as Access API', () => {

        expect(
            isAccessApiDestination(endpoint)
        ).toBe(true);
    });

    it('should resolve TENANT_SELF scope', () => {

        expect(
            resolveAccessEndpointPolicy(
                endpoint,
                'GET'
            )
        ).toEqual({

            scope: 'TENANT_SELF',

            tenantId: null
        });
    });

    it('should allow explicit TENANT context', () => {

        expect(
            isAccessContextAllowed(

                {
                    scope: 'TENANT_SELF',
                    tenantId: null
                },

                'TENANT'
            )
        ).toBe(true);
    });

    it('should reject PLATFORM context', () => {

        expect(
            isAccessContextAllowed(

                {
                    scope: 'TENANT_SELF',
                    tenantId: null
                },

                'PLATFORM'
            )
        ).toBe(false);
    });

    it('should reject CUSTOMER context', () => {

        expect(
            isAccessContextAllowed(

                {
                    scope: 'TENANT_SELF',
                    tenantId: null
                },

                'CUSTOMER'
            )
        ).toBe(false);
    });

    it('should reject implicit authentication context', () => {

        expect(
            isAccessContextAllowed(

                {
                    scope: 'TENANT_SELF',
                    tenantId: null
                },

                null
            )
        ).toBe(false);
    });

    it.each([

        'POST',
        'PUT',
        'PATCH',
        'DELETE',
        'HEAD',
        'OPTIONS',
        'TRACE',
        'CONNECT',
        'get'

    ])('should reject method %s', method => {

        expect(
            resolveAccessEndpointPolicy(
                endpoint,
                method
            )
        ).toBeNull();
    });

    it.each([

        '?tenantId=another-tenant',

        '?userId=another-user',

        '?permission=tenant.services.manage',

        '?',

        '#fragment',

        '/',

        '/extra',

        ';parameter=value',

        '%2f',

        '/../permissions'

    ])('should reject endpoint suffix %s', suffix => {

        expect(
            resolveAccessEndpointPolicy(

                endpoint + suffix,

                'GET'
            )
        ).toBeNull();
    });

    it.each([

        '/access//me/permissions',

        '/access/./me/permissions',

        '/access/%6de/permissions',

        '/access/me/%70ermissions',

        '/access/me\\permissions',

        '/access/ME/permissions',

        '/access/me/PERMISSIONS'

    ])('should reject noncanonical path %s', path => {

        expect(
            resolveAccessEndpointPolicy(

                environment.apiUrl + path,

                'GET'
            )
        ).toBeNull();
    });

    it('should reject external destinations', () => {

        expect(
            resolveAccessEndpointPolicy(

                `https://external.example${endpoint}`,

                'GET'
            )
        ).toBeNull();
    });

    it('should identify the effective permissions endpoint', () => {

        expect(
            isTenantEffectivePermissionsEndpoint(

                endpoint,

                'GET'
            )
        ).toBe(true);
    });

    it('should not identify other tenant endpoints as self', () => {

        expect(
            isTenantEffectivePermissionsEndpoint(

                tenantEndpoint,

                'GET'
            )
        ).toBe(false);
    });

    it('should not identify platform endpoints as self', () => {

        expect(
            isTenantEffectivePermissionsEndpoint(

                platformEndpoint,

                'GET'
            )
        ).toBe(false);
    });

    it('should not classify self as a support grant', () => {

        expect(
            isSupportGrantEndpoint(

                endpoint,

                'GET'
            )
        ).toBe(false);
    });

    it('should not classify self as a support write', () => {

        expect(
            isSupportGrantWriteEndpoint(

                endpoint,

                'POST'
            )
        ).toBe(false);
    });

    it('should resolve TENANT request context', () => {

        expect(
            resolveRequestContext(

                endpoint,

                'TENANT',

                'GET'
            )
        ).toBe('TENANT');
    });

    it.each([

        'PLATFORM',

        'CUSTOMER',

        null

    ] as const)(
        'should reject request context %s',
        context => {

            expect(
                resolveRequestContext(

                    endpoint,

                    context,

                    'GET'
                )
            ).toBeNull();
        }
    );

    it('should preserve existing tenant scope', () => {

        expect(
            resolveAccessEndpointPolicy(

                tenantEndpoint,

                'GET'
            )
        ).toEqual({

            scope: 'TENANT',

            tenantId
        });
    });

    it('should preserve existing platform scope', () => {

        expect(
            resolveAccessEndpointPolicy(

                platformEndpoint,

                'GET'
            )
        ).toEqual({

            scope: 'PLATFORM',

            tenantId: null
        });
    });

    it('should preserve platform access to tenant administration', () => {

        expect(
            resolveRequestContext(

                tenantEndpoint,

                'PLATFORM',

                'GET'
            )
        ).toBe('PLATFORM');
    });

    it('should preserve tenant access to tenant administration', () => {

        expect(
            resolveRequestContext(

                tenantEndpoint,

                'TENANT',

                'GET'
            )
        ).toBe('TENANT');
    });

    it('should reject query parameters in self context resolution', () => {

        expect(
            resolveRequestContext(

                `${endpoint}?tenantId=${tenantId}`,

                'TENANT',

                'GET'
            )
        ).toBeNull();
    });
});
