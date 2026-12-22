import {
    Component,
    Input
} from '@angular/core';

import {
    PublicWebsite,
    WebsiteFontFamily,
    WebsiteSection,
    WebsiteTheme
} from '../../models/website.model';

@Component({
    selector: 'app-website-renderer',
    standalone: false,
    templateUrl: './website-renderer.component.html',
    styleUrl: './website-renderer.component.scss'
})
export class WebsiteRendererComponent {

    @Input({ required: true })
    website!: PublicWebsite;

    @Input()
    platform = false;

    @Input()
    preview = false;

    get themeStyles(): Record<string, string> {

        const theme: WebsiteTheme =
            this.website.content.theme;

        return {
            '--website-primary': theme.primaryColor,
            '--website-secondary': theme.secondaryColor,
            '--website-background': theme.backgroundColor,
            '--website-surface': theme.surfaceColor,
            '--website-text': theme.textColor,
            '--website-heading-font': this.font(theme.headingFont),
            '--website-body-font': this.font(theme.bodyFont),
            '--website-radius': `${theme.borderRadius}px`
        };
    }

    get sections(): WebsiteSection[] {

        return this.website.content.sections.filter(
            section => section.enabled
        );
    }

    get contactUrl(): string | null {

        const contact = this.website.content.contact;

        const phone = contact.whatsappPhone
            ?.replace(/[\s()+-]/g, '');

        if (phone && /^\d{10,15}$/.test(phone)) {
            return `https://wa.me/${phone}`;
        }

        const email = contact.email;

        if (
            email
            && /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
                .test(email)
        ) {
            return `mailto:${email}`;
        }

        return null;
    }

    get actionRoute(): string[] | null {

        switch (this.website.content.hero.action) {

            case 'REGISTER':
                return this.platform
                    ? ['/cadastro']
                    : null;

            case 'DIRECTORY':
                return this.platform
                    ? ['/estabelecimentos']
                    : null;

            case 'BOOK':
                return !this.platform
                    && this.website.bookingEnabled
                    && this.website.slug
                    ? ['/spa', this.website.slug]
                    : null;

            default:
                return null;
        }
    }

    imageUrl(value: string | null): string | null {

        if (!value) {
            return null;
        }

        try {

            const url = new URL(value);

            if (
                url.protocol !== 'https:'
                || url.username
                || url.password
                || url.hash
            ) {
                return null;
            }

            return url.href;

        } catch {
            return null;
        }
    }

    private font(value: WebsiteFontFamily): string {

        switch (value) {

            case 'SERIF':
                return 'Georgia, Times New Roman, serif';

            case 'MONOSPACE':
                return 'Consolas, monospace';

            default:
                return 'Arial, Helvetica, sans-serif';
        }
    }
}
