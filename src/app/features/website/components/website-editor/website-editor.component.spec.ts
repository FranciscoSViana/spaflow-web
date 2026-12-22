import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

import { of, Subject, throwError } from 'rxjs';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import {
    AuthService
} from '../../../../core/auth/services/auth';

import {
    TenantPermissionService
} from '../../../../core/auth/services/tenant-permission.service';

import {
    WebsiteAdminService
} from '../../services/website-admin.service';

import {
    WebsiteEditorState,
    WebsiteVersion
} from '../../models/website.model';

import {
    createWebsiteEditorState,
    createWebsiteVersion
} from '../../tests/website-testing.fixture';

import { WebsiteEditorComponent } from './website-editor.component';

type Scope = 'PLATFORM' | 'TENANT';

interface TestUser {
    userId: string;
    context: Scope;
    tenantId: string | null;
}

describe('WebsiteEditorComponent', () => {

    const tenantId = 'aa18ce6d-d4d6-4450-aa52-9313f2199420';

    let initialState: WebsiteEditorState;
    let component: WebsiteEditorComponent;

    const currentUser = signal<TestUser | null>(null);
    const authenticated = signal(true);
    const generation = signal(1);
    const authBusy = signal(false);
    const platformOwner = signal(true);
    const tenantRead = signal(true);
    const tenantManage = signal(true);

    const auth = {
        user: vi.fn(() => currentUser()),
        isAuthenticated: vi.fn(() => authenticated()),
        generation: vi.fn(() => generation()),
        busy: vi.fn(() => authBusy()),
        hasRole: vi.fn(() => platformOwner())
    };

    const permissions = {
        hasPermission: vi.fn((permission: string) => {

            if (permission === 'tenant.settings.read') {
                return tenantRead();
            }

            if (permission === 'tenant.settings.manage') {
                return tenantManage();
            }

            return false;
        })
    };

    const service = {
        get: vi.fn<WebsiteAdminService['get']>(),
        saveDraft: vi.fn<WebsiteAdminService['saveDraft']>(),
        publish: vi.fn<WebsiteAdminService['publish']>(),
        unpublish: vi.fn<WebsiteAdminService['unpublish']>(),
        listVersions: vi.fn<WebsiteAdminService['listVersions']>(),
        getVersion: vi.fn<WebsiteAdminService['getVersion']>(),
        restore: vi.fn<WebsiteAdminService['restore']>()
    };

    beforeEach(() => {

        vi.clearAllMocks();

        authenticated.set(true);
        generation.set(1);
        authBusy.set(false);
        platformOwner.set(true);
        tenantRead.set(true);
        tenantManage.set(true);

        vi.spyOn(window, 'confirm').mockReturnValue(true);
    });

    afterEach(() => {

        vi.restoreAllMocks();

        Object.values(service).forEach(mock => mock.mockReset());

        TestBed.resetTestingModule();
    });

    function create(
        scope: Scope = 'PLATFORM',
        initialize = true
    ): WebsiteEditorComponent {

        currentUser.set({
            userId: 'test-user',
            context: scope,
            tenantId: scope === 'TENANT' ? tenantId : null
        });

        initialState = createWebsiteEditorState(
            scope === 'PLATFORM' ? 'platform' : tenantId
        );

        service.get.mockReturnValue(of(initialState));

        service.listVersions.mockReturnValue(
            of([createWebsiteVersion()])
        );

        service.getVersion.mockReturnValue(
            of(createWebsiteVersion())
        );

        service.saveDraft.mockImplementation(
            (_target, request) =>
                of({
                    ...initialState,
                    revision: 3,
                    draftVersion: 3,
                    content: request.content
                })
        );

        service.publish.mockReturnValue(
            of({
                ...initialState,
                revision: 3,
                publishedVersion: 2
            })
        );

        service.unpublish.mockReturnValue(
            of({
                ...initialState,
                revision: 3,
                publishedVersion: null,
                publishedAt: null
            })
        );

        service.restore.mockReturnValue(
            of({
                ...initialState,
                revision: 3,
                draftVersion: 3
            })
        );

        TestBed.configureTestingModule({
            providers: [
                {
                    provide: AuthService,
                    useValue: auth
                },
                {
                    provide: TenantPermissionService,
                    useValue: permissions
                },
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            data: { websiteScope: scope }
                        }
                    }
                },
                {
                    provide: WebsiteAdminService,
                    useValue: service
                }
            ]
        });

        component = TestBed.runInInjectionContext(
            () => new WebsiteEditorComponent()
        );

        if (initialize) {
            component.ngOnInit();
        }

        return component;
    }

    it('should initialize the platform editor for its owner', () => {

        create();

        expect(component.platform).toBe(true);
        expect(component.canRead()).toBe(true);
        expect(component.canWrite()).toBe(true);

        expect(service.get).toHaveBeenCalledWith({
            context: 'PLATFORM',
            siteKey: 'platform'
        });

        expect(component.state()).toEqual(initialState);
        expect(component.draft()).toEqual(initialState.content);
        expect(component.draft()).not.toBe(initialState.content);
        expect(component.dirty()).toBe(false);
        expect(component.loading()).toBe(false);
    });

    it('should initialize the editor for the current tenant only', () => {

        create('TENANT');

        expect(component.platform).toBe(false);

        expect(service.get).toHaveBeenCalledWith({
            context: 'TENANT',
            siteKey: tenantId
        });

        expect(component.canRead()).toBe(true);
        expect(component.canWrite()).toBe(true);
    });

    it('should reject initialization without a session', () => {

        create('PLATFORM', false);

        currentUser.set(null);

        component.ngOnInit();

        expect(component.session()).toBeNull();
        expect(component.errorMessage()).not.toBe('');
        expect(service.get).not.toHaveBeenCalled();
    });

    it('should reject a tenant session without tenant ID', () => {

        create('TENANT', false);

        currentUser.set({
            userId: 'test-user',
            context: 'TENANT',
            tenantId: null
        });

        component.ngOnInit();

        expect(component.session()).toBeNull();
        expect(service.get).not.toHaveBeenCalled();
    });

    it('should reject access from a non-owner platform user', () => {

        create('PLATFORM', false);

        platformOwner.set(false);

        component.ngOnInit();

        expect(component.canRead()).toBe(false);
        expect(component.canWrite()).toBe(false);
        expect(service.get).not.toHaveBeenCalled();
    });

    it('should prevent editing when tenant has read-only permissions', () => {

        create('TENANT');

        tenantManage.set(false);

        component.setContent('name', 'Unauthorized change');

        expect(component.canRead()).toBe(true);
        expect(component.canWrite()).toBe(false);
        expect(component.draft()?.name).toBe('SpaFlow');
    });

    it('should invalidate the session after authentication generation changes', () => {

        create();

        generation.set(2);

        expect(component.sessionMatches()).toBe(false);
        expect(component.canRead()).toBe(false);
        expect(component.canWrite()).toBe(false);
    });

    it('should invalidate the editor when the current tenant changes', () => {

        create('TENANT');

        currentUser.set({
            userId: 'test-user',
            context: 'TENANT',
            tenantId: 'another-tenant'
        });

        expect(component.sessionMatches()).toBe(false);
        expect(component.canWrite()).toBe(false);
    });

    it('should reject modifications while authentication is busy', () => {

        create();

        authBusy.set(true);

        component.setContent('name', 'Blocked');

        expect(component.canWrite()).toBe(false);
        expect(component.draft()?.name).toBe('SpaFlow');
    });

    it('should reject state belonging to another site', () => {

        create('PLATFORM', false);

        service.get.mockReturnValue(
            of(createWebsiteEditorState('other-site'))
        );

        component.ngOnInit();

        expect(component.state()).toBeNull();
        expect(component.draft()).toBeNull();
        expect(component.errorMessage()).not.toBe('');
    });

    it('should filter actions and sections according to platform scope', () => {

        create('PLATFORM');

        expect(component.availableActions.map(action => action.value))
            .toContain('REGISTER');

        expect(component.availableActions.map(action => action.value))
            .not.toContain('BOOK');

        expect(component.availableSections().map(section => section.type))
            .not.toContain('SERVICES');
    });

    it('should filter tenant-specific editor actions', () => {

        create('TENANT');

        expect(component.availableActions.map(action => action.value))
            .toContain('BOOK');

        expect(component.availableActions.map(action => action.value))
            .not.toContain('REGISTER');
    });

    it('should update content, theme, hero and contact without changing persisted state', () => {

        create();

        component.setContent('name', 'Updated SpaFlow');
        component.setTheme('primaryColor', '#112233');
        component.setHero('title', 'New title');
        component.setContact('email', 'test@example.com');

        expect(component.draft()?.name).toBe('Updated SpaFlow');

        expect(component.draft()?.theme.primaryColor)
            .toBe('#112233');

        expect(component.draft()?.hero.title).toBe('New title');

        expect(component.draft()?.contact.email)
            .toBe('test@example.com');

        expect(component.state()?.content.name).toBe('SpaFlow');
        expect(component.dirty()).toBe(true);

        expect(component.previewWebsite()?.content.name)
            .toBe('Updated SpaFlow');
    });

    it('should validate an invalid website name', () => {

        create();

        component.setContent('name', ' ');

        expect(component.validationErrors().length)
            .toBeGreaterThan(0);

        component.saveDraft();

        expect(service.saveDraft).not.toHaveBeenCalled();
    });

    it('should add allowed sections and prevent duplicates', () => {

        create();

        component.addSection('ABOUT');
        component.addSection('ABOUT');
        component.addSection('INVALID');

        expect(component.draft()?.sections.length).toBe(1);

        expect(component.draft()?.sections[0].type).toBe('ABOUT');
    });

    it('should update, reorder and remove sections', () => {

        create();

        component.addSection('ABOUT');
        component.addSection('FAQ');

        component.updateSection(0, 'heading', 'New heading');

        expect(component.draft()?.sections[0].heading)
            .toBe('New heading');

        component.moveSection(0, 1);

        expect(component.draft()?.sections.map(section => section.type))
            .toEqual(['FAQ', 'ABOUT']);

        component.moveSection(0, -1);

        expect(component.draft()?.sections.map(section => section.type))
            .toEqual(['FAQ', 'ABOUT']);

        vi.mocked(window.confirm).mockReturnValue(false);

        component.removeSection(0);

        expect(component.draft()?.sections.length).toBe(2);

        vi.mocked(window.confirm).mockReturnValue(true);

        component.removeSection(0);

        expect(component.draft()?.sections.map(section => section.type))
            .toEqual(['ABOUT']);
    });

    it('should add, update and remove website cards', () => {

        create();

        component.addSection('ABOUT');

        component.addCard(0);

        component.updateCard(0, 0, 'title', 'First card');

        component.updateCard(0, 0, 'body', 'Description');

        expect(component.draft()?.sections[0].cards[0]).toEqual({
            title: 'First card',
            body: 'Description',
            imageUrl: null
        });

        component.removeCard(0, 0);

        expect(component.draft()?.sections[0].cards).toEqual([]);
    });

    it('should ignore card operations for missing sections', () => {

        create();

        component.addCard(99);
        component.updateCard(99, 0, 'title', 'Invalid');
        component.removeCard(99, 0);

        expect(component.draft()?.sections).toEqual([]);
    });

    it('should enforce a maximum of twelve cards per section', () => {

        create();

        component.addSection('ABOUT');

        for (let index = 0; index < 13; index++) {
            component.addCard(0);
        }

        expect(component.draft()?.sections[0].cards.length).toBe(12);
    });

    it('should save a valid draft with expected revision', () => {

        create();

        component.setContent('name', 'Updated SpaFlow');

        const draft = component.draft();

        component.saveDraft();

        expect(service.saveDraft).toHaveBeenCalledWith(
            {
                context: 'PLATFORM',
                siteKey: 'platform'
            },
            {
                expectedRevision: 2,
                content: draft
            }
        );

        expect(component.state()?.revision).toBe(3);
        expect(component.dirty()).toBe(false);
        expect(component.writing()).toBe(false);
        expect(component.successMessage()).not.toBe('');
    });

    it('should not save an unchanged persisted draft', () => {

        create();

        component.saveDraft();

        expect(service.saveDraft).not.toHaveBeenCalled();
    });

    it('should publish a saved unpublished revision', () => {

        create();

        component.publish();

        expect(service.publish).toHaveBeenCalledWith(
            {
                context: 'PLATFORM',
                siteKey: 'platform'
            },
            { expectedRevision: 2 }
        );

        expect(component.state()?.publishedVersion).toBe(2);
        expect(component.successMessage()).not.toBe('');
    });

    it('should reject publishing unsaved changes', () => {

        create();

        component.setContent('name', 'Unsaved');

        component.publish();

        expect(service.publish).not.toHaveBeenCalled();
    });

    it('should respect cancellation of publishing confirmation', () => {

        create();

        vi.mocked(window.confirm).mockReturnValue(false);

        component.publish();

        expect(service.publish).not.toHaveBeenCalled();
    });

    it('should unpublish without deleting draft content', () => {

        create();

        component.unpublish();

        expect(service.unpublish).toHaveBeenCalledWith(
            {
                context: 'PLATFORM',
                siteKey: 'platform'
            },
            { expectedRevision: 2 }
        );

        expect(component.state()?.publishedVersion).toBeNull();
        expect(component.draft()?.name).toBe('SpaFlow');
    });

    it('should discard changes after confirmation', () => {

        create();

        component.setContent('name', 'Changed');

        vi.mocked(window.confirm).mockReturnValue(false);

        component.discardChanges();

        expect(component.dirty()).toBe(true);

        vi.mocked(window.confirm).mockReturnValue(true);

        component.discardChanges();

        expect(component.draft()).toEqual(initialState.content);
        expect(component.dirty()).toBe(false);
    });

    it('should reload website after confirmation', () => {

        create();

        component.setContent('name', 'Unsaved');

        vi.mocked(window.confirm).mockReturnValue(false);

        component.reload();

        expect(service.get).toHaveBeenCalledTimes(1);

        vi.mocked(window.confirm).mockReturnValue(true);

        component.reload();

        expect(service.get).toHaveBeenCalledTimes(2);
        expect(component.dirty()).toBe(false);
    });

    it('should load version history with pagination', () => {

        create();

        component.loadVersions(1);

        expect(service.listVersions).toHaveBeenLastCalledWith(
            {
                context: 'PLATFORM',
                siteKey: 'platform'
            },
            1,
            20
        );

        expect(component.historyPage()).toBe(1);
        expect(component.versions().length).toBe(1);
    });

    it('should ignore a stale history response', () => {

        create();

        const previous = new Subject<WebsiteVersion[]>();

        service.listVersions.mockReturnValueOnce(previous);

        component.loadVersions(1);
        component.loadVersions(2);

        previous.next([]);
        previous.complete();

        expect(component.historyPage()).toBe(2);
        expect(component.versions().length).toBe(1);
    });

    it('should handle errors while loading version history', () => {

        create();

        service.listVersions.mockReturnValue(
            throwError(() => new Error('Unavailable'))
        );

        component.loadVersions(1);

        expect(component.historyError()).not.toBe('');
        expect(component.historyLoading()).toBe(false);
    });

    it('should inspect an older version and return to draft preview', () => {

        create();

        component.inspectVersion(1);

        expect(component.historyPreview()?.version).toBe(1);
        expect(component.previewWebsite()?.version).toBe(1);

        component.backToDraftPreview();

        expect(component.historyPreview()).toBeNull();
        expect(component.previewWebsite()?.version).toBe(2);
    });

    it('should handle a failed version inspection', () => {

        create();

        service.getVersion.mockReturnValue(
            throwError(() => new Error('Unavailable'))
        );

        component.inspectVersion(1);

        expect(component.historyError()).not.toBe('');
        expect(component.historyLoading()).toBe(false);
    });

    it('should restore an old version as a new draft', () => {

        create();

        component.restoreVersion(1);

        expect(service.restore).toHaveBeenCalledWith(
            {
                context: 'PLATFORM',
                siteKey: 'platform'
            },
            {
                expectedRevision: 2,
                sourceVersion: 1
            }
        );

        expect(component.state()?.draftVersion).toBe(3);
        expect(component.successMessage()).not.toBe('');
    });

    it.each([
        { status: 409, conflict: true },
        { status: 412, conflict: true },
        { status: 500, conflict: true },
        { status: 0, conflict: true },
        { status: 403, conflict: false },
        { status: 401, conflict: false },
        { status: 400, conflict: false },
        { status: 422, conflict: false },
        { status: 404, conflict: false }
    ])('should handle mutation status $status', test => {

        create();

        service.saveDraft.mockReturnValue(
            throwError(
                () => new HttpErrorResponse({ status: test.status })
            )
        );

        component.setContent('name', 'Updated');

        component.saveDraft();

        expect(component.errorMessage()).not.toBe('');
        expect(component.conflict()).toBe(test.conflict);
        expect(component.writing()).toBe(false);
        expect(component.dirty()).toBe(true);
    });

    it('should handle unknown errors and retain the local draft', () => {

        create();

        service.saveDraft.mockReturnValue(
            throwError(() => new Error('Unexpected error'))
        );

        component.setContent('name', 'Unsaved draft');
        component.saveDraft();

        expect(component.errorMessage()).not.toBe('');
        expect(component.draft()?.name).toBe('Unsaved draft');
    });

    it('should prevent navigation while saving', () => {

        create();

        const response = new Subject<WebsiteEditorState>();

        service.saveDraft.mockReturnValue(response);

        component.setContent('name', 'Saving draft');
        component.saveDraft();

        expect(component.writing()).toBe(true);
        expect(component.canLeave()).toBe(false);

        response.next({
            ...initialState,
            revision: 3,
            content: {
                ...initialState.content,
                name: 'Saving draft'
            }
        });

        response.complete();

        expect(component.writing()).toBe(false);
        expect(component.canLeave()).toBe(true);
    });

    it('should ask for confirmation before leaving a dirty editor', () => {

        create();

        expect(component.canLeave()).toBe(true);

        component.setContent('name', 'Unsaved');

        vi.mocked(window.confirm).mockReturnValue(false);

        expect(component.canLeave()).toBe(false);

        vi.mocked(window.confirm).mockReturnValue(true);

        expect(component.canLeave()).toBe(true);
    });

    it('should prevent browser unload when changes are unsaved', () => {

        create();

        const preventDefault = vi.fn();

        const event = {
            preventDefault,
            returnValue: 'initial'
        } as unknown as BeforeUnloadEvent;

        component.beforeUnload(event);

        expect(preventDefault).not.toHaveBeenCalled();

        component.setContent('name', 'Unsaved');

        component.beforeUnload(event);

        expect(preventDefault).toHaveBeenCalled();
        expect(event.returnValue).toBe('');
    });

    it('should normalize optional values and resolve section labels', () => {

        create();

        expect(component.nullable(null)).toBeNull();
        expect(component.nullable(' ')).toBeNull();
        expect(component.nullable('Description')).toBe('Description');

        expect(component.sectionLabel('ABOUT')).not.toBe('ABOUT');
    });
});
