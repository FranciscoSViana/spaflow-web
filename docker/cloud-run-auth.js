const METADATA_BASE_URL =
    'http://169.254.169.254/computeMetadata/v1/instance/' +
    'service-accounts/default';

const METADATA_IDENTITY_URL =
    METADATA_BASE_URL + '/identity';

const METADATA_EMAIL_URL =
    METADATA_BASE_URL + '/email';

const REFRESH_MARGIN_MS = 120000;

const UPSTREAM_PATTERN =
    /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)?\.run\.app$/;

const SERVICE_ACCOUNT_PATTERN =
    /^[a-z0-9._-]+@[a-z0-9.-]+\.gserviceaccount\.com$/i;

function decodeClaims(token) {

    if (typeof token !== 'string' || !token) {

        throw new Error('Invalid identity token');

    }

    const parts = token.split('.');

    if (parts.length !== 3) {

        throw new Error('Invalid identity token format');

    }

    const payload = parts[1]
        .replace(/-/g, '+')
        .replace(/_/g, '/');

    const decoded = JSON.parse(
        Buffer.from(payload, 'base64').toString('utf8')
    );

    if (!Number.isFinite(decoded.exp)) {

        throw new Error('Invalid token expiration');

    }

    return decoded;
}

function validateToken(token, audience) {

    const claims = decodeClaims(token);

    if (claims.aud !== audience) {

        throw new Error('Invalid token audience');

    }

    if (
        claims.iss !== 'https://accounts.google.com' &&
        claims.iss !== 'accounts.google.com'
    ) {

        throw new Error('Invalid token issuer');

    }

    const expiresAt = claims.exp * 1000;

    if (
        expiresAt <= Date.now() + REFRESH_MARGIN_MS
    ) {

        throw new Error('Identity token expired');

    }

    return claims;
}

async function resolvePrincipal(claims) {

    if (
        typeof claims.email === 'string' &&
        SERVICE_ACCOUNT_PATTERN.test(claims.email)
    ) {

        return claims.email;

    }

    try {

        const response = await ngx.fetch(
            METADATA_EMAIL_URL,
            {
                method: 'GET',
                headers: {
                    'Metadata-Flavor': 'Google'
                }
            }
        );

        if (response.status !== 200) {

            return 'unavailable';

        }

        const email = (await response.text()).trim();

        return SERVICE_ACCOUNT_PATTERN.test(email)
            ? email
            : 'unavailable';

    } catch (error) {

        return 'unavailable';

    }
}

async function authorize(request) {

    let stage = 'configuration';

    try {

        const audience =
            request.variables.spaflow_audience;

        if (
            !audience ||
            !UPSTREAM_PATTERN.test(audience)
        ) {

            throw new Error('Invalid upstream');

        }

        const cache = ngx.shared.spaflow_tokens;

        stage = 'cache';

        let token = cache.get(audience);

        if (token) {

            try {

                validateToken(token, audience);

                request.variables.spaflow_identity_token =
                    token;

                return;

            } catch (error) {

                cache.delete(audience);

            }
        }

        stage = 'metadata_identity';

        const url =
            METADATA_IDENTITY_URL +
            '?audience=' +
            encodeURIComponent(audience) +
            '&format=full';

        const response = await ngx.fetch(
            url,
            {
                method: 'GET',
                headers: {
                    'Metadata-Flavor': 'Google'
                }
            }
        );

        if (response.status !== 200) {

            request.error(
                'SpaFlow IAM metadata response status=' +
                response.status
            );

            throw new Error('Identity service unavailable');

        }

        token = (await response.text()).trim();

        stage = 'token_validation';

        const claims = validateToken(
            token,
            audience
        );

        const principal = await resolvePrincipal(claims);

        stage = 'token_assignment';

        cache.set(audience, token);

        request.variables.spaflow_identity_token = token;

        // Diagnostico temporario.
        // Nao registrar o token, cookies ou credenciais.

        request.warn(
            'SpaFlow IAM identity acquired' +
            ' principal=' + principal +
            ' audience=' + audience
        );

    } catch (error) {

        request.error(
            'SpaFlow Cloud Run authentication unavailable' +
            ' stage=' + stage
        );

        request.return(
            503,
            'Service temporarily unavailable\n'
        );

    }
}

export default {
    authorize
};
