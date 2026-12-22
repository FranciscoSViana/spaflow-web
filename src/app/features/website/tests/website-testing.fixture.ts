import {
    PublicWebsite,
    WebsiteContent,
    WebsiteEditorState,
    WebsiteVersionDetail
} from '../models/website.model';

export function createWebsiteContent(): WebsiteContent {

    return {
        name: 'SpaFlow',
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
            title: 'SpaFlow',
            subtitle: null,
            imageUrl: null,
            buttonLabel: null,
            action: 'NONE'
        },

        contact: {
            email: null,
            whatsappPhone: null
        },

        city: null,
        state: null,
        segment: null,
        listed: false,
        sections: []
    };
}

export function createPublicWebsite(): PublicWebsite {

    return {
        slug: 'spa-de-teste',
        version: 1,
        publishedAt: '2026-12-22T12:00:00Z',
        bookingEnabled: true,
        content: createWebsiteContent()
    };
}

export function createWebsiteEditorState(
    siteKey = 'platform'
): WebsiteEditorState {

    return {
        siteKey,
        revision: 2,
        draftVersion: 2,
        publishedVersion: 1,
        publishedAt: '2026-12-22T12:00:00Z',
        content: createWebsiteContent()
    };
}

export function createWebsiteVersion(): WebsiteVersionDetail {

    return {
        version: 1,
        createdByUserId: 'test-user',
        createdAt: '2026-12-22T12:00:00Z',
        content: createWebsiteContent()
    };
}
