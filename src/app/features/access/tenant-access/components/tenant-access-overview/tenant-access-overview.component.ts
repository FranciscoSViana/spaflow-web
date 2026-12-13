import {
    Component,
    computed,
    inject
} from '@angular/core';

import {
    ActivatedRoute
} from '@angular/router';

import {
    toSignal
} from '@angular/core/rxjs-interop';

import {
    TenantAccessSessionService
} from '../../services/tenant-access-session.service';

import {
    isAccessUuid
} from '../../../validators/access-request.validator';

@Component({
    selector: 'app-tenant-access-overview',
    standalone: false,
    templateUrl: './tenant-access-overview.component.html',
    styleUrl: './tenant-access-overview.component.scss'
})
export class TenantAccessOverviewComponent {

    private readonly route = inject(ActivatedRoute);

    private readonly sessionService = inject(
        TenantAccessSessionService
    );

    private readonly routeParams = toSignal(
        this.route.paramMap,
        {
            initialValue: this.route.snapshot.paramMap
        }
    );

    private readonly routeData = toSignal(
        this.route.data,
        {
            initialValue: this.route.snapshot.data
        }
    );

    readonly session = computed(() => {

        const tenantId = this.routeParams().get('tenantId');

        const context: unknown =
            this.routeData()['authenticationContext'];

        if (
            !isAccessUuid(tenantId)
            || (
                context !== 'PLATFORM'
                && context !== 'TENANT'
            )
        ) {
            return null;
        }

        return this.sessionService.capture(
            context,
            tenantId
        );
    });

    readonly tenantId = computed(
        () => this.session()?.context.tenantId ?? null
    );

    readonly authorized = computed(
        () => this.session() !== null
    );

    readonly backLink = computed(() => {

        const session = this.session();

        if (
            session?.context.authenticationContext
            === 'PLATFORM'
        ) {

            return [
                '/platform/tenants',
                session.context.tenantId
            ];
        }

        if (
            this.routeData()['authenticationContext']
            === 'TENANT'
        ) {

            return ['/admin/dashboard'];
        }

        return ['/platform/tenants'];
    });

    readonly sections = [

        {
            title: 'Usuários e acessos',

            description:
                'Gerencie os acessos dos usuários vinculados ao estabelecimento.',

            capabilities: [
                'Consultar usuários e vínculos',
                'Consultar papéis atribuídos',
                'Atribuir e remover papéis',
                'Configurar exceções individuais ALLOW e DENY'
            ],

            route: 'users',

            action: 'Gerenciar usuários'
        },

        {
            title: 'Papéis',

            description:
                'Organize os papéis e suas permissões dentro do estabelecimento.',

            capabilities: [
                'Consultar papéis existentes',
                'Identificar papéis protegidos',
                'Criar papéis personalizados',
                'Configurar permissões dos papéis'
            ],

            route: 'roles',

            action: 'Gerenciar papéis'
        },

        {
            title: 'Permissões',

            description:
                'Consulte o catálogo de permissões disponíveis para o estabelecimento.',

            capabilities: [
                'Consultar permissões TENANT',
                'Pesquisar por código ou descrição',
                'Identificar permissões disponíveis',
                'Consultar o escopo de autorização'
            ],

            route: 'permissions',

            action: 'Consultar permissões'
        }

    ] as const;
}
