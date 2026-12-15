import {
    describe,
    expect,
    it,
    vi
} from 'vitest';

import {
    AuthService
} from '../../../../core/auth/services/auth';

import {
    requireAvailabilitySession,
    assertAvailabilitySession
} from './availability-session.util';

describe('AvailabilitySessionUtil', () => {

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const userId =
        '22222222-2222-4222-8222-222222222222';

    const anotherId =
        '33333333-3333-4333-8333-333333333333';

    function fixture() {

        const user = vi.fn().mockReturnValue({
            tenantId,
            userId
        });

        const isAuthenticated =
            vi.fn().mockReturnValue(true);

        const generation =
            vi.fn().mockReturnValue(1);

        const auth = {
            user,
            isAuthenticated,
            generation
        } as unknown as AuthService;

        return {
            auth,
            user,
            isAuthenticated,
            generation
        };
    }

    it('should capture tenant session', () => {

        const { auth } = fixture();

        expect(
            requireAvailabilitySession(auth)
        ).toEqual({
            tenantId,
            userId,
            generation: 1
        });
    });

    it('should use explicit tenant context', () => {

        const {
            auth,
            user,
            isAuthenticated,
            generation
        } = fixture();

        requireAvailabilitySession(auth);

        expect(user).toHaveBeenCalledWith('TENANT');

        expect(isAuthenticated)
            .toHaveBeenCalledWith('TENANT');

        expect(generation)
            .toHaveBeenCalledWith('TENANT');
    });

    it('should freeze session snapshot', () => {

        const { auth } = fixture();

        expect(
            Object.isFrozen(
                requireAvailabilitySession(auth)
            )
        ).toBe(true);
    });

    it('should reject unauthenticated session', () => {

        const {
            auth,
            isAuthenticated
        } = fixture();

        isAuthenticated.mockReturnValue(false);

        expect(() =>
            requireAvailabilitySession(auth)
        ).toThrow();
    });

    it('should reject missing user', () => {

        const { auth, user } = fixture();

        user.mockReturnValue(null);

        expect(() =>
            requireAvailabilitySession(auth)
        ).toThrow();
    });

    it.each([
        null,
        '',
        'invalid-uuid'
    ])('should reject invalid tenant %s', (value) => {

        const { auth, user } = fixture();

        user.mockReturnValue({
            tenantId: value,
            userId
        });

        expect(() =>
            requireAvailabilitySession(auth)
        ).toThrow();
    });

    it('should reject invalid user identifier', () => {

        const { auth, user } = fixture();

        user.mockReturnValue({
            tenantId,
            userId: 'invalid'
        });

        expect(() =>
            requireAvailabilitySession(auth)
        ).toThrow();
    });

    it('should accept unchanged session', () => {

        const { auth } = fixture();

        const snapshot =
            requireAvailabilitySession(auth);

        expect(() =>
            assertAvailabilitySession(auth, snapshot)
        ).not.toThrow();
    });

    it('should reject changed tenant', () => {

        const { auth, user } = fixture();

        const snapshot =
            requireAvailabilitySession(auth);

        user.mockReturnValue({
            tenantId: anotherId,
            userId
        });

        expect(() =>
            assertAvailabilitySession(auth, snapshot)
        ).toThrow();
    });

    it('should reject changed user', () => {

        const { auth, user } = fixture();

        const snapshot =
            requireAvailabilitySession(auth);

        user.mockReturnValue({
            tenantId,
            userId: anotherId
        });

        expect(() =>
            assertAvailabilitySession(auth, snapshot)
        ).toThrow();
    });

    it('should reject changed generation', () => {

        const {
            auth,
            generation
        } = fixture();

        const snapshot =
            requireAvailabilitySession(auth);

        generation.mockReturnValue(2);

        expect(() =>
            assertAvailabilitySession(auth, snapshot)
        ).toThrow();
    });

    it('should reject session after logout', () => {

        const {
            auth,
            isAuthenticated
        } = fixture();

        const snapshot =
            requireAvailabilitySession(auth);

        isAuthenticated.mockReturnValue(false);

        expect(() =>
            assertAvailabilitySession(auth, snapshot)
        ).toThrow();
    });
});
