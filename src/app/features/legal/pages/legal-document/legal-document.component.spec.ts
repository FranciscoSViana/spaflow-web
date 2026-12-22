import {
    TestBed
} from '@angular/core/testing';

import {
    provideRouter
} from '@angular/router';

import {
    RouterTestingHarness
} from '@angular/router/testing';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it
} from 'vitest';

import {
    LegalDocumentComponent
} from './legal-document.component';

import {
    LEGAL_RELEASE_V2,
    TERMS_DOCUMENT_V2,
    PRIVACY_DOCUMENT_V2
} from '../../config/legal-documents.config';

import {
    WEBSITE_ROUTES
} from '../../../website/website-routing-module';

import {
    REGISTRATION_TERMS
} from '../../../onboarding/config/registration-terms.config';

describe('LegalDocumentComponent', () => {

    beforeEach(() => {

        TestBed.configureTestingModule({

            providers: [
                provideRouter(WEBSITE_ROUTES)
            ]
        });
    });

    afterEach(() => {

        TestBed.resetTestingModule();
    });

    it('should display the terms through the public website routes',
        async () => {

            const harness =
                await RouterTestingHarness.create();

            const component = await harness.navigateByUrl(

                LEGAL_RELEASE_V2.termsUrl,

                LegalDocumentComponent
            );

            expect(component.document?.type)
                .toBe('TERMS');

            expect(component.document?.version)
                .toBe('v2');

            expect(harness.routeNativeElement?.textContent)
                .toContain('Termos de Uso do SpaFlow');

            expect(harness.routeNativeElement?.textContent)
                .toContain('Francisco Santos Viana');
        }
    );

    it('should display the privacy policy without authentication',
        async () => {

            const harness =
                await RouterTestingHarness.create();

            const component = await harness.navigateByUrl(

                LEGAL_RELEASE_V2.privacyUrl,

                LegalDocumentComponent
            );

            expect(component.document?.type)
                .toBe('PRIVACY');

            expect(harness.routeNativeElement?.textContent)
                .toContain('Política de Privacidade do SpaFlow');

            expect(harness.routeNativeElement?.textContent)
                .toContain('Direitos dos titulares');
        }
    );

    it('should disclose the initial free pilot model',
        async () => {

            const harness =
                await RouterTestingHarness.create();

            await harness.navigateByUrl(
                LEGAL_RELEASE_V2.termsUrl
            );

            const text =
                harness.routeNativeElement?.textContent ?? '';

            expect(text).toContain(
                'Programa piloto gratuito'
            );

            expect(text).toContain(
                'Nenhuma assinatura paga será iniciada'
            );
        }
    );

    it('should provide the official privacy and support email',
        async () => {

            const harness =
                await RouterTestingHarness.create();

            const component = await harness.navigateByUrl(

                LEGAL_RELEASE_V2.privacyUrl,

                LegalDocumentComponent
            );

            expect(component.contactHref).toBe(
                'mailto:franciscoviana.corporativo@gmail.com'
            );

            expect(
                harness.routeNativeElement?.querySelector(

                    'a[href="mailto:' +
                    'franciscoviana.corporativo@gmail.com"]'
                )
            ).not.toBeNull();
        }
    );

    it('should disclose the current external providers',
        async () => {

            const harness =
                await RouterTestingHarness.create();

            await harness.navigateByUrl(
                LEGAL_RELEASE_V2.privacyUrl
            );

            const text =
                harness.routeNativeElement?.textContent ?? '';

            for (const provider of [

                'Google Cloud',
                'Neon',
                'Brevo',
                'ViaCEP',
                'BrasilAPI'

            ]) {

                expect(text).toContain(provider);
            }
        }
    );

    it('should navigate between the versioned legal documents',
        async () => {

            const harness =
                await RouterTestingHarness.create();

            const terms = await harness.navigateByUrl(

                LEGAL_RELEASE_V2.termsUrl,

                LegalDocumentComponent
            );

            expect(terms.document?.type).toBe('TERMS');

            const privacy = await harness.navigateByUrl(

                LEGAL_RELEASE_V2.privacyUrl,

                LegalDocumentComponent
            );

            expect(privacy.document?.type).toBe('PRIVACY');
        }
    );

    it('should not silently replace an unknown document version',
        async () => {

            const harness =
                await RouterTestingHarness.create();

            const component = await harness.navigateByUrl(

                '/legal/termos/v999',

                LegalDocumentComponent
            );

            expect(component.document).toBeNull();

            expect(harness.routeNativeElement?.textContent)
                .toContain('Documento não encontrado');
        }
    );

    it('should redirect the legal root to the current terms',
        async () => {

            const harness =
                await RouterTestingHarness.create();

            const component = await harness.navigateByUrl(

                '/legal',

                LegalDocumentComponent
            );

            expect(component.document?.type).toBe('TERMS');

            expect(component.document?.version).toBe('v2');
        }
    );

    it('should share the same version with registration', () => {

        expect(REGISTRATION_TERMS.version)
            .toBe(LEGAL_RELEASE_V2.version);

        expect(TERMS_DOCUMENT_V2.version)
            .toBe(REGISTRATION_TERMS.version);

        expect(PRIVACY_DOCUMENT_V2.version)
            .toBe(REGISTRATION_TERMS.version);

        expect(REGISTRATION_TERMS.termsUrl)
            .toBe(LEGAL_RELEASE_V2.termsUrl);

        expect(REGISTRATION_TERMS.privacyUrl)
            .toBe(LEGAL_RELEASE_V2.privacyUrl);
    });

    it('should have nonempty legal document sections', () => {

        for (const document of [

            TERMS_DOCUMENT_V2,

            PRIVACY_DOCUMENT_V2

        ]) {

            expect(document.sections.length)
                .toBeGreaterThan(0);

            for (const section of document.sections) {

                expect(section.heading.trim())
                    .not.toBe('');

                expect(section.paragraphs.length)
                    .toBeGreaterThan(0);

                for (const paragraph of section.paragraphs) {

                    expect(paragraph.trim())
                        .not.toBe('');
                }
            }
        }
    });
});
