import {
    HttpContext,
    HttpContextToken
} from '@angular/common/http';

import {
    AuthenticationContext
} from '../models/auth';

export const AUTHENTICATION_CONTEXT =
    new HttpContextToken<AuthenticationContext | null>(
        () => null
    );

export function withAuthenticationContext(
    context: AuthenticationContext
): HttpContext {

    return new HttpContext().set(
        AUTHENTICATION_CONTEXT,
        context
    );
}
