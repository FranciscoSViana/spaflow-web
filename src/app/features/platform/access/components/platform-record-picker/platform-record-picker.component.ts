import { Component, DestroyRef, Injector, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormControl } from '@angular/forms';
import { Observable, Subscription, map, take, throwIfEmpty } from 'rxjs';
import { AccessQueryService } from '../../../../access/services/access-query.service';
import { isAccessUuid } from '../../../../access/validators/access-request.validator';
import { PlatformTenantService } from '../../../services/platform-tenant';
import { PlatformAccessSessionService, PlatformAccessSessionSnapshot } from '../../platform-access-session.service';
import { businessRecordLabel } from '../../../../../shared/utils/business-record-number.util';
import { isOptionalRecordNumber } from '../../../../../shared/utils/record-identity.util';

export type PlatformRecordPickerKind = 'user' | 'tenant';
export interface PlatformRecordChoice {
    readonly id: string;
    readonly label: string;
}
interface ChoicePage {
    readonly choices: readonly PlatformRecordChoice[];
    readonly totalPages: number;
}
const PAGE_SIZE = 20;

function validateChoice(id: unknown, name: unknown, number: unknown): PlatformRecordChoice {
    if (!isAccessUuid(id) || typeof name !== 'string' || !name.trim()
        || !isOptionalRecordNumber(number)) {
        throw new Error('Registro inválido na consulta.');
    }
    return Object.freeze({ id, label: businessRecordLabel(number, name) });
}

@Component({
    selector: 'app-platform-record-picker',
    standalone: false,
    templateUrl: './platform-record-picker.component.html'
})
export class PlatformRecordPickerComponent {
    readonly kind = input.required<PlatformRecordPickerKind>();
    readonly control = input.required<FormControl<string>>();
    readonly inputId = input.required<string>();
    readonly emptyLabel = input('Todos');
    readonly selectionChange = output<PlatformRecordChoice | null>();

    private readonly injector = inject(Injector);
    private readonly sessions = inject(PlatformAccessSessionService);
    private readonly destroy = inject(DestroyRef);
    private request?: Subscription;
    private generation = 0;
    private snapshot: PlatformAccessSessionSnapshot | null = null;

    readonly choices = signal<readonly PlatformRecordChoice[]>([]);
    readonly selected = signal<PlatformRecordChoice | null>(null);
    readonly page = signal(0);
    readonly totalPages = signal(0);
    readonly loaded = signal(false);
    readonly loading = signal(false);
    readonly error = signal<string | null>(null);
    readonly visibleChoices = computed(() => {
        const selected = this.selected();
        const choices = this.choices();
        return selected && !choices.some(choice => choice.id === selected.id)
            ? [selected, ...choices] : choices;
    });

    constructor() {
        effect(() => {
            const session = this.sessions.capture();
            untracked(() => {
                if (this.snapshot?.userId === session?.userId
                    && this.snapshot?.generation === session?.generation) { return; }
                const hadSession = this.snapshot !== null;
                this.resetDirectory();
                this.snapshot = session;
                if (hadSession) { this.control().setValue(''); }
            });
        });
        this.destroy.onDestroy(() => {
            ++this.generation;
            this.request?.unsubscribe();
        });
    }

    load(page = 0): void {
        if (this.control().disabled || this.loading() || !Number.isSafeInteger(page) || page < 0) { return; }
        const session = this.sessions.capture();
        if (!session || !this.sessions.isCurrent(session)) { return; }
        if (this.snapshot?.userId !== session.userId || this.snapshot?.generation !== session.generation) {
            this.resetDirectory();
            this.snapshot = session;
        }
        const revision = ++this.generation;
        this.request?.unsubscribe();
        this.error.set(null);
        this.loading.set(true);
        const kind = this.kind();
        const current = () => revision === this.generation && this.sessions.isCurrent(session);
        const failure = () => {
            if (!current()) { return; }
            this.loading.set(false);
            this.error.set('Não foi possível consultar os registros. Verifique as permissões e tente novamente.');
        };
        try {
            this.request = this.fetch(kind, page).pipe(
                take(1), throwIfEmpty(() => new Error('Resposta ausente.'))
            ).subscribe({
                next: result => {
                    if (!current()) { return; }
                    this.choices.set(result.choices);
                    this.page.set(page);
                    this.totalPages.set(result.totalPages);
                    this.loaded.set(true);
                    this.loading.set(false);
                },
                error: failure
            });
        } catch { failure(); }
    }

    select(id: string): void {
        if (this.control().disabled || !this.sessions.isCurrent(this.snapshot)) { return; }
        const choice = this.visibleChoices().find(item => item.id === id) ?? null;
        this.selected.set(choice);
        const selectedId = choice?.id ?? '';
        if (this.control().value !== selectedId) { this.control().setValue(selectedId); }
        this.control().markAsTouched();
        this.selectionChange.emit(choice);
    }

    private resetDirectory(): void {
        ++this.generation;
        this.request?.unsubscribe();
        this.choices.set([]);
        this.selected.set(null);
        this.page.set(0);
        this.totalPages.set(0);
        this.loaded.set(false);
        this.loading.set(false);
        this.error.set(null);
    }

    private fetch(kind: PlatformRecordPickerKind, page: number): Observable<ChoicePage> {
        const query = { page, size: PAGE_SIZE };
        if (kind === 'user') {
            return this.injector.get(AccessQueryService).findPlatformUsers(
                { authenticationContext: 'PLATFORM' }, query
            ).pipe(map(result => ({
                totalPages: result.totalPages,
                choices: result.content.map(user => validateChoice(user.id, user.fullName, user.recordNumber))
            })));
        }
        return this.injector.get(PlatformTenantService).list(query).pipe(map(result => {
            if (!result || !Array.isArray(result.content) || result.page !== page
                || result.size !== PAGE_SIZE || !Number.isSafeInteger(result.totalElements)
                || result.totalElements < 0 || result.totalPages !== Math.ceil(result.totalElements / PAGE_SIZE)
                || result.content.length !== Math.max(0, Math.min(PAGE_SIZE, result.totalElements - page * PAGE_SIZE))) {
                throw new Error('Página de estabelecimentos inválida.');
            }
            const choices = result.content.map(tenant => validateChoice(tenant.id, tenant.name, tenant.recordNumber));
            if (new Set(choices.map(choice => choice.id.toLowerCase())).size !== choices.length) {
                throw new Error('Página de estabelecimentos duplicada.');
            }
            return { choices, totalPages: result.totalPages };
        }));
    }
}
