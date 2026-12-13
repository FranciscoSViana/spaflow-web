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

        '/platform/access/permissions'
    ];

    function destinations(): (string | undefined)[] {

        return fixture.debugElement.queryAll(
            By.directive(RouterLink)
        ).map(link =>

            link.injector.get(RouterLink)
                .urlTree?.toString()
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

    it('deve apresentar três áreas administrativas', () => {

        expect(component.sections).toHaveLength(3);

        expect(
            element.querySelectorAll('.access-card')
        ).toHaveLength(3);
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

        cards.forEach(card => {

            expect(
                card.querySelectorAll('.capability-list li')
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

        destinations().forEach(destination => {

            expect(allowedDestinations).toContain(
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

        expect(
            component.sections[2].links
        ).toContainEqual({

            label: 'Selecionar estabelecimento',

            route: '/platform/tenants'
        });
    });

    it('deve possuir navegação em todas as áreas', () => {

        component.sections.forEach(section => {

            expect(
                section.links.length
            ).toBeGreaterThan(0);
        });
    });
});
