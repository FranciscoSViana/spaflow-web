import {
    ComponentFixture,
    TestBed
} from '@angular/core/testing';

import {
    provideRouter,
    RouterLink
} from '@angular/router';

import {
    By
} from '@angular/platform-browser';

import {
    AccessOverviewComponent
} from './access-overview.component';

describe('AccessOverviewComponent', () => {

    let fixture: ComponentFixture<AccessOverviewComponent>;

    let component: AccessOverviewComponent;

    let element: HTMLElement;

    const allowedDestinations = [

        '/platform/overview',

        '/platform/tenants',

        '/platform/access/users',

        '/platform/access/roles',

        '/platform/access/permissions',

        '/platform/access/support-grants'
    ];

    const expectedSectionTitles = [

        'Usuários globais',

        'Papéis e permissões globais',

        'Acessos dos estabelecimentos',

        'Acessos de suporte'
    ];

    function destinations(): (string | undefined)[] {

        return fixture.debugElement.queryAll(
            By.directive(RouterLink)
        ).map(link =>

            link.injector.get(RouterLink)
                .urlTree?.toString()
        );
    }

    function findSection(title: string) {

        return component.sections.find(
            section => section.title === title
        );
    }

    function findCard(
        title: string
    ): HTMLElement | undefined {

        return Array.from(
            element.querySelectorAll<HTMLElement>(
                '.access-card'
            )
        ).find(card =>

            card.querySelector('h2')
                ?.textContent?.trim() === title
        );
    }

    beforeEach(async () => {

        await TestBed.configureTestingModule({

            declarations: [
                AccessOverviewComponent
            ],

            imports: [
                RouterLink
            ],

            providers: [
                provideRouter([])
            ],

            errorOnUnknownElements: true,

            errorOnUnknownProperties: true

        }).compileComponents();

        fixture = TestBed.createComponent(
            AccessOverviewComponent
        );

        component = fixture.componentInstance;

        element = fixture.nativeElement as HTMLElement;

        fixture.detectChanges();
    });

    // Cenários originais preservados.

    it('deve criar o componente', () => {

        expect(component).toBeTruthy();
    });

    it('deve apresentar o título da gestão de acessos', () => {

        expect(
            element.querySelector(
                '#access-overview-title'
            )?.textContent?.trim()
        ).toBe('Gestão de acessos');
    });

    it('deve apresentar quatro áreas administrativas', () => {

        expect(component.sections).toHaveLength(4);

        expect(
            element.querySelectorAll('.access-card')
        ).toHaveLength(4);
    });

    it('deve apresentar a área de usuários globais', () => {

        expect(element.textContent).toContain(
            'Usuários globais'
        );
    });

    it('deve apresentar papéis e permissões globais', () => {

        expect(element.textContent).toContain(
            'Papéis e permissões globais'
        );
    });

    it('deve apresentar acessos dos estabelecimentos', () => {

        expect(element.textContent).toContain(
            'Acessos dos estabelecimentos'
        );
    });

    it('deve apresentar as capacidades de cada área', () => {

        const cards = Array.from(
            element.querySelectorAll('.access-card')
        );

        expect(cards).toHaveLength(4);

        cards.forEach(card => {

            expect(
                card.querySelectorAll(
                    '.capability-list li'
                )
            ).toHaveLength(4);
        });
    });

    it('deve informar o contexto administrativo restrito', () => {

        expect(
            element.querySelector('.access-context')
                ?.textContent?.trim()
        ).toBe('PLATFORM_OWNER');
    });

    it('deve informar que os escopos são distintos', () => {

        expect(
            element.querySelector('.access-notice')
                ?.textContent
        ).toContain('escopos distintos');
    });

    it('não deve indicar interfaces em desenvolvimento', () => {

        expect(
            element.querySelectorAll(
                '.implementation-status'
            )
        ).toHaveLength(0);
    });

    it('deve disponibilizar navegação para a visão geral', () => {

        expect(destinations()).toContain(
            '/platform/overview'
        );
    });

    it('deve disponibilizar navegação para estabelecimentos', () => {

        expect(destinations()).toContain(
            '/platform/tenants'
        );
    });

    it('deve disponibilizar somente destinos conhecidos', () => {

        const actualDestinations = destinations();

        expect(
            actualDestinations.length
        ).toBeGreaterThan(0);

        actualDestinations.forEach(destination => {

            expect(allowedDestinations).toContain(
                destination
            );
        });

        allowedDestinations.forEach(destination => {

            expect(actualDestinations).toContain(
                destination
            );
        });
    });

    it('não deve disponibilizar operações de escrita', () => {

        expect(
            element.querySelectorAll(
                'button, form, input, select, textarea'
            )
        ).toHaveLength(0);
    });

    it('deve possuir apenas um título principal', () => {

        expect(
            element.querySelectorAll('h1')
        ).toHaveLength(1);
    });

    it('deve identificar a localização atual', () => {

        expect(
            element.querySelector(
                '.breadcrumb [aria-current="page"]'
            )?.textContent?.trim()
        ).toBe('Gestão de acessos');
    });

    it('deve disponibilizar usuários globais', () => {

        expect(destinations()).toContain(
            '/platform/access/users'
        );
    });

    it('deve disponibilizar papéis globais', () => {

        expect(destinations()).toContain(
            '/platform/access/roles'
        );
    });

    it('deve disponibilizar permissões globais', () => {

        expect(destinations()).toContain(
            '/platform/access/permissions'
        );
    });

    it('deve disponibilizar seleção de estabelecimento', () => {

        const section = findSection(
            'Acessos dos estabelecimentos'
        );

        expect(section).toBeDefined();

        expect(section?.links).toContainEqual({

            label: 'Selecionar estabelecimento',

            route: '/platform/tenants'
        });
    });

    it('deve possuir navegação em todas as áreas', () => {

        expect(component.sections).toHaveLength(4);

        component.sections.forEach(section => {

            expect(
                section.links.length
            ).toBeGreaterThan(0);
        });
    });

    // Novos cenários: suporte e integridade da navegação.

    it('deve apresentar exatamente as áreas administrativas conhecidas', () => {

        const titles = component.sections.map(
            section => section.title
        );

        expect(
            [...titles].sort()
        ).toEqual(
            [...expectedSectionTitles].sort()
        );
    });

    it('deve apresentar a área de acessos de suporte', () => {

        const section = findSection(
            'Acessos de suporte'
        );

        const card = findCard(
            'Acessos de suporte'
        );

        expect(section).toBeDefined();

        expect(card).toBeDefined();

        expect(card?.textContent).toContain(
            'concessões temporárias'
        );
    });

    it('deve apresentar as capacidades de suporte', () => {

        const section = findSection(
            'Acessos de suporte'
        );

        expect(section?.capabilities).toEqual([

            'Consultar concessões temporárias',

            'Conceder acesso de suporte',

            'Revogar concessões ativas',

            'Consultar o histórico de concessões'
        ]);
    });

    it('deve renderizar todas as capacidades de suporte', () => {

        const card = findCard(
            'Acessos de suporte'
        );

        expect(card).toBeDefined();

        const capabilities = Array.from(
            card!.querySelectorAll(
                '.capability-list li'
            )
        ).map(item =>
            item.textContent?.trim()
        );

        expect(capabilities).toEqual([

            'Consultar concessões temporárias',

            'Conceder acesso de suporte',

            'Revogar concessões ativas',

            'Consultar o histórico de concessões'
        ]);
    });

    it('deve disponibilizar navegação para concessões de suporte', () => {

        expect(destinations()).toContain(
            '/platform/access/support-grants'
        );
    });

    it('deve associar a navegação de suporte à área correspondente', () => {

        const section = findSection(
            'Acessos de suporte'
        );

        expect(section?.links).toEqual([
            {
                label: 'Gerenciar acessos de suporte',

                route: '/platform/access/support-grants'
            }
        ]);
    });

    it('deve renderizar exatamente um link de suporte', () => {

        const supportLinks = destinations().filter(
            destination =>
                destination === '/platform/access/support-grants'
        );

        expect(supportLinks).toHaveLength(1);

        const card = findCard(
            'Acessos de suporte'
        );

        expect(card).toBeDefined();

        const links = card!.querySelectorAll('a');

        expect(links).toHaveLength(1);

        expect(
            links[0].textContent?.trim()
        ).toBe('Gerenciar acessos de suporte');
    });

    it('não deve apresentar áreas administrativas duplicadas', () => {

        const titles = component.sections.map(
            section => section.title
        );

        expect(
            new Set(titles).size
        ).toBe(titles.length);
    });

    it('não deve apresentar destinos administrativos externos', () => {

        destinations().forEach(destination => {

            expect(destination).toBeDefined();

            expect(
                destination?.startsWith('/platform/')
            ).toBe(true);
        });
    });

    it('deve preservar o aviso de autorização e rastreabilidade', () => {

        const notice = element.querySelector(
            '.access-notice'
        )?.textContent;

        expect(notice).toContain(
            'autorização do servidor'
        );

        expect(notice).toContain(
            'rastreabilidade'
        );
    });
});
