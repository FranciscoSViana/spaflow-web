import {
    isAccessApiDestination,
    resolveAccessEndpointPolicy,
    isAccessContextAllowed
} from './access-endpoint.policy';

import {
    environment
} from '../../../../environments/environment';

describe('AccessEndpointHardeningPolicy', () => {

    const base = environment.apiUrl;

    const tenantId =
        'abcdef12-1234-4321-abcd-abcdef123456';

    const ambiguousPaths = [

        '/access;session=test/platform/users',

        '/access%2fplatform/users',

        '/access%2Fplatform/users',

        '/access%252fplatform/users',

        '/%61ccess/platform/users',

        '/%2561ccess/platform/users',

        '/access\\platform\\users',

        '//access/platform/users',

        '/./access/platform/users',

        '/temporary/../access/platform/users',

        '/temporary/%2e%2e/access/platform/users',

        '/ACCESS/platform/users',

        '/Access/platform/users',

        '/access/platform//users',

        '/access/platform/users;test=value',

        '/access/platform/./users',

        '/access/platform/roles/../users',

        '/access/platform/%75sers',

        '/access/platform/users%00',

        '/access/platform/users%20',

        '/access/platform/users/',

        '/access/platform/unknown',

        '/access',

        '/access/'
    ];

    for (const path of ambiguousPaths) {

        it(
            `identifies sensitive destination: ${path}`,

            () => {

                expect(
                    isAccessApiDestination(
                        `${base}${path}`
                    )
                ).toBe(true);
            }
        );

        it(
            `rejects noncanonical endpoint: ${path}`,

            () => {

                expect(
                    resolveAccessEndpointPolicy(
                        `${base}${path}`,
                        'GET'
                    )
                ).toBeNull();
            }
        );
    }

    const unrelatedPaths = [

        '/public/spa-da-lu/services',

        '/auth/login',

        '/platform/auth/login',

        '/customer/auth/login',

        '/admin/tenants',

        '/accessibility',

        '/accessories',

        '/services?redirect=/access/platform/users'
    ];

    for (const path of unrelatedPaths) {

        it(
            `does not classify unrelated path: ${path}`,

            () => {

                expect(
                    isAccessApiDestination(
                        `${base}${path}`
                    )
                ).toBe(false);
            }
        );
    }

    it('does not classify an external origin', () => {

        expect(
            isAccessApiDestination(
                `https://external.example${base}/access/platform/users`
            )
        ).toBe(false);
    });

    it('preserves canonical platform endpoints', () => {

        expect(
            resolveAccessEndpointPolicy(
                `${base}/access/platform/users`,
                'GET'
            )
        ).toEqual({
            scope: 'PLATFORM',
            tenantId: null
        });
    });

    it('preserves canonical tenant endpoints', () => {

        expect(
            resolveAccessEndpointPolicy(
                `${base}/access/tenants/${tenantId}/users`,
                'GET'
            )
        ).toEqual({
            scope: 'TENANT',
            tenantId
        });
    });

    it('preserves valid pagination parameters', () => {

        expect(
            resolveAccessEndpointPolicy(
                `${base}/access/platform/users?page=0&size=20`,
                'GET'
            )
        ).toEqual({
            scope: 'PLATFORM',
            tenantId: null
        });
    });

    it('normalizes tenant UUID in the policy result', () => {

        expect(
            resolveAccessEndpointPolicy(
                `${base}/access/tenants/${tenantId.toUpperCase()}/roles`,
                'GET'
            )
        ).toEqual({
            scope: 'TENANT',
            tenantId
        });
    });

    it('rejects an unsupported HTTP method', () => {

        expect(
            resolveAccessEndpointPolicy(
                `${base}/access/platform/users`,
                'DELETE'
            )
        ).toBeNull();
    });

    it('rejects the nil tenant UUID', () => {

        expect(
            resolveAccessEndpointPolicy(
                `${base}/access/tenants/00000000-0000-0000-0000-000000000000/users`,
                'GET'
            )
        ).toBeNull();
    });

    it('rejects CUSTOMER context for platform access', () => {

        expect(
            isAccessContextAllowed(
                {
                    scope: 'PLATFORM',
                    tenantId: null
                },
                'CUSTOMER'
            )
        ).toBe(false);
    });

    it('rejects TENANT context for platform access', () => {

        expect(
            isAccessContextAllowed(
                {
                    scope: 'PLATFORM',
                    tenantId: null
                },
                'TENANT'
            )
        ).toBe(false);
    });

    it('rejects CUSTOMER context for tenant access', () => {

        expect(
            isAccessContextAllowed(
                {
                    scope: 'TENANT',
                    tenantId
                },
                'CUSTOMER'
            )
        ).toBe(false);
    });

    it('rejects missing authentication context', () => {

        expect(
            isAccessContextAllowed(
                {
                    scope: 'TENANT',
                    tenantId
                },
                null
            )
        ).toBe(false);
    });

    it('allows PLATFORM context for tenant access', () => {

        expect(
            isAccessContextAllowed(
                {
                    scope: 'TENANT',
                    tenantId
                },
                'PLATFORM'
            )
        ).toBe(true);
    });

    it('allows TENANT context for tenant access', () => {

        expect(
            isAccessContextAllowed(
                {
                    scope: 'TENANT',
                    tenantId
                },
                'TENANT'
            )
        ).toBe(true);
    });
});
