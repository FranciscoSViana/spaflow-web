import { isBusinessRecordNumber } from '../../../../shared/utils/business-record-number.util';

import {
    CatalogPage
} from '../models/catalog-page.model';

import {
    ServiceCategory
} from '../models/service-category.model';

import {
    SpaService
} from '../models/spa-service.model';

import {
    isServiceStatus
} from '../models/service-status.model';

export function isCatalogRecord(
    value: unknown
): value is Record<string, unknown> {

    return typeof value === 'object'
        && value !== null
        && !Array.isArray(value);
}

export function isCatalogUuid(
    value: unknown
): value is string {

    return typeof value === 'string'

        && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
            .test(value)

        && value !==
        '00000000-0000-0000-0000-000000000000';
}

export function isCatalogInteger(
    value: unknown,
    minimum = 0
): value is number {

    return typeof value === 'number'

        && Number.isSafeInteger(value)

        && value >= minimum;
}

export function isCatalogPrice(
    value: unknown
): value is number {

    if (
        typeof value !== 'number'
        || !Number.isFinite(value)
        || value < 0
        || value > 9_999_999_999.99
    ) {

        return false;
    }

    return /^\d{1,10}(?:\.\d{1,2})?$/
        .test(String(value));
}

function isCatalogInstant(
    value: unknown
): value is string {

    return typeof value === 'string'

        && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/
            .test(value)

        && Number.isFinite(Date.parse(value));
}

function isNullableString(
    value: unknown
): value is string | null {

    return value === null
        || typeof value === 'string';
}

function isName(
    value: unknown,
    maximumLength: number
): value is string {

    return typeof value === 'string'

        && value.trim().length > 0

        && value.length <= maximumLength;
}

export function isServiceCategory(
    value: unknown
): value is ServiceCategory {

    if (!isCatalogRecord(value)) {

        return false;
    }

    return isCatalogUuid(value['id'])
        && (value['recordNumber'] === undefined || isBusinessRecordNumber(value['recordNumber']))

        && isName(value['name'], 100)

        && isNullableString(value['description'])

        && typeof value['active'] === 'boolean'

        && isCatalogInstant(value['createdAt'])

        && isCatalogInstant(value['updatedAt']);
}

export function isSpaService(
    value: unknown
): value is SpaService {

    if (!isCatalogRecord(value)) {

        return false;
    }

    return isCatalogUuid(value['id'])
        && (value['recordNumber'] === undefined || isBusinessRecordNumber(value['recordNumber']))

        && isCatalogUuid(value['categoryId'])

        && isName(value['name'], 150)

        && isNullableString(value['description'])

        && isCatalogInteger(
            value['durationMinutes'],
            1
        )

        && isCatalogInteger(
            value['bufferBeforeMinutes']
        )

        && isCatalogInteger(
            value['bufferAfterMinutes']
        )

        && isCatalogPrice(value['price'])

        && isServiceStatus(value['status'])

        && typeof value['publicVisible'] === 'boolean'

        && isCatalogInstant(value['createdAt'])

        && isCatalogInstant(value['updatedAt']);
}

export function normalizeServiceCategory(
    value: unknown
): ServiceCategory {

    if (!isServiceCategory(value)) {

        throw new Error(
            'Invalid service category response.'
        );
    }

    return Object.freeze({

        id: value.id,
        ...(value.recordNumber === undefined ? {} : { recordNumber: value.recordNumber }),

        name: value.name,

        description: value.description,

        active: value.active,

        createdAt: value.createdAt,

        updatedAt: value.updatedAt
    });
}

export function normalizeSpaService(
    value: unknown
): SpaService {

    if (!isSpaService(value)) {

        throw new Error(
            'Invalid spa service response.'
        );
    }

    return Object.freeze({

        id: value.id,
        ...(value.recordNumber === undefined ? {} : { recordNumber: value.recordNumber }),

        categoryId: value.categoryId,

        name: value.name,

        description: value.description,

        durationMinutes: value.durationMinutes,

        bufferBeforeMinutes:
            value.bufferBeforeMinutes,

        bufferAfterMinutes:
            value.bufferAfterMinutes,

        price: value.price,

        status: value.status,

        publicVisible: value.publicVisible,

        createdAt: value.createdAt,

        updatedAt: value.updatedAt
    });
}

export function normalizeCategoryList(
    value: unknown
): readonly ServiceCategory[] {

    if (!Array.isArray(value)) {

        throw new Error(
            'Invalid service category list response.'
        );
    }

    const categories = value.map(
        normalizeServiceCategory
    );

    const identifiers = new Set(

        categories.map(category =>
            category.id.toLowerCase()
        )
    );

    if (identifiers.size !== categories.length) {

        throw new Error(
            'Duplicated service category identifiers.'
        );
    }

    return Object.freeze(categories);
}

export function normalizeSpaServicePage(
    value: unknown,
    expectedPage: number,
    expectedSize: number
): CatalogPage<SpaService> {

    if (
        !isCatalogRecord(value)
        || !Array.isArray(value['content'])
    ) {

        throw new Error(
            'Invalid spa service page response.'
        );
    }

    const metadata = isCatalogRecord(value['page'])

        ? value['page']

        : value;

    const number = metadata['number'];

    const size = metadata['size'];

    const totalElements = metadata['totalElements'];

    const totalPages = metadata['totalPages'];

    if (
        !isCatalogInteger(number)
        || !isCatalogInteger(size, 1)
        || !isCatalogInteger(totalElements)
        || !isCatalogInteger(totalPages)
        || number !== expectedPage
        || size !== expectedSize
        || totalPages !== Math.ceil(
            totalElements / size
        )
    ) {

        throw new Error(
            'Invalid spa service page metadata.'
        );
    }

    const content = value['content'].map(
        normalizeSpaService
    );

    const identifiers = new Set(

        content.map(service =>
            service.id.toLowerCase()
        )
    );

    if (
        content.length > size

        || content.length > totalElements

        || identifiers.size !== content.length

        || content.length !== Math.min(
            size,
            Math.max(
                0,
                totalElements - number * size
            )
        )
    ) {

        throw new Error(
            'Invalid spa service page content.'
        );
    }

    return Object.freeze({

        content: Object.freeze(content),

        totalElements,

        totalPages,

        number,

        size,

        numberOfElements: content.length,

        first: number === 0,

        last: number + 1 >= totalPages,

        empty: content.length === 0
    });
}
