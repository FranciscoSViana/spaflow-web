import {
    beforeEach,
    describe,
    expect,
    it
} from 'vitest';

import {
    WebsiteRendererComponent
} from './website-renderer.component';

import {
    createPublicWebsite
} from '../../tests/website-testing.fixture';

describe('WebsiteRendererComponent', () => {

    let component: WebsiteRendererComponent;

    beforeEach(() => {
        component = new WebsiteRendererComponent();
        component.website = createPublicWebsite();
    });

    it('should generate theme styles', () => {

        expect(component.themeStyles).toEqual({
            '--website-primary': '#65734B',
            '--website-secondary': '#A38C57',
            '--website-background': '#F5F0E6',
            '--website-surface': '#FFFFFF',
            '--website-text': '#263D31',
            '--website-heading-font': 'Georgia, Times New Roman, serif',
            '--website-body-font': 'Arial, Helvetica, sans-serif',
            '--website-radius': '12px'
        });
    });

    it('should support monospace fonts', () => {

        component.website.content.theme.headingFont = 'MONOSPACE';

        expect(
            component.themeStyles['--website-heading-font']
        ).toBe('Consolas, monospace');
    });

    it('should render only enabled sections', () => {

        component.website.content.sections = [
            {
                type: 'ABOUT',
                heading: 'About',
                body: null,
                enabled: true,
                cards: []
            },
            {
                type: 'CONTACT',
                heading: 'Contact',
                body: null,
                enabled: false,
                cards: []
            }
        ];

        expect(component.sections.map(section => section.type))
            .toEqual(['ABOUT']);
    });

    it('should prioritize a valid WhatsApp contact', () => {

        component.website.content.contact = {
            whatsappPhone: '+55 (11) 99999-9999',
            email: 'test@example.com'
        };

        expect(component.contactUrl)
            .toBe('https://wa.me/5511999999999');
    });

    it('should use email when WhatsApp is invalid', () => {

        component.website.content.contact = {
            whatsappPhone: '123',
            email: 'test@example.com'
        };

        expect(component.contactUrl)
            .toBe('mailto:test@example.com');
    });

    it('should reject invalid contact information', () => {

        component.website.content.contact = {
            whatsappPhone: 'invalid',
            email: 'invalid'
        };

        expect(component.contactUrl).toBeNull();
    });

    it('should return null when contacts are absent', () => {
        expect(component.contactUrl).toBeNull();
    });

    it('should expose registration only on the platform', () => {

        component.website.content.hero.action = 'REGISTER';

        expect(component.actionRoute).toBeNull();

        component.platform = true;

        expect(component.actionRoute).toEqual(['/cadastro']);
    });

    it('should expose directory only on the platform', () => {

        component.website.content.hero.action = 'DIRECTORY';

        expect(component.actionRoute).toBeNull();

        component.platform = true;

        expect(component.actionRoute)
            .toEqual(['/estabelecimentos']);
    });

    it('should route to booking when enabled for a tenant', () => {

        component.website.content.hero.action = 'BOOK';

        expect(component.actionRoute)
            .toEqual(['/spa', 'spa-de-teste']);
    });

    it('should reject booking on the platform', () => {

        component.platform = true;
        component.website.content.hero.action = 'BOOK';

        expect(component.actionRoute).toBeNull();
    });

    it('should reject disabled booking', () => {

        component.website.content.hero.action = 'BOOK';
        component.website.bookingEnabled = false;

        expect(component.actionRoute).toBeNull();
    });

    it('should reject booking without slug', () => {

        component.website.content.hero.action = 'BOOK';
        component.website.slug = null;

        expect(component.actionRoute).toBeNull();
    });

    it('should not create a route for contact action', () => {

        component.website.content.hero.action = 'CONTACT';

        expect(component.actionRoute).toBeNull();
    });

    it('should accept a valid HTTPS image', () => {

        expect(
            component.imageUrl('https://example.com/image.png')
        ).toBe('https://example.com/image.png');
    });

    it.each([
        null,
        '',
        'invalid-url',
        'http://example.com/image.png',
        'javascript:alert(1)',
        'https://user@example.com/image.png',
        'https://user:pass@example.com/image.png',
        'https://example.com/image.png#fragment'
    ])('should reject unsafe image URL %s', value => {

        expect(component.imageUrl(value)).toBeNull();
    });
});
