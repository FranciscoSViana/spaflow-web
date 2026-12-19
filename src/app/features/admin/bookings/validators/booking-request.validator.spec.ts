import {
    describe,
    expect,
    it
} from 'vitest';

import {

    requireBookingIdentifier,

    requireBookingIdempotencyKey,

    normalizeBookingQuery,

    normalizeBookingPolicyOverrideRequest,

    normalizeCreateBookingRequest,

    normalizeCancelBookingRequest,

    normalizeRescheduleBookingRequest

} from './booking-request.validator';

describe('BookingRequestValidator', () => {

    const id =
        'abcdef11-1111-4111-8111-111111111111';

    const start =
        '2027-01-15T12:00:00Z';

    const end =
        '2027-01-15T13:00:00Z';

    const createRequest = {

        customerId: id,

        professionalId: id,

        serviceId: id,

        start

    };

    describe('Identifiers', () => {

        it('should normalize uppercase UUIDs', () => {

            expect(
                requireBookingIdentifier(
                    id.toUpperCase()
                )
            ).toBe(id);
        });

        it.each([

            null,

            undefined,

            '',

            'invalid',

            123,

            '00000000-0000-0000-0000-000000000000'

        ])('should reject invalid identifier %s',

            value => {

                expect(
                    () => requireBookingIdentifier(value)
                ).toThrow();
            }
        );
    });

    describe('Query requests', () => {

        it('should accept an empty query', () => {

            expect(
                normalizeBookingQuery()
            ).toEqual({});
        });

        it('should omit null filters', () => {

            expect(
                normalizeBookingQuery({

                    customerId: null,

                    professionalId: null,

                    status: null,

                    from: null,

                    to: null

                })
            ).toEqual({});
        });

        it('should preserve valid filters', () => {

            const result = normalizeBookingQuery({

                customerId: id,

                professionalId: id,

                status: 'CONFIRMED',

                from: start,

                to: end

            });

            expect(result).toEqual({

                customerId: id,

                professionalId: id,

                status: 'CONFIRMED',

                from: start,

                to: end

            });

            expect(
                Object.isFrozen(result)
            ).toBe(true);
        });

        it('should reject unknown booking status', () => {

            expect(
                () => normalizeBookingQuery({

                    status: 'UNKNOWN'

                })
            ).toThrow();
        });

        it('should reject an inverted range', () => {

            expect(
                () => normalizeBookingQuery({

                    from: end,

                    to: start

                })
            ).toThrow();
        });

        it('should reject equal range boundaries', () => {

            expect(
                () => normalizeBookingQuery({

                    from: start,

                    to: start

                })
            ).toThrow();
        });

        it('should reject invalid calendar dates', () => {

            expect(
                () => normalizeBookingQuery({

                    from: '2027-02-30T10:00:00Z'

                })
            ).toThrow();
        });

        it('should reject pagination not supported by backend', () => {

            expect(
                () => normalizeBookingQuery({

                    page: 0,

                    size: 20

                })
            ).toThrow();
        });

        it('should reject tenantId in the query', () => {

            expect(
                () => normalizeBookingQuery({

                    tenantId: id

                })
            ).toThrow();
        });
    });

    describe('Administrative overrides', () => {

        it('should default to no override', () => {

            expect(
                normalizeBookingPolicyOverrideRequest()
            ).toEqual({

                overrideRequested: false,

                overrideReason: null

            });
        });

        it('should normalize an explicit justification', () => {

            expect(
                normalizeBookingPolicyOverrideRequest({

                    overrideRequested: true,

                    overrideReason: ' Ajuste administrativo '

                })
            ).toEqual({

                overrideRequested: true,

                overrideReason: 'Ajuste administrativo'

            });
        });

        it.each([

            null,

            '',

            '   '

        ])('should require an override justification: %s',

            reason => {

                expect(
                    () =>
                        normalizeBookingPolicyOverrideRequest({

                            overrideRequested: true,

                            overrideReason: reason

                        })
                ).toThrow();
            }
        );

        it('should reject a reason without override', () => {

            expect(
                () => normalizeBookingPolicyOverrideRequest({

                    overrideRequested: false,

                    overrideReason: 'Exceção'

                })
            ).toThrow();
        });

        it('should reject a non-boolean override flag', () => {

            expect(
                () => normalizeBookingPolicyOverrideRequest({

                    overrideRequested: 'true'

                })
            ).toThrow();
        });

        it('should reject an oversized justification', () => {

            expect(
                () => normalizeBookingPolicyOverrideRequest({

                    overrideRequested: true,

                    overrideReason: 'a'.repeat(501)

                })
            ).toThrow();
        });
    });

    describe('Creation', () => {

        it('should create a normalized immutable request', () => {

            const result =
                normalizeCreateBookingRequest(createRequest);

            expect(result).toEqual({

                ...createRequest,

                customerMessage: null,

                overrideRequested: false,

                overrideReason: null

            });

            expect(
                Object.isFrozen(result)
            ).toBe(true);
        });

        it('should accept an explicit date offset', () => {

            const offsetStart =
                '2027-01-15T09:00:00-03:00';

            expect(
                normalizeCreateBookingRequest({

                    ...createRequest,

                    start: offsetStart

                }).start
            ).toBe(offsetStart);
        });

        it('should reject a date without offset', () => {

            expect(
                () => normalizeCreateBookingRequest({

                    ...createRequest,

                    start: '2027-01-15T09:00:00'

                })
            ).toThrow();
        });

        it('should accept a message at the size limit', () => {

            expect(
                normalizeCreateBookingRequest({

                    ...createRequest,

                    customerMessage: 'a'.repeat(1000)

                }).customerMessage
            ).toHaveLength(1000);
        });

        it('should reject oversized messages', () => {

            expect(
                () => normalizeCreateBookingRequest({

                    ...createRequest,

                    customerMessage: 'a'.repeat(1001)

                })
            ).toThrow();
        });

        it.each([

            'customerId',

            'professionalId',

            'serviceId',

            'start'

        ])('should reject an invalid required field %s',

            key => {

                expect(
                    () => normalizeCreateBookingRequest({

                        ...createRequest,

                        [key]: null

                    })
                ).toThrow();
            }
        );

        it.each([

            'tenantId',

            'status',

            'priceSnapshot',

            'scheduleRevision'

        ])('should reject server-controlled field %s',

            key => {

                expect(
                    () => normalizeCreateBookingRequest({

                        ...createRequest,

                        [key]: id

                    })
                ).toThrow();
            }
        );
    });

    describe('Cancellation and rescheduling', () => {

        it('should normalize cancellation without override', () => {

            expect(
                normalizeCancelBookingRequest()
            ).toEqual({

                overrideRequested: false,

                overrideReason: null

            });
        });

        it('should normalize a reschedule request', () => {

            expect(
                normalizeRescheduleBookingRequest({

                    start: end,

                    reason: 'Solicitação do cliente'

                })
            ).toEqual({

                start: end,

                reason: 'Solicitação do cliente',

                overrideRequested: false,

                overrideReason: null

            });
        });

        it('should reject an oversized rescheduling reason', () => {

            expect(
                () => normalizeRescheduleBookingRequest({

                    start: end,

                    reason: 'a'.repeat(501)

                })
            ).toThrow();
        });

        it('should reject rescheduling without start', () => {

            expect(
                () => normalizeRescheduleBookingRequest({})
            ).toThrow();
        });

        it('should reject unsupported cancellation fields', () => {

            expect(
                () => normalizeCancelBookingRequest({

                    tenantId: id

                })
            ).toThrow();
        });
    });

    describe('Idempotency keys', () => {

        it('should preserve the supplied key', () => {

            expect(
                requireBookingIdempotencyKey(id)
            ).toBe(id);
        });

        it('should accept a key with 128 characters', () => {

            expect(
                requireBookingIdempotencyKey(
                    'a'.repeat(128)
                )
            ).toHaveLength(128);
        });

        it.each([

            null,

            '',

            ' ',

            ' key',

            'key ',

            'key\nother',

            'a'.repeat(129),

            'public-booking:fixture',

            123

        ])('should reject invalid idempotency key %s',

            value => {

                expect(
                    () => requireBookingIdempotencyKey(value)
                ).toThrow();
            }
        );
    });
    it('accepts padded registration filters without changing BIGINT precision', () => {
        expect(normalizeBookingQuery({ customerRecordNumber: '000017',
            professionalRecordNumber: '9223372036854775807' })).toEqual({
            customerRecordNumber: '17', professionalRecordNumber: '9223372036854775807'
        });
        expect(() => normalizeBookingQuery({ customerRecordNumber: '000000' })).toThrow();
        expect(() => normalizeBookingQuery({ customerRecordNumber: '17', customerId: id })).toThrow();
    });

});
