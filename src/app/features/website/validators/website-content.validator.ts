import {
    WebsiteContent,
    WebsiteHeroAction,
    WebsiteSectionType
} from '../models/website.model';

export const WEBSITE_SECTIONS: ReadonlyArray<{
    type: WebsiteSectionType;
    label: string;
}> = [

        { type: 'ABOUT', label: 'Sobre nós' },
        { type: 'FEATURES', label: 'Diferenciais' },
        { type: 'SERVICES', label: 'Serviços' },
        { type: 'PROFESSIONALS', label: 'Profissionais' },
        { type: 'GALLERY', label: 'Galeria' },
        { type: 'FAQ', label: 'Perguntas frequentes' },
        { type: 'CONTACT', label: 'Contato' },
        { type: 'ESTABLISHMENTS', label: 'Estabelecimentos' },
        { type: 'CTA', label: 'Chamada para ação' }
    ];

export const WEBSITE_ACTIONS: ReadonlyArray<{
    value: WebsiteHeroAction;
    label: string;
}> = [

        { value: 'NONE', label: 'Nenhuma' },
        { value: 'REGISTER', label: 'Cadastrar estabelecimento' },
        { value: 'DIRECTORY', label: 'Ver estabelecimentos' },
        { value: 'BOOK', label: 'Agendar atendimento' },
        { value: 'CONTACT', label: 'Entrar em contato' }
    ];

export function isAllowedWebsiteSection(
    type: WebsiteSectionType,
    platform: boolean
): boolean {

    if (!WEBSITE_SECTIONS.some(item => item.type === type)) {
        return false;
    }

    return platform

        ? !['SERVICES', 'PROFESSIONALS'].includes(type)

        : type !== 'ESTABLISHMENTS';
}

export function isAllowedWebsiteAction(
    action: WebsiteHeroAction,
    platform: boolean
): boolean {

    if (!WEBSITE_ACTIONS.some(item => item.value === action)) {
        return false;
    }

    return platform

        ? action !== 'BOOK'

        : !['REGISTER', 'DIRECTORY'].includes(action);
}

export function isSafeWebsiteUrl(
    value: string | null
): boolean {

    if (value === null || !value.trim()) {
        return true;
    }

    try {

        const url = new URL(value);

        return url.protocol === 'https:'
            && !!url.hostname
            && !url.username
            && !url.password
            && !url.hash;

    } catch {

        return false;
    }
}

export function validateWebsiteContent(

    content: WebsiteContent,

    platform: boolean

): string[] {

    const errors: string[] = [];

    if (!content.name.trim()) {
        errors.push('Informe o nome do site.');
    }

    if (!content.hero.title.trim()) {
        errors.push('Informe o título principal.');
    }

    const colors = [

        content.theme.primaryColor,

        content.theme.secondaryColor,

        content.theme.backgroundColor,

        content.theme.surfaceColor,

        content.theme.textColor
    ];

    if (
        colors.some(color =>
            !/^#[0-9a-fA-F]{6}$/.test(color)
        )
    ) {

        errors.push(
            'As cores precisam estar no formato hexadecimal de seis dígitos.'
        );
    }

    if (
        !Number.isInteger(content.theme.borderRadius)
        || content.theme.borderRadius < 0
        || content.theme.borderRadius > 32
    ) {

        errors.push(
            'O arredondamento deve estar entre 0 e 32 pixels.'
        );
    }

    const fonts = ['SANS', 'SERIF', 'MONOSPACE'];

    if (
        !fonts.includes(content.theme.headingFont)
        || !fonts.includes(content.theme.bodyFont)
    ) {

        errors.push('Fonte inválida.');
    }

    if (!isAllowedWebsiteAction(content.hero.action, platform)) {

        errors.push(
            'A ação principal não está disponível neste tipo de site.'
        );
    }

    const email = content.contact.email?.trim();

    const phone = content.contact.whatsappPhone
        ?.replace(/[\s()+-]/g, '');

    if (
        email
        && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
            .test(email)
    ) {

        errors.push('E-mail de contato inválido.');
    }

    if (
        content.contact.whatsappPhone
        && (!phone || !/^\d{10,15}$/.test(phone))
    ) {

        errors.push(
            'Informe um WhatsApp com código do país e DDD.'
        );
    }

    if (
        content.hero.action === 'CONTACT'
        && !email
        && !phone
    ) {

        errors.push(
            'Configure um contato para habilitar a ação de contato.'
        );
    }

    if (platform && (content.listed || content.segment !== null)) {

        errors.push(
            'A plataforma não é um estabelecimento do diretório.'
        );
    }

    if (
        !platform
        && content.listed
        && (
            !content.city?.trim()
            || !content.state?.trim()
            || !content.segment
        )
    ) {

        errors.push(
            'Para aparecer no diretório, informe cidade, UF e segmento.'
        );
    }

    if (
        !isSafeWebsiteUrl(content.logoUrl)
        || !isSafeWebsiteUrl(content.hero.imageUrl)
    ) {

        errors.push(
            'Logotipo e imagem principal devem utilizar URLs HTTPS válidas.'
        );
    }

    if (content.sections.length > 12) {

        errors.push(
            'O site pode possuir até 12 seções.'
        );
    }

    const sectionTypes = new Set<WebsiteSectionType>();

    for (const section of content.sections) {

        if (sectionTypes.has(section.type)) {

            errors.push(
                `A seção ${section.type} está duplicada.`
            );
        }

        sectionTypes.add(section.type);

        if (!isAllowedWebsiteSection(section.type, platform)) {

            errors.push(
                `A seção ${section.type} não está disponível neste site.`
            );
        }

        if (section.enabled && !section.heading.trim()) {

            errors.push(
                `Informe o título da seção ${section.type}.`
            );
        }

        if (section.cards.length > 12) {

            errors.push(
                `A seção ${section.type} possui mais de 12 itens.`
            );
        }

        for (const card of section.cards) {

            if (!card.title.trim()) {

                errors.push(
                    `Existe um item sem título na seção ${section.type}.`
                );
            }

            if (!isSafeWebsiteUrl(card.imageUrl)) {

                errors.push(
                    `Existe uma imagem inválida na seção ${section.type}.`
                );
            }
        }
    }

    return [...new Set(errors)];
}
