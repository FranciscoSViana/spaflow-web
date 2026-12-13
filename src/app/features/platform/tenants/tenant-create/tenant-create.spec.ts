import { CommonModule } from '@angular/common';

import {
  HttpErrorResponse
} from '@angular/common/http';

import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';

import {
  ReactiveFormsModule
} from '@angular/forms';

import {
  Router,
  RouterModule,
  provideRouter
} from '@angular/router';

import {
  Subject,
  of,
  throwError
} from 'rxjs';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import {
  TenantCreate
} from './tenant-create';

import {
  PlatformTenant
} from '../../models/platform-tenant';

import {
  PlatformTenantService
} from '../../services/platform-tenant';

describe('TenantCreate', () => {

  let fixture: ComponentFixture<TenantCreate>;

  let component: TenantCreate;

  let router: Router;

  const createTenant = vi.fn();

  const provisionAccess = vi.fn();

  const tenantId =
    '11111111-1111-4111-8111-111111111111';

  const tenant: PlatformTenant = {

    id: tenantId,

    name: 'Spa da Lu',

    slug: 'spa-da-lu',

    status: 'ACTIVE',

    timezone: 'America/Sao_Paulo',

    createdAt: '2026-12-01T12:00:00Z',

    updatedAt: '2026-12-01T12:00:00Z'
  };

  beforeEach(async () => {

    createTenant.mockReset();

    provisionAccess.mockReset();

    createTenant.mockReturnValue(
      of(tenant)
    );

    provisionAccess.mockReturnValue(
      of(undefined)
    );

    await TestBed.configureTestingModule({

      declarations: [
        TenantCreate
      ],

      imports: [
        CommonModule,
        ReactiveFormsModule,
        RouterModule
      ],

      providers: [

        provideRouter([]),

        {
          provide: PlatformTenantService,

          useValue: {

            create: createTenant,

            provisionAccess
          }
        }
      ],

      errorOnUnknownElements: true,

      errorOnUnknownProperties: true

    }).compileComponents();

    router = TestBed.inject(Router);

    vi.spyOn(
      router,
      'navigate'
    ).mockResolvedValue(true);

    fixture =
      TestBed.createComponent(TenantCreate);

    component =
      fixture.componentInstance;

    fixture.detectChanges();
  });

  function fillValidForm(): void {

    component.form.setValue({

      name: 'Spa da Lu',

      slug: 'spa-da-lu',

      timezone: 'America/Sao_Paulo'
    });
  }

  // 01

  it('should create the component', () => {

    expect(component).toBeTruthy();
  });

  // 02

  it('should initialize with Sao Paulo timezone', () => {

    expect(
      component.form.controls.timezone.value
    ).toBe('America/Sao_Paulo');
  });

  // 03

  it('should initialize with an invalid empty form', () => {

    expect(component.form.invalid).toBe(true);
  });

  // 04

  it('should render the registration fields', () => {

    const element = fixture.nativeElement;

    expect(
      element.querySelector('#tenant-name')
    ).not.toBeNull();

    expect(
      element.querySelector('#tenant-slug')
    ).not.toBeNull();

    expect(
      element.querySelector('#tenant-timezone')
    ).not.toBeNull();
  });

  // 05-09

  it.each([

    ['Spa da Lu', 'spa-da-lu'],

    ['Clínica São Paulo', 'clinica-sao-paulo'],

    ['Espaço & Saúde', 'espaco-saude'],

    ['  SPA Premium 2026  ', 'spa-premium-2026'],

    ['---', '']

  ])(

    'should generate slug from %j',

    (name, expected) => {

      expect(
        component.generateSlug(name)
      ).toBe(expected);
    }
  );

  // 10

  it('should limit generated slugs to 100 characters', () => {

    const slug =
      component.generateSlug('a'.repeat(200));

    expect(slug.length).toBe(100);
  });

  // 11

  it('should remove trailing hyphens after truncation', () => {

    const slug = component.generateSlug(

      'a'.repeat(99) + ' bbbbb'
    );

    expect(slug.length).toBe(99);

    expect(slug.endsWith('-')).toBe(false);
  });

  // 12

  it('should automatically generate slug when name changes', () => {

    component.form.controls.name.setValue(
      'Spa da Lu'
    );

    expect(
      component.form.controls.slug.value
    ).toBe('spa-da-lu');
  });

  // 13

  it('should preserve manually edited slug', () => {

    component.form.controls.name.setValue(
      'Spa da Lu'
    );

    component.markSlugEdited();

    component.form.controls.slug.setValue(
      'custom-spa'
    );

    component.form.controls.name.setValue(
      'Outro Spa'
    );

    expect(
      component.form.controls.slug.value
    ).toBe('custom-spa');
  });

  // 14

  it('should regenerate slug explicitly', () => {

    component.form.controls.name.setValue(
      'Spa da Lu'
    );

    component.markSlugEdited();

    component.form.controls.slug.setValue(
      'custom-spa'
    );

    component.regenerateSlug();

    expect(
      component.form.controls.slug.value
    ).toBe('spa-da-lu');
  });

  // 15

  it('should resume automatic generation after regeneration', () => {

    component.markSlugEdited();

    component.regenerateSlug();

    component.form.controls.name.setValue(
      'Novo Spa'
    );

    expect(
      component.form.controls.slug.value
    ).toBe('novo-spa');
  });

  // 16-18

  it.each([

    '',

    '   ',

    'a'.repeat(151)

  ])(

    'should reject invalid tenant name %j',

    name => {

      fillValidForm();

      component.form.controls.name.setValue(name);

      component.submit();

      expect(
        component.form.controls.name.invalid
      ).toBe(true);

      expect(
        createTenant
      ).not.toHaveBeenCalled();
    }
  );

  // 19-24

  it.each([

    '',

    'Spa Da Lu',

    'spa_da_lu',

    '-spa',

    'spa--da-lu',

    'a'.repeat(101)

  ])(

    'should reject invalid slug %j',

    slug => {

      fillValidForm();

      component.form.controls.slug.setValue(slug);

      component.submit();

      expect(
        component.form.controls.slug.invalid
      ).toBe(true);

      expect(
        createTenant
      ).not.toHaveBeenCalled();
    }
  );

  // 25-27

  it.each([

    '',

    'Invalid/Timezone',

    'a'.repeat(61)

  ])(

    'should reject invalid timezone %j',

    timezone => {

      fillValidForm();

      component.form.controls.timezone.setValue(
        timezone
      );

      component.submit();

      expect(
        component.form.controls.timezone.invalid
      ).toBe(true);

      expect(
        createTenant
      ).not.toHaveBeenCalled();
    }
  );

  // 28

  it('should mark invalid fields as touched', () => {

    component.submit();

    expect(
      component.form.controls.name.touched
    ).toBe(true);

    expect(
      component.form.controls.slug.touched
    ).toBe(true);

    expect(
      createTenant
    ).not.toHaveBeenCalled();
  });

  // 29

  it('should submit a valid registration request', () => {

    fillValidForm();

    component.submit();

    expect(
      createTenant
    ).toHaveBeenCalledExactlyOnceWith({

      name: 'Spa da Lu',

      slug: 'spa-da-lu',

      timezone: 'America/Sao_Paulo'
    });
  });

  // 30

  it('should trim tenant name before submission', () => {

    fillValidForm();

    component.form.controls.name.setValue(
      '  Spa da Lu  '
    );

    component.submit();

    expect(
      createTenant
    ).toHaveBeenCalledExactlyOnceWith({

      name: 'Spa da Lu',

      slug: 'spa-da-lu',

      timezone: 'America/Sao_Paulo'
    });
  });

  // 31

  it('should navigate to the created tenant details', () => {

    fillValidForm();

    component.submit();

    expect(
      router.navigate
    ).toHaveBeenCalledExactlyOnceWith(

      [
        '/platform/tenants',
        tenantId
      ],

      {
        replaceUrl: true
      }
    );
  });

  // 32

  it('should not provision access automatically', () => {

    fillValidForm();

    component.submit();

    expect(
      provisionAccess
    ).not.toHaveBeenCalled();
  });

  // 33

  it('should prevent simultaneous submissions', () => {

    const pending =
      new Subject<PlatformTenant>();

    createTenant.mockReturnValue(pending);

    fillValidForm();

    component.submit();

    component.submit();

    expect(createTenant).toHaveBeenCalledTimes(1);

    expect(component.busy()).toBe(true);

    expect(component.form.disabled).toBe(true);

    pending.next(tenant);

    pending.complete();

    expect(component.busy()).toBe(false);
  });

  // 34

  it('should prevent submission after successful creation', () => {

    fillValidForm();

    component.submit();

    component.submit();

    expect(createTenant).toHaveBeenCalledTimes(1);

    expect(component.created()).toEqual(tenant);
  });

  // 35

  it('should handle HTTP 409 without exposing server details', () => {

    createTenant.mockReturnValue(

      throwError(() => new HttpErrorResponse({

        status: 409,

        error: {

          message: 'Sensitive database details'
        }
      }))
    );

    fillValidForm();

    component.submit();

    expect(component.error()).toContain('conflito');

    expect(component.error()).not.toContain(
      'Sensitive database details'
    );

    expect(component.uncertainOutcome()).toBe(false);

    expect(component.form.enabled).toBe(true);

    expect(router.navigate).not.toHaveBeenCalled();
  });

  // 36-38

  it.each([0, 408, 503])(

    'should block repeated creation after uncertain HTTP outcome %s',

    status => {

      createTenant.mockReturnValue(

        throwError(() => new HttpErrorResponse({
          status
        }))
      );

      fillValidForm();

      component.submit();

      component.submit();

      expect(
        component.uncertainOutcome()
      ).toBe(true);

      expect(component.form.disabled).toBe(true);

      expect(component.busy()).toBe(false);

      expect(createTenant).toHaveBeenCalledTimes(1);

      expect(router.navigate).not.toHaveBeenCalled();
    }
  );

  // 39

  it('should handle forbidden registration', () => {

    createTenant.mockReturnValue(

      throwError(() => new HttpErrorResponse({

        status: 403,

        error: {

          message: 'Internal authorization details'
        }
      }))
    );

    fillValidForm();

    component.submit();

    expect(component.error()).toContain('permissão');

    expect(component.error()).not.toContain(
      'Internal authorization details'
    );

    expect(component.form.enabled).toBe(true);

    expect(component.created()).toBeNull();
  });

  // 40

  it('should reject a null creation response', () => {

    createTenant.mockReturnValue(of(null));

    fillValidForm();

    component.submit();

    expect(component.created()).toBeNull();

    expect(
      component.uncertainOutcome()
    ).toBe(true);

    expect(router.navigate).not.toHaveBeenCalled();
  });

  // 41

  it('should reject an invalid response identifier', () => {

    createTenant.mockReturnValue(of({

      ...tenant,

      id: '../another-tenant'
    }));

    fillValidForm();

    component.submit();

    expect(component.created()).toBeNull();

    expect(
      component.uncertainOutcome()
    ).toBe(true);

    expect(router.navigate).not.toHaveBeenCalled();
  });

  // 42

  it('should reject a mismatched response slug', () => {

    createTenant.mockReturnValue(of({

      ...tenant,

      slug: 'another-spa'
    }));

    fillValidForm();

    component.submit();

    expect(component.created()).toBeNull();

    expect(
      component.uncertainOutcome()
    ).toBe(true);

    expect(router.navigate).not.toHaveBeenCalled();
  });

  // 43

  it('should preserve successful creation when navigation fails', async () => {

    vi.mocked(router.navigate)
      .mockResolvedValueOnce(false);

    fillValidForm();

    component.submit();

    await Promise.resolve();

    expect(component.created()).toEqual(tenant);

    expect(
      component.navigationError()
    ).not.toBeNull();

    component.submit();

    expect(createTenant).toHaveBeenCalledTimes(1);

    component.openDetails();

    expect(router.navigate).toHaveBeenCalledTimes(2);

    expect(createTenant).toHaveBeenCalledTimes(1);
  });

  // 44

  it('should unsubscribe from pending registration on destruction', () => {

    const pending =
      new Subject<PlatformTenant>();

    createTenant.mockReturnValue(pending);

    fillValidForm();

    component.submit();

    expect(pending.observed).toBe(true);

    fixture.destroy();

    expect(pending.observed).toBe(false);

    pending.next(tenant);

    expect(router.navigate).not.toHaveBeenCalled();
  });
});
