import { businessRecordLabel } from '../../../../shared/utils/business-record-number.util';

import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
  Subject,
  catchError,
  map,
  of,
  switchMap
} from 'rxjs';

import {
  PlatformTenantPage,
  PlatformTenantPageQuery
} from '../../models/platform-tenant';

import {
  PlatformTenantService
} from '../../services/platform-tenant';

import {
  PlatformHttpError,
  resolvePlatformHttpError
} from '../../utils/platform-http-error';

@Component({
  selector: 'app-tenant-list',
  standalone: false,
  templateUrl: './tenant-list.html',
  styleUrl: './tenant-list.scss'
})
export class TenantList implements OnInit {
    readonly recordLabel = businessRecordLabel;


  private readonly service =
    inject(PlatformTenantService);

  private readonly destroyRef =
    inject(DestroyRef);

  private readonly requests =
    new Subject<PlatformTenantPageQuery>();

  readonly loading = signal(false);

  readonly error =
    signal<PlatformHttpError | null>(null);

  readonly result =
    signal<PlatformTenantPage | null>(null);

  readonly page = signal(0);

  readonly pageSize = signal(10);

  readonly pageSizes = [10, 20, 50] as const;

  readonly tenants = computed(
    () => this.result()?.content ?? []
  );

  readonly totalElements = computed(
    () => this.result()?.totalElements ?? 0
  );

  readonly totalPages = computed(
    () => this.result()?.totalPages ?? 0
  );

  readonly firstElement = computed(() => {

    if (!this.tenants().length) {
      return 0;
    }

    return this.page() * this.pageSize() + 1;
  });

  readonly lastElement = computed(() => {

    if (!this.tenants().length) {
      return 0;
    }

    return this.firstElement()
      + this.tenants().length
      - 1;
  });

  readonly canGoPrevious = computed(
    () => !this.loading()
      && !this.error()
      && this.page() > 0
  );

  readonly canGoNext = computed(
    () => !this.loading()
      && !this.error()
      && this.page() + 1 < this.totalPages()
  );

  ngOnInit(): void {

    this.requests.pipe(

      switchMap(query => {

        this.loading.set(true);

        this.error.set(null);

        this.result.set(null);

        return this.service.list(query).pipe(

          map(result => ({
            result,
            error: null
          })),

          catchError(error => of({
            result: null,
            error: resolvePlatformHttpError(error)
          }))
        );
      }),

      takeUntilDestroyed(this.destroyRef)

    ).subscribe(response => {

      if (response.error) {

        this.error.set(response.error);

        this.loading.set(false);

        return;
      }

      const result = response.result;

      if (result) {

        if (
          result.totalPages > 0
          && result.page >= result.totalPages
        ) {

          this.loadPage(result.totalPages - 1);

          return;
        }

        this.result.set(result);

        this.page.set(result.page);

        this.pageSize.set(result.size);
      }

      this.loading.set(false);
    });

    this.loadPage(0);
  }

  reload(): void {

    if (this.loading()) {
      return;
    }

    this.loadPage(this.page());
  }

  previousPage(): void {

    if (!this.canGoPrevious()) {
      return;
    }

    this.loadPage(this.page() - 1);
  }

  nextPage(): void {

    if (!this.canGoNext()) {
      return;
    }

    this.loadPage(this.page() + 1);
  }

  changePageSize(event: Event): void {

    if (this.loading()) {
      return;
    }

    const target = event.target;

    if (!(target instanceof HTMLSelectElement)) {
      return;
    }

    const size = Number(target.value);

    if (
      !this.pageSizes.some(
        allowed => allowed === size
      )
      || size === this.pageSize()
    ) {
      return;
    }

    this.pageSize.set(size);

    this.loadPage(0);
  }

  statusLabel(status: string): string {

    return status === 'ACTIVE'
      ? 'Ativo'
      : status || 'Não informado';
  }

  private loadPage(page: number): void {

    this.page.set(page);

    this.requests.next({
      page,
      size: this.pageSize()
    });
  }
}
