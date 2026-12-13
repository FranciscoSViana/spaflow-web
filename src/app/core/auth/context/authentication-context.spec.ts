import {
    HttpContext,
    HttpRequest
} from '@angular/common/http';

import {
    describe,
    expect,
    it
} from 'vitest';

import {
    AuthenticationContext
} from '../models/auth';

import {
    AUTHENTICATION_CONTEXT,
    withAuthenticationContext
} from './authentication-context';

describe('Authentication HTTP Context', () => {

    const contexts: AuthenticationContext[] = [
        'PLATFORM',
        'TENANT',
        'CUSTOMER'
    ];

    it('should have no explicit context by default', () => {

        const context = new HttpContext();

        expect(
            context.get(AUTHENTICATION_CONTEXT)
        ).toBeNull();
    });

    it.each(contexts)(
        'should create an explicit %s context',
        authenticationContext => {

            const context = withAuthenticationContext(
                authenticationContext
            );

            expect(
                context.get(AUTHENTICATION_CONTEXT)
            ).toBe(authenticationContext);
        }
    );

    it('should create independent context instances', () => {

        const platform = withAuthenticationContext(
            'PLATFORM'
        );

        const tenant = withAuthenticationContext(
            'TENANT'
        );

        const customer = withAuthenticationContext(
            'CUSTOMER'
        );

        expect(platform).not.toBe(tenant);
        expect(platform).not.toBe(customer);
        expect(tenant).not.toBe(customer);

        expect(
            platform.get(AUTHENTICATION_CONTEXT)
        ).toBe('PLATFORM');

        expect(
            tenant.get(AUTHENTICATION_CONTEXT)
        ).toBe('TENANT');

        expect(
            customer.get(AUTHENTICATION_CONTEXT)
        ).toBe('CUSTOMER');
    });

    it('should not modify another request context', () => {

        const platform = withAuthenticationContext(
            'PLATFORM'
        );

        const tenant = withAuthenticationContext(
            'TENANT'
        );

        platform.set(
            AUTHENTICATION_CONTEXT,
            'CUSTOMER'
        );

        expect(
            tenant.get(AUTHENTICATION_CONTEXT)
        ).toBe('TENANT');
    });

    it.each(contexts)(
        'should preserve %s when cloning a request',
        authenticationContext => {

            const request = new HttpRequest(
                'GET',
                '/api/v1/admin/tenants',
                {
                    context: withAuthenticationContext(
                        authenticationContext
                    )
                }
            );

            const cloned = request.clone({
                setHeaders: {
                    Authorization: 'Bearer test-token'
                }
            });

            expect(
                cloned.context.get(AUTHENTICATION_CONTEXT)
            ).toBe(authenticationContext);
        }
    );

    it('should not expose context as an HTTP header', () => {

        const request = new HttpRequest(
            'GET',
            '/api/v1/admin/tenants',
            {
                context: withAuthenticationContext(
                    'PLATFORM'
                )
            }
        );

        expect(
            request.headers.keys()
        ).toEqual([]);

        expect(
            request.context.get(AUTHENTICATION_CONTEXT)
        ).toBe('PLATFORM');
    });

    it('should not modify the destination URL', () => {

        const url = '/api/v1/admin/tenants';

        const request = new HttpRequest(
            'GET',
            url,
            {
                context: withAuthenticationContext(
                    'PLATFORM'
                )
            }
        );

        expect(request.url).toBe(url);
    });
});
