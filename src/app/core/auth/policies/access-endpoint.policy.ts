import {
    AuthenticationContext
} from '../models/auth';

import {
    environment
} from '../../../../environments/environment';

export type AccessEndpointScope =
    | 'PLATFORM'
    | 'TENANT'
    | 'TENANT_SELF';

export interface AccessEndpointPolicy {

    readonly scope: AccessEndpointScope;

    readonly tenantId: string | null;
}

interface AccessEndpointRule {

    readonly method: string;

    readonly pattern: RegExp;
}

const UUID =
    '[0-9a-fA-F]{8}-'
    + '[0-9a-fA-F]{4}-'
    + '[0-9a-fA-F]{4}-'
    + '[0-9a-fA-F]{4}-'
    + '[0-9a-fA-F]{12}';

const NIL_UUID =
    '00000000-0000-0000-0000-000000000000';

const TENANT_SELF_PERMISSIONS =
    '/access/me/permissions';

const SUPPORT_GRANT_BASE =
    '/access/platform/support-grants';

const SUPPORT_GRANT_RULES:
    readonly AccessEndpointRule[] = [

        {
            method: 'GET',
            pattern: /^\/access\/platform\/support-grants\/permissions$/
        },

        {
            method: 'GET',
            pattern: /^\/access\/platform\/support-grants$/
        },

        {
            method: 'POST',
            pattern: /^\/access\/platform\/support-grants$/
        },

        {
            method: 'GET',
            pattern: new RegExp(
                `^${SUPPORT_GRANT_BASE}/${UUID}$`
            )
        },

        {
            method: 'PATCH',
            pattern: new RegExp(
                `^${SUPPORT_GRANT_BASE}/${UUID}/revoke$`
            )
        }
    ];

const PLATFORM_RULES:
    readonly AccessEndpointRule[] = [

        {
            method: 'GET',
            pattern: /^\/access\/platform\/users$/
        },

        {
            method: 'GET',
            pattern: /^\/access\/platform\/roles$/
        },

        {
            method: 'GET',
            pattern: /^\/access\/platform\/permissions$/
        },

        {
            method: 'GET',
            pattern: new RegExp(
                `^/access/platform/roles/${UUID}/permissions$`
            )
        },

        {
            method: 'PUT',
            pattern: new RegExp(
                `^/access/platform/users/${UUID}/role$`
            )
        },

        ...SUPPORT_GRANT_RULES
    ];

const TENANT_BASE =
    `/access/tenants/(${UUID})`;

const TENANT_RULES:
    readonly AccessEndpointRule[] = [

        {
            method: 'GET',
            pattern: new RegExp(
                `^${TENANT_BASE}/users$`
            )
        },

        {
            method: 'GET',
            pattern: new RegExp(
                `^${TENANT_BASE}/roles$`
            )
        },

        {
            method: 'GET',
            pattern: new RegExp(
                `^${TENANT_BASE}/permissions$`
            )
        },

        {
            method: 'GET',
            pattern: new RegExp(
                `^${TENANT_BASE}/roles/${UUID}/permissions$`
            )
        },

        {
            method: 'GET',
            pattern: new RegExp(
                `^${TENANT_BASE}/users/${UUID}/roles$`
            )
        },

        {
            method: 'GET',
            pattern: new RegExp(
                `^${TENANT_BASE}/users/${UUID}/permissions$`
            )
        },

        {
            method: 'POST',
            pattern: new RegExp(
                `^${TENANT_BASE}/roles$`
            )
        },

        {
            method: 'PUT',
            pattern: new RegExp(
                `^${TENANT_BASE}/roles/${UUID}/permissions$`
            )
        },

        {
            method: 'POST',
            pattern: new RegExp(
                `^${TENANT_BASE}/users/${UUID}/roles$`
            )
        },

        {
            method: 'DELETE',
            pattern: new RegExp(
                `^${TENANT_BASE}/users/${UUID}/roles/${UUID}$`
            )
        },

        {
            method: 'PUT',
            pattern: new RegExp(
                `^${TENANT_BASE}/users/${UUID}/permissions$`
            )
        }
    ];

function extractPath(
    url: string
): string {

    return url.split(/[?#]/, 1)[0];
}

function relativePath(
    url: string
): string | null {

    const base = environment.apiUrl;

    const path = extractPath(url);

    if (!path.startsWith(`${base}/`)) {

        return null;
    }

    return path.substring(base.length);
}

function isSafePath(
    path: string
): boolean {

    return !path.includes('\\')

        && !path.includes('%')

        && !path.includes('//')

        && !path.includes(';')

        && !/[\u0000-\u0020\u007f]/.test(path)

        && !path.split('/').some(

            segment =>

                segment === '.'

                || segment === '..'

                || segment.toLowerCase() === NIL_UUID
        );
}

/**
 * Identifica caminhos potencialmente sensíveis.
 *
 * Nunca utilizar o resultado para autorizar
 * requisições.
 */
function normalizeForDetection(
    path: string
): string {

    let normalized = path;

    for (let attempt = 0; attempt < 4; attempt++) {

        const decoded = normalized.replace(

            /%([0-9a-fA-F]{2})/g,

            (_, hexadecimal: string) =>

                String.fromCharCode(

                    Number.parseInt(
                        hexadecimal,
                        16
                    )
                )
        );

        if (decoded === normalized) {

            break;
        }

        normalized = decoded;
    }

    normalized = normalized

        .replace(/\\/g, '/')

        .replace(/[\u0000-\u0020\u007f]/g, '')

        .replace(/;[^/]*/g, '')

        .replace(/\/+/g, '/');

    const segments: string[] = [];

    for (const segment of normalized.split('/')) {

        if (!segment || segment === '.') {

            continue;
        }

        if (segment === '..') {

            segments.pop();

            continue;
        }

        segments.push(segment);
    }

    return `/${segments.join('/')}`;
}

export function isAccessApiDestination(
    url: string
): boolean {

    const path = extractPath(url);

    const relative = relativePath(url);

    if (

        relative !== null

        && /^\/access(?:\/|$)/i.test(relative)
    ) {

        return true;
    }

    if (

        !path.startsWith('/')

        || path.startsWith('//')
    ) {

        return false;
    }

    const normalizedPath =
        normalizeForDetection(path).toLowerCase();

    const normalizedBase =
        normalizeForDetection(
            environment.apiUrl
        ).toLowerCase();

    const accessBase =
        `${normalizedBase}/access`;

    return normalizedPath === accessBase

        || normalizedPath.startsWith(
            `${accessBase}/`
        );
}

export function resolveAccessEndpointPolicy(

    url: string,

    method: string

): AccessEndpointPolicy | null {

    const path = relativePath(url);

    if (

        path === null

        || !/^\/access(?:\/|$)/.test(path)

        || !isSafePath(path)
    ) {

        return null;
    }

    /*
     * Consulta das próprias permissões.
     *
     * O estabelecimento e o usuário são
     * determinados exclusivamente pelo backend
     * a partir da autenticação.
     */
    if (path === TENANT_SELF_PERMISSIONS) {

        if (

            method !== 'GET'

            || url !==
            `${environment.apiUrl}${TENANT_SELF_PERMISSIONS}`
        ) {

            return null;
        }

        return {

            scope: 'TENANT_SELF',

            tenantId: null
        };
    }

    for (const rule of PLATFORM_RULES) {

        if (

            rule.method === method

            && rule.pattern.test(path)
        ) {

            return {

                scope: 'PLATFORM',

                tenantId: null
            };
        }
    }

    for (const rule of TENANT_RULES) {

        if (rule.method !== method) {

            continue;
        }

        const match = rule.pattern.exec(path);

        if (match) {

            return {

                scope: 'TENANT',

                tenantId: match[1].toLowerCase()
            };
        }
    }

    return null;
}

export function isAccessContextAllowed(

    policy: AccessEndpointPolicy,

    context: AuthenticationContext | null

): boolean {

    switch (policy.scope) {

        case 'PLATFORM':

            return context === 'PLATFORM';

        case 'TENANT_SELF':

            return context === 'TENANT';

        case 'TENANT':

            return context === 'PLATFORM'

                || context === 'TENANT';

        default:

            return false;
    }
}

/**
 * Identifica somente a consulta das próprias
 * permissões efetivas.
 */
export function isTenantEffectivePermissionsEndpoint(

    url: string,

    method: string

): boolean {

    return resolveAccessEndpointPolicy(
        url,
        method
    )?.scope === 'TENANT_SELF';
}

/**
 * Identifica somente endpoints de suporte
 * reconhecidos pela política de acesso.
 *
 * Não concede autorização ao usuário.
 */
export function isSupportGrantEndpoint(

    url: string,

    method: string

): boolean {

    const path = relativePath(url);

    if (

        path === null

        || !isSafePath(path)
    ) {

        return false;
    }

    return SUPPORT_GRANT_RULES.some(

        rule =>

            rule.method === method

            && rule.pattern.test(path)
    );
}

/**
 * Operações de escrita de suporte não podem
 * ser repetidas automaticamente pelo interceptor.
 */
export function isSupportGrantWriteEndpoint(

    url: string,

    method: string

): boolean {

    return (

        method === 'POST'

        || method === 'PATCH'

    ) && isSupportGrantEndpoint(

        url,

        method
    );
}
