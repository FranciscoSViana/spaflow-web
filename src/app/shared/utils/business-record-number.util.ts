/** PostgreSQL BIGINT represented as decimal text; never coerce to Number. */
export function isBusinessRecordNumber(value: unknown): value is string {
    return typeof value === 'string' && /^[1-9]\d{0,18}$/.test(value)
        && (value.length < 19 || value <= '9223372036854775807');
}

export function normalizeBusinessRecordFilter(value: unknown): string {
    if (typeof value !== 'string' || !/^\d{1,19}$/.test(value.trim())) {
        throw new Error('Informe um número de registro válido.');
    }
    const number = value.trim().replace(/^0+/, '');
    if (!isBusinessRecordNumber(number)) {
        throw new Error('Informe um número de registro válido.');
    }
    return number;
}

export function formatBusinessRecordNumber(value: unknown): string {
    return isBusinessRecordNumber(value) ? value.padStart(6, '0') : 'Registro indisponível';
}

export function businessRecordLabel(value: unknown, name: string): string {
    return isBusinessRecordNumber(value)
        ? formatBusinessRecordNumber(value) + ' — ' + name
        : name;
}
