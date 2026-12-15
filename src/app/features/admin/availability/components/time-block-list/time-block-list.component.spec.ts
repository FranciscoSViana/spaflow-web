import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import {
    RouterModule,
    provideRouter
} from '@angular/router';

import {
    Subject,
    of,
    throwError
} from 'rxjs';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import {
    AuthService
} from '../../../../../core/auth/services/auth';

import {
    ProfessionalService
} from '../../../professionals/services/professional.service';

import {
    Professional
} from '../../../professionals/models/professional.model';

import {
    AvailabilityContextService
} from '../../services/availability-context.service';

import {
    TimeBlockService
} from '../../services/time-block.service';

import {
    TimeBlock
} from '../../models/time-block.model';

import {
    TimeBlockListComponent
} from './time-block-list.component';

describe('TimeBlockListComponent', () => {

    const tenantId =
        '11111111-1111-4111-8111-111111111111';

    const userId =
        '22222222-2222-4222-8222-222222222222';

    const professionalId =
        '33333333-3333-4333-8333-333333333333';

    const blockId =
        '44444444-4444-4444-8444-444444444444';

    const professional: Professional = {

        id: professionalId,

        fullName: 'Ana Oliveira',

        email: null,

        phone: null,

        biography: null,

        status: 'ACTIVE',

        publicVisible: true,

        createdAt: '2026-12-01T12:00:00Z',

        updatedAt: '2026-12-01T12:00:00Z'
    };

    let block: TimeBlock;

    let fixture: ComponentFixture<TimeBlockListComponent>;

    let component: TimeBlockListComponent;

    const user = vi.fn();

    const isAuthenticated = vi.fn();

    const generation = vi.fn();

    const getContext = vi.fn();

    const listProfessionals = vi.fn();

    const listBlocks = vi.fn();

    const cancelBlock = vi.fn();

    function initialize(): void {

        fixture.detectChanges();
    }

    beforeEach(async () => {

        vi.resetAllMocks();

        const now = Date.now();

        block = {

            id: blockId,

            tenantId,

            professionalId: null,

            start: new Date(
                now + 48 * 60 * 60 * 1000
            ).toISOString(),

            end: new Date(
                now + 49 * 60 * 60 * 1000
            ).toISOString(),

            reason: 'Manutenção',

            cancelledAt: null,

            cancelledBy: null
        };

        user.mockReturnValue({
            tenantId,
            userId
        });

        isAuthenticated.mockReturnValue(true);

        generation.mockReturnValue(1);

        getContext.mockReturnValue(of({

            tenantId,

            timezone: 'America/Sao_Paulo'
        }));

        listProfessionals.mockReturnValue(of({

            content: [professional],

            totalElements: 1,

            totalPages: 1,

            number: 0,

            size: 20,

            numberOfElements: 1,

            first: true,

            last: true,

            empty: false
        }));

        listBlocks.mockReturnValue(of([block]));

        cancelBlock.mockReturnValue(of(undefined));

        await TestBed.configureTestingModule({

            declarations: [
                TimeBlockListComponent
            ],

            imports: [
                RouterModule
            ],

            providers: [

                provideRouter([]),

                {
                    provide: AuthService,

                    useValue: {
                        user,
                        isAuthenticated,
                        generation
                    }
                },

                {
                    provide: AvailabilityContextService,

                    useValue: {
                        get: getContext
                    }
                },

                {
                    provide: ProfessionalService,

                    useValue: {
                        list: listProfessionals
                    }
                },

                {
                    provide: TimeBlockService,

                    useValue: {
                        list: listBlocks,

                        cancel: cancelBlock
                    }
                }
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(
            TimeBlockListComponent
        );

        component = fixture.componentInstance;
    });

    it('should create the component', () => {

        initialize();

        expect(component).toBeTruthy();
    });

    it('should load tenant timezone', () => {

        initialize();

        expect(component.timezone())
            .toBe('America/Sao_Paulo');

        expect(getContext).toHaveBeenCalledOnce();
    });

    it('should initially query establishment blocks', () => {

        initialize();

        expect(listBlocks).toHaveBeenCalledWith(
            expect.objectContaining({
                professionalId: null
            })
        );
    });

    it('should load professionals with pagination', () => {

        initialize();

        expect(listProfessionals).toHaveBeenCalledWith({

            page: 0,

            size: 20
        });
    });

    it('should display returned blocks', () => {

        initialize();

        expect(component.blocks()).toEqual([block]);

        expect(component.loaded()).toBe(true);
    });

    it('should identify general block scope', () => {

        initialize();

        expect(component.scopeLabel(block))
            .toContain('todos os profissionais');
    });

    it('should identify individual professional scope', () => {

        initialize();

        expect(component.scopeLabel({

            ...block,

            professionalId
        })).toBe('Ana Oliveira');
    });

    it('should query selected professional', () => {

        initialize();

        component.changeProfessional(professionalId);

        component.load();

        expect(listBlocks).toHaveBeenLastCalledWith(
            expect.objectContaining({
                professionalId
            })
        );
    });

    it('should reject unknown professional', () => {

        initialize();

        component.changeProfessional(blockId);

        expect(component.professionalId()).toBe('');

        expect(component.error()).not.toBe('');
    });

    it('should clear previous results after filter changes', () => {

        initialize();

        component.changeProfessional(professionalId);

        expect(component.blocks()).toEqual([]);

        expect(component.loaded()).toBe(false);
    });

    it('should convert Sao Paulo local time to UTC', () => {

        initialize();

        component.changeFrom('2026-12-18T09:00:00');

        component.changeTo('2026-12-18T12:00:00');

        component.load();

        const request =
            listBlocks.mock.lastCall?.[0];

        expect(Date.parse(request.from))
            .toBe(Date.parse('2026-12-18T12:00:00Z'));

        expect(Date.parse(request.to))
            .toBe(Date.parse('2026-12-18T15:00:00Z'));
    });

    it('should reject inverted date range', () => {

        initialize();

        listBlocks.mockClear();

        component.changeFrom('2026-12-19T09:00:00');

        component.changeTo('2026-12-18T09:00:00');

        component.load();

        expect(listBlocks).not.toHaveBeenCalled();

        expect(component.error()).not.toBe('');
    });

    it('should reject empty date range', () => {

        initialize();

        listBlocks.mockClear();

        component.changeFrom('');

        component.load();

        expect(listBlocks).not.toHaveBeenCalled();
    });

    it('should require confirmation before cancellation', () => {

        initialize();

        component.requestCancellation(block);

        expect(component.selectedCancellation())
            .toEqual(block);

        expect(cancelBlock).not.toHaveBeenCalled();
    });

    it('should cancel a scheduled block', () => {

        initialize();

        component.requestCancellation(block);

        component.confirmCancellation();

        expect(cancelBlock)
            .toHaveBeenCalledWith(blockId);

        expect(component.blocks()).toEqual([]);

        expect(component.success()).not.toBe('');
    });

    it('should dismiss cancellation without HTTP call', () => {

        initialize();

        component.requestCancellation(block);

        component.dismissCancellation();

        expect(component.selectedCancellation())
            .toBeNull();

        expect(cancelBlock).not.toHaveBeenCalled();
    });

    it('should reject cancellation of started block', () => {

        const started: TimeBlock = {

            ...block,

            start: new Date(
                Date.now() - 60_000
            ).toISOString()
        };

        listBlocks.mockReturnValue(of([started]));

        initialize();

        component.requestCancellation(started);

        component.confirmCancellation();

        expect(cancelBlock).not.toHaveBeenCalled();

        expect(component.error()).not.toBe('');
    });

    it('should prevent duplicate cancellation', () => {

        const pending = new Subject<void>();

        cancelBlock.mockReturnValue(pending);

        initialize();

        component.requestCancellation(block);

        component.confirmCancellation();

        component.confirmCancellation();

        expect(cancelBlock).toHaveBeenCalledOnce();

        pending.next();

        pending.complete();
    });

    it('should preserve block after cancellation failure', () => {

        cancelBlock.mockReturnValue(
            throwError(() => new Error('Failure'))
        );

        initialize();

        component.requestCancellation(block);

        component.confirmCancellation();

        expect(component.blocks()).toEqual([block]);

        expect(component.error()).not.toBe('');
    });

    it('should prevent query when timezone loading fails', () => {

        getContext.mockReturnValue(
            throwError(() => new Error('Failure'))
        );

        initialize();

        expect(component.timezone()).toBe('');

        expect(listBlocks).not.toHaveBeenCalled();

        expect(component.error()).not.toBe('');
    });

    it('should prevent requests without authenticated session', () => {

        isAuthenticated.mockReturnValue(false);

        initialize();

        expect(getContext).not.toHaveBeenCalled();

        expect(listBlocks).not.toHaveBeenCalled();

        expect(listProfessionals).not.toHaveBeenCalled();
    });

    it('should reject query after session generation changes', () => {

        initialize();

        listBlocks.mockClear();

        generation.mockReturnValue(2);

        component.load();

        expect(listBlocks).not.toHaveBeenCalled();

        expect(component.blocks()).toEqual([]);

        expect(component.timezone()).toBe('');
    });

    it('should discard delayed response after session change', () => {

        const pending =
            new Subject<readonly TimeBlock[]>();

        listBlocks.mockReturnValue(pending);

        initialize();

        generation.mockReturnValue(2);

        pending.next([block]);

        pending.complete();

        expect(component.blocks()).toEqual([]);

        expect(component.loaded()).toBe(false);
    });

    it('should discard delayed cancellation after logout', () => {

        const pending = new Subject<void>();

        cancelBlock.mockReturnValue(pending);

        initialize();

        component.requestCancellation(block);

        component.confirmCancellation();

        isAuthenticated.mockReturnValue(false);

        pending.next();

        pending.complete();

        expect(component.success()).toBe('');

        expect(component.blocks()).toEqual([]);

        expect(component.timezone()).toBe('');
    });
});
