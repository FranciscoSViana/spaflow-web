const LOCAL_TIME_PATTERN: RegExp =
    /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d{1,9}))?)?$/;

const LOCAL_DATE_PATTERN: RegExp =
    /^(\d{4})-(\d{2})-(\d{2})$/;

const OFFSET_DATE_TIME_PATTERN: RegExp =
    /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/;

const LOCAL_DATE_TIME_PATTERN: RegExp =
    /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2}))?$/;

export function isAvailabilityLocalTime(
    value: unknown
): value is string {

    return typeof value === 'string'
        && LOCAL_TIME_PATTERN.test(value);
}

export function isAvailabilityLocalDate(
    value: unknown
): value is string {

    if (typeof value !== 'string') {
        return false;
    }

    const match: RegExpExecArray | null =
        LOCAL_DATE_PATTERN.exec(value);

    if (match === null) {
        return false;
    }

    const year: number = Number(match[1]);
    const month: number = Number(match[2]);
    const day: number = Number(match[3]);

    if (year < 1) {
        return false;
    }

    const date: Date = new Date(0);

    date.setUTCFullYear(
        year,
        month - 1,
        day
    );

    date.setUTCHours(0, 0, 0, 0);

    return date.getUTCFullYear() === year
        && date.getUTCMonth() === month - 1
        && date.getUTCDate() === day;
}

export function isAvailabilityOffsetDateTime(
    value: unknown
): value is string {

    if (typeof value !== 'string') {
        return false;
    }

    const match: RegExpExecArray | null =
        OFFSET_DATE_TIME_PATTERN.exec(value);

    if (match === null) {
        return false;
    }

    if (
        !isAvailabilityLocalDate(match[1])
        || !isAvailabilityLocalTime(match[2])
    ) {
        return false;
    }

    const offset: string = match[3];

    if (offset !== 'Z') {

        const hours: number =
            Number(offset.substring(1, 3));

        const minutes: number =
            Number(offset.substring(4, 6));

        if (
            hours > 18
            || minutes > 59
            || (hours === 18 && minutes !== 0)
        ) {
            return false;
        }
    }

    return Number.isFinite(Date.parse(value));
}

export function isAvailabilityInstant(
    value: unknown
): value is string {

    return isAvailabilityOffsetDateTime(value)
        && value.endsWith('Z');
}

export function normalizeAvailabilityLocalTime(
    value: string
): string {

    if (!isAvailabilityLocalTime(value)) {
        throw new Error('Horário local inválido.');
    }

    return value.length === 5
        ? `${value}:00`
        : value;
}

export function compareAvailabilityLocalTimes(
    first: string,
    second: string
): number {

    const normalize = (value: string): string => {

        const normalized: string =
            normalizeAvailabilityLocalTime(value);

        const parts: string[] = normalized.split('.');

        return `${parts[0]}.${(parts[1] ?? '').padEnd(9, '0')}`;
    };

    const left: string = normalize(first);
    const right: string = normalize(second);

    if (left === right) {
        return 0;
    }

    return left < right ? -1 : 1;
}

export function isValidAvailabilityTimeZone(
    value: unknown
): value is string {

    if (
        typeof value !== 'string'
        || value.trim().length === 0
    ) {
        return false;
    }

    try {

        new Intl.DateTimeFormat(
            'en-GB',
            { timeZone: value }
        );

        return true;

    } catch {

        return false;
    }
}

function createTimeZoneFormatter(
    timeZone: string
): Intl.DateTimeFormat {

    if (!isValidAvailabilityTimeZone(timeZone)) {
        throw new Error('Fuso horário inválido.');
    }

    return new Intl.DateTimeFormat(
        'en-GB',
        {
            timeZone,
            calendar: 'gregory',
            numberingSystem: 'latn',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hourCycle: 'h23'
        }
    );
}

function formatLocalDateTime(
    timestamp: number,
    formatter: Intl.DateTimeFormat
): string {

    const parts: Intl.DateTimeFormatPart[] =
        formatter.formatToParts(new Date(timestamp));

    const part = (
        type: Intl.DateTimeFormatPartTypes
    ): string => {

        const result: Intl.DateTimeFormatPart | undefined =
            parts.find(
                (item: Intl.DateTimeFormatPart): boolean =>
                    item.type === type
            );

        if (result === undefined) {
            throw new Error('Componente temporal não encontrado.');
        }

        return result.value;
    };

    return `${part('year').padStart(4, '0')}`
        + `-${part('month')}`
        + `-${part('day')}`
        + `T${part('hour')}`
        + `:${part('minute')}`
        + `:${part('second')}`;
}

export function instantToAvailabilityLocalDateTime(
    instant: string,
    timeZone: string
): string {

    if (!isAvailabilityOffsetDateTime(instant)) {
        throw new Error('Instante inválido.');
    }

    const formatter: Intl.DateTimeFormat =
        createTimeZoneFormatter(timeZone);

    return formatLocalDateTime(
        Date.parse(instant),
        formatter
    );
}

export function availabilityLocalDateTimeToInstant(
    localDateTime: string,
    timeZone: string
): string {

    const match: RegExpExecArray | null =
        LOCAL_DATE_TIME_PATTERN.exec(localDateTime);

    if (
        match === null
        || !isAvailabilityLocalDate(match[1])
        || !isAvailabilityLocalTime(
            `${match[2]}:${match[3] ?? '00'}`
        )
    ) {
        throw new Error('Data e horário local inválidos.');
    }

    const normalized: string =
        `${match[1]}T${match[2]}:${match[3] ?? '00'}`;

    const formatter: Intl.DateTimeFormat =
        createTimeZoneFormatter(timeZone);

    const nominalTimestamp: number =
        Date.parse(`${normalized}Z`);

    const offsets: Set<number> = new Set<number>();

    const hourMilliseconds: number = 3_600_000;

    // Identifica os offsets próximos à data solicitada,
    // inclusive em períodos de transição de horário de verão.
    for (
        let hour: number = -48;
        hour <= 48;
        hour += 6
    ) {

        const sample: number =
            nominalTimestamp + hour * hourMilliseconds;

        const formatted: string =
            formatLocalDateTime(sample, formatter);

        const offset: number =
            Date.parse(`${formatted}Z`) - sample;

        if (Number.isFinite(offset)) {
            offsets.add(offset);
        }
    }

    const candidates: Set<number> = new Set<number>();

    for (const offset of offsets) {

        const candidate: number =
            nominalTimestamp - offset;

        if (
            formatLocalDateTime(
                candidate,
                formatter
            ) === normalized
        ) {
            candidates.add(candidate);
        }
    }

    if (candidates.size === 0) {
        throw new Error(
            'O horário informado não existe no fuso horário selecionado.'
        );
    }

    if (candidates.size > 1) {
        throw new Error(
            'O horário informado é ambíguo devido à mudança de fuso horário.'
        );
    }

    const candidate: number =
        Array.from(candidates)[0];

    return new Date(candidate).toISOString();
}

export function formatAvailabilityInstant(
    value: string,
    timeZone: string
): string {

    if (!isAvailabilityOffsetDateTime(value)) {
        throw new Error('Instante inválido.');
    }

    if (!isValidAvailabilityTimeZone(timeZone)) {
        throw new Error('Fuso horário inválido.');
    }

    return new Intl.DateTimeFormat(
        'pt-BR',
        {
            timeZone,
            dateStyle: 'short',
            timeStyle: 'short'
        }
    ).format(new Date(value));
}

export function currentAvailabilityLocalDate(
    timeZone: string,
    reference: number = Date.now()
): string {

    if (!Number.isFinite(reference)) {
        throw new Error('Data de referência inválida.');
    }

    return formatLocalDateTime(
        reference,
        createTimeZoneFormatter(timeZone)
    ).substring(0, 10);
}
