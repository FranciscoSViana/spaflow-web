import {
    describe,
    expect,
    it
} from 'vitest';

import {
    WebsiteContent
} from '../models/website.model';

import {
    isSafeWebsiteUrl,
    validateWebsiteContent
} from './website-content.validator';

function websiteContent(): WebsiteContent {

    return {

        name: 'Spa de teste',

        tagline: null,

        description: null,

        logoUrl: null,

        theme: {

            primaryColor: '#65734B',

            secondaryColor: '#A38C57',

            backgroundColor: '#F5F0E6',

            surfaceColor: '#FFFFFF',

            textColor: '#263D31',

            headingFont: 'SERIF',

            bodyFont: 'SANS',

            borderRadius: 12
        },

        hero: {

            title: 'Seu momento de cuidado',

            subtitle: null,

            imageUrl: null,

            buttonLabel: 'Agendar',

            action: 'BOOK'
        },

        contact: {

            email: null,

            whatsappPhone: null
        },

        city: 'São Paulo',

        state: 'SP',

        segment: 'SPA',

        listed: true,

        sections: [

            {
                type: 'ABOUT',
                heading: 'Sobre nós',
                body: null,
                enabled: true,
                cards: []
            }
        ]
    };
}

describe('WebsiteContentValidator', () => {

    it('should accept valid tenant content', () => {

        expect(
            validateWebsiteContent(
                websiteContent(),
                false
            )
        ).toEqual([]);
    });

    it('should reject an empty website name', () => {

        const content = websiteContent();

        content.name = ' ';

        expect(
            validateWebsiteContent(content, false)
        ).not.toEqual([]);
    });

    it('should reject invalid CSS colors', () => {

        const content = websiteContent();

        content.theme.primaryColor =
            'url(https://example.com/image)';

        expect(
            validateWebsiteContent(content, false)
        ).not.toEqual([]);
    });

    it('should reject invalid border radius', () => {

        const content = websiteContent();

        content.theme.borderRadius = 33;

        expect(
            validateWebsiteContent(content, false)
        ).not.toEqual([]);
    });

    it('should reject directory listing without city', () => {

        const content = websiteContent();

        content.city = null;

        expect(
            validateWebsiteContent(content, false)
        ).not.toEqual([]);
    });

    it('should accept an unlisted establishment without city', () => {

        const content = websiteContent();

        content.listed = false;

        content.city = null;

        expect(
            validateWebsiteContent(content, false)
        ).toEqual([]);
    });

    it('should reject booking action for platform website', () => {

        const content = websiteContent();

        content.listed = false;

        content.segment = null;

        expect(
            validateWebsiteContent(content, true)
        ).not.toEqual([]);
    });

    it('should accept platform directory action', () => {

        const content = websiteContent();

        content.listed = false;

        content.segment = null;

        content.hero.action = 'DIRECTORY';

        expect(
            validateWebsiteContent(content, true)
        ).toEqual([]);
    });

    it('should reject platform section on tenant website', () => {

        const content = websiteContent();

        content.sections.push({

            type: 'ESTABLISHMENTS',

            heading: 'Estabelecimentos',

            body: null,

            enabled: true,

            cards: []
        });

        expect(
            validateWebsiteContent(content, false)
        ).not.toEqual([]);
    });

    it('should reject duplicate sections', () => {

        const content = websiteContent();

        content.sections.push(
            structuredClone(content.sections[0])
        );

        expect(
            validateWebsiteContent(content, false)
        ).not.toEqual([]);
    });

    it('should reject contact action without contact data', () => {

        const content = websiteContent();

        content.hero.action = 'CONTACT';

        expect(
            validateWebsiteContent(content, false)
        ).not.toEqual([]);
    });

    it('should accept a valid contact action', () => {

        const content = websiteContent();

        content.hero.action = 'CONTACT';

        content.contact.email = 'contato@example.com';

        expect(
            validateWebsiteContent(content, false)
        ).toEqual([]);
    });

    it('should reject a card without title', () => {

        const content = websiteContent();

        content.sections[0].cards.push({

            title: '',

            body: null,

            imageUrl: null
        });

        expect(
            validateWebsiteContent(content, false)
        ).not.toEqual([]);
    });

    it('should accept HTTPS image URLs', () => {

        expect(
            isSafeWebsiteUrl(
                'https://example.com/images/spa.jpg'
            )
        ).toBe(true);
    });

    it('should reject HTTP image URLs', () => {

        expect(
            isSafeWebsiteUrl(
                'http://example.com/images/spa.jpg'
            )
        ).toBe(false);
    });

    it('should reject javascript URLs', () => {

        expect(
            isSafeWebsiteUrl('javascript:alert(1)')
        ).toBe(false);
    });

    it('should reject URLs with embedded credentials', () => {

        expect(
            isSafeWebsiteUrl(
                'https://user:password@example.com/image.jpg'
            )
        ).toBe(false);
    });

    it('should reject URLs containing fragments', () => {

        expect(
            isSafeWebsiteUrl(
                'https://example.com/image.jpg#fragment'
            )
        ).toBe(false);
    });
});
