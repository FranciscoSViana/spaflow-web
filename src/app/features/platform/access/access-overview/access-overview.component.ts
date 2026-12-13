import {
    Component
} from '@angular/core';

interface AccessOverviewLink {

    readonly label: string;

    readonly route: string;
}

interface AccessOverviewSection {

    readonly title: string;

    readonly description: string;

    readonly capabilities: readonly string[];

    readonly links: readonly AccessOverviewLink[];
}

@Component({

    selector: 'app-access-overview',

    standalone: false,

    templateUrl: './access-overview.component.html',

    styleUrl: './access-overview.component.scss'
})
export class AccessOverviewComponent {

    readonly sections: readonly AccessOverviewSection[] = [

        {
            title: 'Usuários globais',

            description:
                'Administração dos usuários responsáveis pela plataforma SpaFlow.',

            capabilities: [

                'Consultar usuários globais',

                'Consultar situações cadastrais',

                'Consultar vínculos administrativos',

                'Atribuir papéis globais'
            ],

            links: [

                {
                    label: 'Gerenciar usuários',

                    route: '/platform/access/users'
                }
            ]
        },

        {
            title: 'Papéis e permissões globais',

            description:
                'Consulta da estrutura de autorização da administração global.',

            capabilities: [

                'Consultar papéis globais',

                'Identificar papéis protegidos',

                'Consultar permissões dos papéis',

                'Consultar o catálogo de permissões'
            ],

            links: [

                {
                    label: 'Consultar papéis',

                    route: '/platform/access/roles'
                },

                {
                    label: 'Consultar permissões',

                    route: '/platform/access/permissions'
                }
            ]
        },

        {
            title: 'Acessos dos estabelecimentos',

            description:
                'Administração dos acessos vinculados a cada estabelecimento.',

            capabilities: [

                'Consultar usuários do estabelecimento',

                'Criar papéis personalizados',

                'Gerenciar permissões dos papéis',

                'Gerenciar atribuições e exceções individuais'
            ],

            links: [

                {
                    label: 'Selecionar estabelecimento',

                    route: '/platform/tenants'
                }
            ]
        },

        {
            title: 'Acessos de suporte',

            description:
                'Administração de concessões temporárias de acesso aos estabelecimentos.',

            capabilities: [

                'Consultar concessões temporárias',

                'Conceder acesso de suporte',

                'Revogar concessões ativas',

                'Consultar o histórico de concessões'
            ],

            links: [

                {
                    label: 'Gerenciar acessos de suporte',

                    route: '/platform/access/support-grants'
                }
            ]
        }
    ];
}
