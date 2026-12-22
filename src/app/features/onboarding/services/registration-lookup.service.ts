import {
    Injectable,
    inject
} from '@angular/core';

import {
    HttpClient
} from '@angular/common/http';

import {
    Observable
} from 'rxjs';

import {
    environment
} from '../../../../environments/environment';

import {
    RegistrationAddress,
    RegistrationCompany
} from '../models/registration-lookup.model';

@Injectable({
    providedIn: 'root'
})
export class RegistrationLookupService {

    private readonly http = inject(HttpClient);

    private readonly baseUrl =
        `${environment.apiUrl}/onboarding/lookups`;

    findAddress(
        cep: string
    ): Observable<RegistrationAddress> {

        const normalizedCep = cep
            .trim()
            .replace(/-/g, '');

        return this.http.get<RegistrationAddress>(
            `${this.baseUrl}/cep/${encodeURIComponent(normalizedCep)}`
        );
    }

    findCompany(
        cnpj: string
    ): Observable<RegistrationCompany> {

        const normalizedCnpj = cnpj
            .trim()
            .replace(/[.\/-]/g, '')
            .toUpperCase();

        return this.http.get<RegistrationCompany>(
            `${this.baseUrl}/cnpj/${encodeURIComponent(normalizedCnpj)}`
        );
    }
}
