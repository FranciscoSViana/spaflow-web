const METADATA_URL =
    'http://169.254.169.254/computeMetadata/v1/instance/' +
    'service-accounts/default/identity';

const REFRESH_MARGIN_MS = 120000;

function expirationTime(token) {

    const parts = token.split('.');

    if (parts.length !== 3) {
        throw new Error('Invalid identity token');
    }

    const payload = parts[1]
        .replace(/-/g, '+')
        .replace(/_/g, '/');

    const decoded = JSON.parse(
        Buffer.from(payload, 'base64').toString('utf8')
    );

    if (!Number.isFinite(decoded.exp)) {
        throw new Error('Invalid expiration');
    }

    return decoded.exp * 1000;
}

async function authorize(request) {

    try {

        const audience =
            request.variables.spaflow_audience;

        if (
            !audience ||
            !/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)?\.run\.app$/.test(audience)
        ) {
            throw new Error('Invalid upstream');
        }

        const cache = ngx.shared.spaflow_tokens;

        let token = cache.get(audience);

        if (
            token &&
            expirationTime(token) >
            Date.now() + REFRESH_MARGIN_MS
        ) {

            request.variables.spaflow_identity_token = token;

            return;
        }

        const url =
            METADATA_URL +
            '?audience=' +
            encodeURIComponent(audience) +
            '&format=full';

        const response = await ngx.fetch(url, {
            method: 'GET',
            headers: {
                'Metadata-Flavor': 'Google'
            }
        });

        if (response.status !== 200) {
            throw new Error(
                'Identity service unavailable'
            );
        }

        token = (await response.text()).trim();

        const expiresAt = expirationTime(token);

        if (expiresAt <= Date.now() + REFRESH_MARGIN_MS) {
            throw new Error('Identity token expired');
        }

        cache.set(audience, token);

        request.variables.spaflow_identity_token = token;

    } catch (error) {

        // Nao registrar tokens ou credenciais.
        request.error(
            'SpaFlow Cloud Run authentication unavailable'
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
