import {
    Component,
    DestroyRef,
    HostListener,
    OnInit,
    computed,
    inject,
    signal
} from '@angular/core';

import {
    ActivatedRoute
} from '@angular/router';

import {
    HttpErrorResponse
} from '@angular/common/http';

import {
    takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
    Observable,
    finalize
} from 'rxjs';

import {
    AuthService
} from '../../../../core/auth/services/auth';

import {
    TenantPermissionService
} from '../../../../core/auth/services/tenant-permission.service';

import {
    ESTABLISHMENT_SEGMENTS,
    PublicWebsite,
    WebsiteContact,
    WebsiteContent,
    WebsiteContentCard,
    WebsiteEditorState,
    WebsiteHero,
    WebsiteSection,
    WebsiteSectionType,
    WebsiteTheme,
    WebsiteVersion,
    WebsiteVersionDetail
} from '../../models/website.model';

import {
    WebsiteEditorSession,
    WebsiteEditorTarget
} from '../../models/website-editor-target.model';

import {
    WebsiteAdminService
} from '../../services/website-admin.service';

import {
    WEBSITE_ACTIONS,
    WEBSITE_SECTIONS,
    isAllowedWebsiteAction,
    isAllowedWebsiteSection,
    validateWebsiteContent
} from '../../validators/website-content.validator';

@Component({

    selector: 'app-website-editor',

    standalone: false,

    templateUrl: './website-editor.component.html',

    styleUrl: './website-editor.component.scss'
})
export class WebsiteEditorComponent implements OnInit {

    private readonly auth = inject(AuthService);

    private readonly permissions =
        inject(TenantPermissionService);

    private readonly route = inject(ActivatedRoute);

    private readonly service = inject(WebsiteAdminService);

    private readonly destroyRef = inject(DestroyRef);

    readonly platform =
        this.route.snapshot.data['websiteScope'] === 'PLATFORM';

    readonly segments = ESTABLISHMENT_SEGMENTS;

    readonly session =
        signal<WebsiteEditorSession | null>(null);

    readonly state =
        signal<WebsiteEditorState | null>(null);

    readonly draft =
        signal<WebsiteContent | null>(null);

    readonly loading = signal(false);

    readonly writing = signal(false);

    readonly conflict = signal(false);

    readonly errorMessage = signal('');

    readonly successMessage = signal('');

    readonly previewMode =
        signal<'DESKTOP' | 'MOBILE'>('DESKTOP');

    readonly versions = signal<WebsiteVersion[]>([]);

    readonly historyPage = signal(0);

    readonly historyLoading = signal(false);

    readonly historyError = signal('');

    readonly historyPreview =
        signal<WebsiteVersionDetail | null>(null);

    readonly historyPageSize = 20;

    private historySequence = 0;

    readonly availableActions = WEBSITE_ACTIONS.filter(
        item => isAllowedWebsiteAction(
            item.value,
            this.platform
        )
    );

    readonly availableSections = computed(() => {

        const existing = this.draft()?.sections ?? [];

        return WEBSITE_SECTIONS.filter(item =>

            isAllowedWebsiteSection(
                item.type,
                this.platform
            )

            && !existing.some(
                section => section.type === item.type
            )
        );
    });

    readonly sessionMatches = computed(() => {

        const session = this.session();

        if (!session) {
            return false;
        }

        const context = session.target.context;

        const user = this.auth.user(context);

        return this.auth.isAuthenticated(context)

            && this.auth.generation(context)
            === session.generation

            && user?.userId === session.userId

            && user.context === context

            && (
                context === 'PLATFORM'

                || user.tenantId === session.target.siteKey
            );
    });

    readonly canRead = computed(() => {

        if (!this.sessionMatches()) {

            return false;
        }

        return this.platform

            ? this.auth.hasRole(
                ['PLATFORM_OWNER'],
                'PLATFORM'
            )

            : this.permissions.hasPermission(
                'tenant.settings.read'
            );
    });

    readonly canWrite = computed(() => {

        if (!this.canRead()) {
            return false;
        }

        if (
            this.auth.busy(
                this.platform ? 'PLATFORM' : 'TENANT'
            )
        ) {
            return false;
        }

        return this.platform

            || this.permissions.hasPermission(
                'tenant.settings.manage'
            );
    });

    readonly dirty = computed(() => {

        const state = this.state();

        const draft = this.draft();

        return !!state

            && !!draft

            && JSON.stringify(state.content)
            !== JSON.stringify(draft);
    });

    readonly validationErrors = computed(() => {

        const content = this.draft();

        return content

            ? validateWebsiteContent(
                content,
                this.platform
            )

            : [];
    });

    readonly previewWebsite = computed<PublicWebsite | null>(() => {

        const state = this.state();

        const version = this.historyPreview();

        const content =
            version?.content ?? this.draft();

        if (!state || !content) {

            return null;
        }

        return {

            slug: null,

            version:
                version?.version
                ?? state.draftVersion
                ?? 0,

            publishedAt:
                state.publishedAt ?? '',

            bookingEnabled: false,

            content
        };
    });

    ngOnInit(): void {

        const context =
            this.platform ? 'PLATFORM' : 'TENANT';

        const user = this.auth.user(context);

        if (!user || user.context !== context) {

            this.errorMessage.set(
                'Não foi possível identificar a sessão administrativa.'
            );

            return;
        }

        let target: WebsiteEditorTarget;

        if (this.platform) {

            target = {
                context: 'PLATFORM',
                siteKey: 'platform'
            };

        } else {

            if (!user.tenantId) {

                this.errorMessage.set(
                    'Não foi possível identificar o estabelecimento.'
                );

                return;
            }

            target = {
                context: 'TENANT',
                siteKey: user.tenantId
            };
        }

        this.session.set({

            target,

            userId: user.userId,

            generation: this.auth.generation(context)
        });

        this.reload();
    }

    reload(): void {

        const session = this.session();

        if (
            !session
            || !this.canRead()
            || this.loading()
            || this.writing()
        ) {
            return;
        }

        if (
            this.dirty()
            && !window.confirm(
                'Descartar as alterações locais e recarregar o site?'
            )
        ) {

            return;
        }

        this.loading.set(true);

        this.errorMessage.set('');

        this.successMessage.set('');

        this.service.get(session.target)

            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.loading.set(false))
            )

            .subscribe({

                next: response => {

                    if (this.acceptState(response)) {

                        this.loadVersions(0);
                    }
                },

                error: error => this.handleError(error, false)
            });
    }

    setContent<K extends keyof WebsiteContent>(
        key: K,
        value: WebsiteContent[K]
    ): void {

        this.change(content => ({
            ...content,
            [key]: value
        }));
    }

    setTheme<K extends keyof WebsiteTheme>(
        key: K,
        value: WebsiteTheme[K]
    ): void {

        this.change(content => ({

            ...content,

            theme: {
                ...content.theme,
                [key]: value
            }
        }));
    }

    setHero<K extends keyof WebsiteHero>(
        key: K,
        value: WebsiteHero[K]
    ): void {

        this.change(content => ({

            ...content,

            hero: {
                ...content.hero,
                [key]: value
            }
        }));
    }

    setContact<K extends keyof WebsiteContact>(
        key: K,
        value: WebsiteContact[K]
    ): void {

        this.change(content => ({

            ...content,

            contact: {
                ...content.contact,
                [key]: value
            }
        }));
    }

    addSection(value: string): void {

        const option = this.availableSections().find(
            section => section.type === value
        );

        if (!option) {
            return;
        }

        this.change(content => {

            if (content.sections.length >= 12) {
                return content;
            }

            return {

                ...content,

                sections: [

                    ...content.sections,

                    {
                        type: option.type,
                        heading: option.label,
                        body: null,
                        enabled: true,
                        cards: []
                    }
                ]
            };
        });
    }

    updateSection<K extends keyof WebsiteSection>(
        index: number,
        key: K,
        value: WebsiteSection[K]
    ): void {

        this.change(content => ({

            ...content,

            sections: content.sections.map(
                (section, current) =>

                    current === index

                        ? { ...section, [key]: value }

                        : section
            )
        }));
    }

    moveSection(index: number, direction: -1 | 1): void {

        this.change(content => {

            const sections = [...content.sections];

            const next = index + direction;

            if (
                index < 0
                || index >= sections.length
                || next < 0
                || next >= sections.length
            ) {
                return content;
            }

            [sections[index], sections[next]] = [
                sections[next],
                sections[index]
            ];

            return {
                ...content,
                sections
            };
        });
    }

    removeSection(index: number): void {

        if (!this.canChange()) {
            return;
        }

        if (
            !window.confirm(
                'Remover esta seção do rascunho?'
            )
        ) {
            return;
        }

        this.change(content => ({

            ...content,

            sections: content.sections.filter(
                (_, current) => current !== index
            )
        }));
    }

    addCard(sectionIndex: number): void {

        const section =
            this.draft()?.sections[sectionIndex];

        if (
            !section
            || section.cards.length >= 12
        ) {
            return;
        }

        this.updateSection(

            sectionIndex,

            'cards',

            [
                ...section.cards,
                {
                    title: '',
                    body: null,
                    imageUrl: null
                }
            ]
        );
    }

    updateCard<K extends keyof WebsiteContentCard>(

        sectionIndex: number,

        cardIndex: number,

        key: K,

        value: WebsiteContentCard[K]

    ): void {

        const section =
            this.draft()?.sections[sectionIndex];

        if (!section) {
            return;
        }

        this.updateSection(

            sectionIndex,

            'cards',

            section.cards.map(
                (card, current) =>

                    current === cardIndex

                        ? {
                            ...card,
                            [key]: value
                        }

                        : card
            )
        );
    }

    removeCard(
        sectionIndex: number,
        cardIndex: number
    ): void {

        const section =
            this.draft()?.sections[sectionIndex];

        if (!section) {
            return;
        }

        this.updateSection(

            sectionIndex,

            'cards',

            section.cards.filter(
                (_, current) => current !== cardIndex
            )
        );
    }

    saveDraft(): void {

        const session = this.session();

        const state = this.state();

        const content = this.draft();

        if (
            !session
            || !state
            || !content
            || !this.canChange()
            || (!this.dirty() && state.draftVersion !== null)
            || this.validationErrors().length > 0
        ) {
            return;
        }

        this.mutate(

            this.service.saveDraft(
                session.target,
                {
                    expectedRevision: state.revision,
                    content: structuredClone(content)
                }
            ),

            'Rascunho salvo com sucesso.'
        );
    }

    publish(): void {

        const session = this.session();

        const state = this.state();

        if (
            !session
            || !state
            || !this.canChange()
            || this.dirty()
            || state.draftVersion === null
            || state.draftVersion === state.publishedVersion
            || this.validationErrors().length > 0
        ) {

            return;
        }

        if (
            !window.confirm(
                'Publicar esta versão para todos os visitantes?'
            )
        ) {
            return;
        }

        this.mutate(

            this.service.publish(
                session.target,
                {
                    expectedRevision: state.revision
                }
            ),

            'Site publicado com sucesso.'
        );
    }

    unpublish(): void {

        const session = this.session();

        const state = this.state();

        if (
            !session
            || !state
            || !this.canChange()
            || this.dirty()
            || state.publishedVersion === null
        ) {

            return;
        }

        if (
            !window.confirm(
                'Retirar o site do ar? Seus rascunhos e versões serão preservados.'
            )
        ) {
            return;
        }

        this.mutate(

            this.service.unpublish(
                session.target,
                {
                    expectedRevision: state.revision
                }
            ),

            'Site despublicado.'
        );
    }

    discardChanges(): void {

        const state = this.state();

        if (
            !state
            || !this.dirty()
            || !this.canRead()
            || this.writing()
            || this.loading()
        ) {
            return;
        }

        if (
            !window.confirm(
                'Descartar as alterações não salvas?'
            )
        ) {
            return;
        }

        this.draft.set(
            structuredClone(state.content)
        );

        this.historyPreview.set(null);
    }

    loadVersions(page: number): void {

        const session = this.session();

        if (
            !session
            || !this.canRead()
            || page < 0
        ) {
            return;
        }

        const sequence = ++this.historySequence;

        this.historyLoading.set(true);

        this.historyError.set('');

        this.service.listVersions(
            session.target,
            page,
            this.historyPageSize
        )
            .pipe(

                takeUntilDestroyed(this.destroyRef),

                finalize(() => {

                    if (sequence === this.historySequence) {

                        this.historyLoading.set(false);
                    }
                })

            ).subscribe({

                next: versions => {

                    if (
                        sequence !== this.historySequence
                        || !this.canRead()
                    ) {
                        return;
                    }

                    this.versions.set(versions);

                    this.historyPage.set(page);
                },

                error: () => {

                    if (sequence === this.historySequence) {

                        this.historyError.set(
                            'Não foi possível carregar o histórico.'
                        );
                    }
                }
            });
    }

    inspectVersion(version: number): void {

        const session = this.session();

        if (
            !session
            || !this.canRead()
            || this.historyLoading()
            || this.writing()
        ) {
            return;
        }

        this.historyLoading.set(true);

        this.historyError.set('');

        this.service.getVersion(
            session.target,
            version
        )
            .pipe(

                takeUntilDestroyed(this.destroyRef),

                finalize(() => this.historyLoading.set(false))

            ).subscribe({

                next: response => {

                    if (this.canRead()) {

                        this.historyPreview.set(response);
                    }
                },

                error: () => {

                    this.historyError.set(
                        'Não foi possível carregar a versão.'
                    );
                }
            });
    }

    restoreVersion(version: number): void {

        const session = this.session();

        const state = this.state();

        if (
            !session
            || !state
            || !this.canChange()
            || this.dirty()
        ) {
            return;
        }

        if (
            !window.confirm(
                `Restaurar a versão ${version} como um novo rascunho?`
            )
        ) {
            return;
        }

        this.mutate(

            this.service.restore(
                session.target,
                {
                    expectedRevision: state.revision,
                    sourceVersion: version
                }
            ),

            'Versão restaurada como novo rascunho.'
        );
    }

    backToDraftPreview(): void {

        this.historyPreview.set(null);
    }

    nullable(value: string | null): string | null {

        return value?.trim()
            ? value
            : null;
    }

    sectionLabel(type: WebsiteSectionType): string {

        return WEBSITE_SECTIONS.find(
            section => section.type === type
        )?.label ?? type;
    }

    canLeave(): boolean {

        if (this.writing()) {
            return false;
        }

        if (!this.dirty()) {
            return true;
        }

        return window.confirm(
            'Existem alterações não salvas. Deseja sair do editor?'
        );
    }

    @HostListener('window:beforeunload', ['$event'])
    beforeUnload(event: BeforeUnloadEvent): void {

        if (this.writing() || this.dirty()) {

            event.preventDefault();

            event.returnValue = '';
        }
    }

    private canChange(): boolean {

        return this.canWrite()

            && !this.loading()

            && !this.writing()

            && !this.conflict();
    }

    private change(
        updater: (content: WebsiteContent) => WebsiteContent
    ): void {

        const current = this.draft();

        if (!current || !this.canChange()) {
            return;
        }

        this.draft.set(
            updater(current)
        );

        this.historyPreview.set(null);

        this.successMessage.set('');
    }

    private acceptState(
        response: WebsiteEditorState
    ): boolean {

        const target =
            this.session()?.target;

        if (
            !target
            || !this.canRead()
            || response.siteKey !== target.siteKey
        ) {

            this.state.set(null);

            this.draft.set(null);

            this.errorMessage.set(
                'A resposta não corresponde à sessão atual.'
            );

            return false;
        }

        this.state.set(response);

        this.draft.set(
            structuredClone(response.content)
        );

        this.conflict.set(false);

        this.historyPreview.set(null);

        return true;
    }

    private mutate(
        request: Observable<WebsiteEditorState>,
        message: string
    ): void {

        if (!this.canChange()) {
            return;
        }

        this.writing.set(true);

        this.errorMessage.set('');

        this.successMessage.set('');

        request
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.writing.set(false))
            )
            .subscribe({

                next: response => {

                    if (this.acceptState(response)) {

                        this.successMessage.set(message);

                        this.loadVersions(0);
                    }
                },

                error: error => this.handleError(error, true)
            });
    }

    private handleError(
        error: unknown,
        mutation: boolean
    ): void {

        if (!(error instanceof HttpErrorResponse)) {

            this.errorMessage.set(
                'Não foi possível concluir a operação.'
            );

            return;
        }

        if (
            error.status === 409
            || error.status === 412
        ) {

            this.conflict.set(true);

            this.errorMessage.set(
                'O site foi alterado por outra operação. Recarregue a versão atual antes de continuar.'
            );

            return;
        }

        if (
            mutation
            && (
                error.status === 0
                || error.status >= 500
            )
        ) {

            this.conflict.set(true);

            this.errorMessage.set(
                'Não foi possível confirmar o resultado. Recarregue o site antes de repetir a operação.'
            );

            return;
        }

        if (error.status === 403) {

            this.errorMessage.set(
                'Você não possui permissão para esta operação.'
            );

        } else if (error.status === 401) {

            this.errorMessage.set(
                'Sua sessão não está mais autorizada.'
            );

        } else if (error.status === 400 || error.status === 422) {

            this.errorMessage.set(
                'O conteúdo não atende às regras de validação do site.'
            );

        } else {

            this.errorMessage.set(
                'Não foi possível concluir a operação.'
            );
        }
    }
}
