import { isBusinessRecordNumber } from '../../../../shared/utils/business-record-number.util';

import {
    Professional
} from '../models/professional.model';

import {
    ProfessionalPage
} from '../models/professional-page.model';

import {
    ProfessionalServiceAssociation
} from '../models/professional-service.model';

import {
    isProfessionalStatus
} from '../models/professional-status.model';

import {
    isCatalogRecord,
    isCatalogUuid,
    isCatalogInteger,
    isCatalogPrice
} from '../../catalog/validators/catalog-response.validator';

function isNullableString(
    value: unknown
): value is string | null {

    return value === null
        || typeof value === 'string';
}

function isTimestamp(
    value: unknown
): value is string {

    return typeof value === 'string'
        && /^\d{4}-\d{2}-\d{2}T/.test(value)
        && Number.isFinite(Date.parse(value));
}

function invalidResponse(): Error {

    return new Error(
        'Resposta inválida do módulo de profissionais.'
    );
}

export function isProfessional(
    value: unknown
): value is Professional {

    if (!isCatalogRecord(value)) {
        return false;
    }

    return isCatalogUuid(value['id'])
        && (value['recordNumber'] === undefined || isBusinessRecordNumber(value['recordNumber']))

        && typeof value['fullName'] === 'string'
        && value['fullName'].trim().length > 0
        && value['fullName'].length <= 150

        && isNullableString(value['email'])
        && (
            value['email'] === null
            || value['email'].length <= 254
        )

        && isNullableString(value['phone'])
        && (
            value['phone'] === null
            || value['phone'].length <= 30
        )

        && isNullableString(value['biography'])

        && isProfessionalStatus(value['status'])

        && typeof value['publicVisible'] === 'boolean'

        && isTimestamp(value['createdAt'])

        && isTimestamp(value['updatedAt']);
}

export function normalizeProfessional(
    value: unknown
): Professional {

    if (!isProfessional(value)) {
        throw invalidResponse();
    }

    return Object.freeze({

        id: value.id,
        ...(value.recordNumber === undefined ? {} : { recordNumber: value.recordNumber }),

        fullName: value.fullName,

        email: value.email,

        phone: value.phone,

        biography: value.biography,

        status: value.status,

        publicVisible: value.publicVisible,

        createdAt: value.createdAt,

        updatedAt: value.updatedAt
    });
}

export function isProfessionalServiceAssociation(
    value: unknown
): value is ProfessionalServiceAssociation {

    if (!isCatalogRecord(value)) {
        return false;
    }

    return isCatalogUuid(value['professionalId'])

        && isCatalogUuid(value['serviceId'])

        && (
            value['customPrice'] === null
            || isCatalogPrice(value['customPrice'])
        )

        && (
            value['customDurationMinutes'] === null
            || isCatalogInteger(
                value['customDurationMinutes'],
                1
            )
        );
}

export function normalizeProfessionalService(
    value: unknown,
    expectedProfessionalId: string,
    expectedServiceId?: string
): ProfessionalServiceAssociation {

    if (!isProfessionalServiceAssociation(value)) {
        throw invalidResponse();
    }

    if (
        value.professionalId.toLowerCase()
        !== expectedProfessionalId.toLowerCase()
    ) {
        throw invalidResponse();
    }

    if (
        expectedServiceId !== undefined
        && value.serviceId.toLowerCase()
        !== expectedServiceId.toLowerCase()
    ) {
        throw invalidResponse();
    }

    return Object.freeze({

        professionalId: value.professionalId,

        serviceId: value.serviceId,

        customPrice: value.customPrice,

        customDurationMinutes:
            value.customDurationMinutes
    });
}

export function normalizeProfessionalServices(
    value: unknown,
    expectedProfessionalId: string
): readonly ProfessionalServiceAssociation[] {

    if (!Array.isArray(value)) {
        throw invalidResponse();
    }

    const associations =
        value.map((item: unknown) =>
            normalizeProfessionalService(
                item,
                expectedProfessionalId
            )
        );

    const ids = new Set<string>();

    for (const association of associations) {

        const id =
            association.serviceId.toLowerCase();

        if (ids.has(id)) {
            throw invalidResponse();
        }

        ids.add(id);
    }

    return Object.freeze(associations);
}

export function normalizeProfessionalPage(
    value: unknown,
    expectedPage: number,
    expectedSize: number
): ProfessionalPage {

    if (
        !isCatalogRecord(value)
        || !Array.isArray(value['content'])
    ) {
        throw invalidResponse();
    }

    const metadata =
        isCatalogRecord(value['page'])
            ? value['page']
            : value;

    const totalElements =
        metadata['totalElements'];

    const totalPages =
        metadata['totalPages'];

    const number =
        metadata['number'];

    const size =
        metadata['size'];

    if (
        !isCatalogInteger(totalElements)

        || !isCatalogInteger(totalPages)

        || !isCatalogInteger(number)

        || !isCatalogInteger(size, 1)

        || size > 100

        || number !== expectedPage

        || size !== expectedSize

        || totalPages !== Math.ceil(
            totalElements / size
        )
    ) {
        throw invalidResponse();
    }

    const content =
        value['content'].map(
            (item: unknown) =>
                normalizeProfessional(item)
        );

    const expectedElements = Math.min(

        size,

        Math.max(
            0,
            totalElements - number * size
        )
    );

    if (content.length !== expectedElements) {
        throw invalidResponse();
    }

    const ids = new Set<string>();

    for (const professional of content) {

        const id =
            professional.id.toLowerCase();

        if (ids.has(id)) {
            throw invalidResponse();
        }

        ids.add(id);
    }

    const first = number === 0;

    const last = number + 1 >= totalPages;

    const empty = content.length === 0;

    const numberOfElements = content.length;

    const expectedMetadata:
        Readonly<Record<string, unknown>> = {

        first,

        last,

        empty,

        numberOfElements
    };

    for (
        const [key, expected]
        of Object.entries(expectedMetadata)
    ) {

        if (
            key in value
            && value[key] !== expected
        ) {
            throw invalidResponse();
        }
    }

    return Object.freeze({

        content: Object.freeze(content),

        totalElements,

        totalPages,

        number,

        size,

        numberOfElements,

        first,

        last,

        empty
    });
}
