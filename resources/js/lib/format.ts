import type { TransactionItemOption } from '@/types';

export function formatQty(value: string | number | null | undefined): string {
    const numeric = Number(value ?? 0);

    if (Number.isNaN(numeric)) {
        return '0';
    }

    return new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 3,
    }).format(numeric);
}

export function formatCurrency(
    value: string | number | null | undefined,
): string {
    const numeric = Number(value ?? 0);

    if (Number.isNaN(numeric)) {
        return 'Rp 0';
    }

    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(numeric);
}

/**
 * Format a normalized numeric string (e.g. "425000.5") into Indonesian display
 * format with dot thousand separators and comma decimal (e.g. "425.000,5").
 */
export function formatRupiahInput(
    value: string | number | null | undefined,
): string {
    if (value === null || value === undefined) {
        return '';
    }

    const raw = String(value).trim();
    if (raw === '') {
        return '';
    }

    const [integerRaw = '', decimalRaw] = raw.split('.');
    const cleanInt = integerRaw.replace(/\D/g, '');
    if (cleanInt === '' && decimalRaw === undefined) {
        return '';
    }

    const normalizedInt =
        cleanInt === '' ? '0' : cleanInt.replace(/^0+(?=\d)/, '');
    const groupedInt = normalizedInt.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

    if (decimalRaw !== undefined) {
        const cleanDec = decimalRaw.replace(/\D/g, '').slice(0, 2);

        return `${groupedInt},${cleanDec}`;
    }

    return groupedInt;
}

/**
 * Parse user-typed Indonesian Rupiah string (e.g. "Rp 425.000,50") into a clean
 * numeric string suitable for backend validation (e.g. "425000.50").
 */
export function parseRupiahInput(input: string): string {
    const stripped = input.replace(/[^\d,]/g, '');
    if (stripped === '') {
        return '';
    }

    const commaIndex = stripped.indexOf(',');
    if (commaIndex === -1) {
        return stripped.replace(/^0+(?=\d)/, '');
    }

    const intPart = stripped
        .slice(0, commaIndex)
        .replace(/\D/g, '')
        .replace(/^0+(?=\d)/, '');
    const decPart = stripped
        .slice(commaIndex + 1)
        .replace(/\D/g, '')
        .slice(0, 2);

    return `${intPart === '' ? '0' : intPart}.${decPart}`;
}

export function formatDate(dateString: string | null | undefined): string {
    if (!dateString) {
        return '—';
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    }).format(new Date(dateString));
}

export function formatDateTime(dateString: string | null | undefined): string {
    if (!dateString) {
        return '—';
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(dateString));
}

export function getTodayIsoDate(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

export type ItemUnitChoice = {
    unit_id: number;
    code: string;
    name: string;
    factor: number;
    isBase: boolean;
};

export function getItemUnitChoices(
    item: TransactionItemOption | undefined,
): ItemUnitChoice[] {
    if (!item || !item.unit) {
        return [];
    }

    const choices: ItemUnitChoice[] = [
        {
            unit_id: item.unit.id,
            code: item.unit.code,
            name: item.unit.name,
            factor: 1,
            isBase: true,
        },
    ];

    for (const conversion of item.conversions ?? []) {
        if (!conversion.unit) {
            continue;
        }

        choices.push({
            unit_id: conversion.unit.id,
            code: conversion.unit.code,
            name: conversion.unit.name,
            factor: Number(conversion.factor) || 1,
            isBase: false,
        });
    }

    return choices;
}
