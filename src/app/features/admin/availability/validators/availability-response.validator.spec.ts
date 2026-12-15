import {
    describe,
    expect,
    it
} from 'vitest';

import {
    isWeeklyHours,
    normalizeWeeklyHours,
    normalizeWeeklyHoursList,
    isTimeBlock,
    normalizeTimeBlock,
    normalizeTimeBlockList,
    isAvailableSlot,
    normalizeAvailableSlot,
    normalizeAvailableSlotList
} from './availability-response.validator';

import {
    WeeklyHours
} from '../models/weekly-hours.model';

import {
    TimeBlock,
    resolveTimeBlockStatus,
    canMutateTimeBlock
} from '../models/time-block.model';

describe('AvailabilityResponseValidator', () => {

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const professionalId =
        '22222222-2222-4222-8222-222222222222';

    const id =
        '33333333-3333-4333-8333-333333333333';

    const anotherId =
        '44444444-4444-4444-8444-444444444444';

    const hours: WeeklyHours = {

        id,

        tenantId,

        professionalId: null,

        dayOfWeek: 'MONDAY',

        start: '09:00:00',

        end: '18:00:00'
    };

    const block: TimeBlock = {

        id,

        tenantId,

        professionalId: null,

        start: '2026-12-18T12:00:00Z',

        end: '2026-12-18T13:00:00Z',

        reason: 'Manutenção',

        cancelledAt: null,

        cancelledBy: null
    };

    const slot = {

        start: '2026-12-18T09:00:00-03:00',

        end: '2026-12-18T10:00:00-03:00'
    };

    describe('Weekly hours', () => {

        it('should accept valid weekly hours', () => {

            expect(isWeeklyHours(hours)).toBe(true);
        });

        it('should accept professional hours', () => {

            expect(
                isWeeklyHours({
                    ...hours,
                    professionalId
                })
            ).toBe(true);
        });

        it.each([
            { id: 'invalid' },
            { tenantId: null },
            { professionalId: 'invalid' },
            { dayOfWeek: 'INVALID' },
            { start: '24:00' },
            { end: '08:00' },
            { end: '09:00' }
        ])('should reject malformed weekly hours', (patch) => {

            expect(
                isWeeklyHours({
                    ...hours,
                    ...patch
                })
            ).toBe(false);
        });

        it('should reject foreign tenant', () => {

            expect(() =>
                normalizeWeeklyHours(hours, anotherId)
            ).toThrow();
        });

        it('should reject unexpected identifier', () => {

            expect(() =>
                normalizeWeeklyHours(
                    hours,
                    tenantId,
                    anotherId
                )
            ).toThrow();
        });

        it('should freeze normalized hours', () => {

            expect(
                Object.isFrozen(
                    normalizeWeeklyHours(hours, tenantId)
                )
            ).toBe(true);
        });

        it('should remove unexpected fields', () => {

            const result =
                normalizeWeeklyHours(
                    {
                        ...hours,
                        internalField: 'synthetic'
                    },
                    tenantId
                );

            expect(result)
                .not.toHaveProperty('internalField');
        });

        it('should accept empty hours list', () => {

            expect(
                normalizeWeeklyHoursList(
                    [],
                    tenantId,
                    null
                )
            ).toEqual([]);
        });

        it('should reject malformed list', () => {

            expect(() =>
                normalizeWeeklyHoursList(
                    {},
                    tenantId,
                    null
                )
            ).toThrow();
        });

        it('should reject duplicated hours', () => {

            expect(() =>
                normalizeWeeklyHoursList(
                    [hours, hours],
                    tenantId,
                    null
                )
            ).toThrow();
        });

        it('should reject unexpected professional', () => {

            expect(() =>
                normalizeWeeklyHoursList(
                    [hours],
                    tenantId,
                    professionalId
                )
            ).toThrow();
        });

        it('should freeze hours list', () => {

            expect(
                Object.isFrozen(
                    normalizeWeeklyHoursList(
                        [hours],
                        tenantId,
                        null
                    )
                )
            ).toBe(true);
        });
    });

    describe('Time blocks', () => {

        it('should accept valid block', () => {

            expect(isTimeBlock(block)).toBe(true);
        });

        it('should accept nullable reason', () => {

            expect(
                isTimeBlock({
                    ...block,
                    reason: null
                })
            ).toBe(true);
        });

        it('should accept cancelled block', () => {

            expect(
                isTimeBlock({
                    ...block,
                    cancelledAt:
                        '2026-12-17T12:00:00Z',
                    cancelledBy: anotherId
                })
            ).toBe(true);
        });

        it.each([
            { id: null },
            { tenantId: 'invalid' },
            { professionalId: 'invalid' },
            { start: '2026-12-18T12:00:00' },
            { end: '2026-12-18T11:00:00Z' },
            { reason: 'a'.repeat(256) },
            { reason: 123 },
            { cancelledBy: anotherId },
            { cancelledAt: '2026-12-17T12:00:00Z' }
        ])('should reject malformed block', (patch) => {

            expect(
                isTimeBlock({
                    ...block,
                    ...patch
                })
            ).toBe(false);
        });

        it('should reject foreign tenant block', () => {

            expect(() =>
                normalizeTimeBlock(block, anotherId)
            ).toThrow();
        });

        it('should reject unexpected block identifier', () => {

            expect(() =>
                normalizeTimeBlock(
                    block,
                    tenantId,
                    anotherId
                )
            ).toThrow();
        });

        it('should freeze normalized block', () => {

            expect(
                Object.isFrozen(
                    normalizeTimeBlock(block, tenantId)
                )
            ).toBe(true);
        });

        it('should reject duplicate blocks', () => {

            expect(() =>
                normalizeTimeBlockList(
                    [block, block],
                    tenantId,
                    null
                )
            ).toThrow();
        });

        it('should accept general block in professional query', () => {

            expect(
                normalizeTimeBlockList(
                    [block],
                    tenantId,
                    professionalId
                )
            ).toEqual([block]);
        });

        it('should accept general and individual blocks together', () => {

            const individualBlock: TimeBlock = {
                ...block,
                id: anotherId,
                professionalId
            };

            expect(
                normalizeTimeBlockList(
                    [block, individualBlock],
                    tenantId,
                    professionalId
                )
            ).toEqual([block, individualBlock]);
        });

        it('should reject block from another professional', () => {

            expect(() =>
                normalizeTimeBlockList(
                    [{
                        ...block,
                        professionalId: anotherId
                    }],
                    tenantId,
                    professionalId
                )
            ).toThrow();
        });

        it('should reject individual block in establishment query', () => {

            expect(() =>
                normalizeTimeBlockList(
                    [{
                        ...block,
                        professionalId
                    }],
                    tenantId,
                    null
                )
            ).toThrow();
        });

        it('should reject foreign tenant in professional query', () => {

            expect(() =>
                normalizeTimeBlockList(
                    [{
                        ...block,
                        tenantId: anotherId
                    }],
                    tenantId,
                    professionalId
                )
            ).toThrow();
        });

        it('should reject cancelled block in establishment query', () => {

            expect(() =>
                normalizeTimeBlockList(
                    [{
                        ...block,
                        cancelledAt: '2026-12-17T12:00:00Z',
                        cancelledBy: anotherId
                    }],
                    tenantId,
                    null
                )
            ).toThrow();
        });

        it('should reject cancelled block in professional query', () => {

            expect(() =>
                normalizeTimeBlockList(
                    [{
                        ...block,
                        professionalId,
                        cancelledAt: '2026-12-17T12:00:00Z',
                        cancelledBy: anotherId
                    }],
                    tenantId,
                    professionalId
                )
            ).toThrow();
        });

        it('should reject duplicate general blocks in professional query', () => {

            expect(() =>
                normalizeTimeBlockList(
                    [block, block],
                    tenantId,
                    professionalId
                )
            ).toThrow();
        });

        it('should accept empty block list', () => {

            expect(
                normalizeTimeBlockList(
                    [],
                    tenantId,
                    null
                )
            ).toEqual([]);
        });
    });

    describe('Available slots', () => {

        it('should accept valid offset slot', () => {

            expect(isAvailableSlot(slot)).toBe(true);
        });

        it('should preserve offset', () => {

            expect(
                normalizeAvailableSlot(slot)
            ).toEqual(slot);
        });

        it('should reject missing offset', () => {

            expect(
                isAvailableSlot({
                    ...slot,
                    start: '2026-12-18T09:00:00'
                })
            ).toBe(false);
        });

        it('should reject inverted slot', () => {

            expect(
                isAvailableSlot({
                    start: slot.end,
                    end: slot.start
                })
            ).toBe(false);
        });

        it('should validate expected duration', () => {

            expect(
                normalizeAvailableSlotList(
                    [slot],
                    60
                )
            ).toEqual([slot]);
        });

        it('should reject inconsistent duration', () => {

            expect(() =>
                normalizeAvailableSlotList(
                    [slot],
                    30
                )
            ).toThrow();
        });

        it('should reject duplicated slots', () => {

            expect(() =>
                normalizeAvailableSlotList(
                    [slot, slot],
                    60
                )
            ).toThrow();
        });

        it('should accept overlapping candidate slots', () => {

            const next = {
                start: '2026-12-18T09:15:00-03:00',
                end: '2026-12-18T10:15:00-03:00'
            };

            expect(
                normalizeAvailableSlotList(
                    [slot, next],
                    60
                )
            ).toEqual([slot, next]);
        });

        it('should reject slots outside ascending order', () => {

            const next = {
                start: '2026-12-18T09:15:00-03:00',
                end: '2026-12-18T10:15:00-03:00'
            };

            expect(() =>
                normalizeAvailableSlotList(
                    [next, slot],
                    60
                )
            ).toThrow();
        });

        it('should accept empty slots list', () => {

            expect(
                normalizeAvailableSlotList([], 60)
            ).toEqual([]);
        });

        it('should freeze slots list and items', () => {

            const result =
                normalizeAvailableSlotList([slot], 60);

            expect(Object.isFrozen(result)).toBe(true);

            expect(Object.isFrozen(result[0])).toBe(true);
        });
    });

    describe('Block status', () => {

        it('should resolve scheduled block', () => {

            expect(
                resolveTimeBlockStatus(
                    block,
                    Date.parse('2026-12-18T11:00:00Z')
                )
            ).toBe('SCHEDULED');
        });

        it('should resolve started block', () => {

            expect(
                resolveTimeBlockStatus(
                    block,
                    Date.parse(block.start)
                )
            ).toBe('IN_PROGRESS');
        });

        it('should resolve ended block', () => {

            expect(
                resolveTimeBlockStatus(
                    block,
                    Date.parse(block.end)
                )
            ).toBe('ENDED');
        });

        it('should prioritize cancellation', () => {

            expect(
                resolveTimeBlockStatus(
                    {
                        ...block,
                        cancelledAt:
                            '2026-12-17T12:00:00Z',
                        cancelledBy: anotherId
                    },
                    Date.parse(block.end)
                )
            ).toBe('CANCELLED');
        });

        it('should allow scheduled block mutation', () => {

            expect(
                canMutateTimeBlock(
                    block,
                    Date.parse('2026-12-18T11:00:00Z')
                )
            ).toBe(true);
        });

        it('should disallow started block mutation', () => {

            expect(
                canMutateTimeBlock(
                    block,
                    Date.parse(block.start)
                )
            ).toBe(false);
        });
    });
});
