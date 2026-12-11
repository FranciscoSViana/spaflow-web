import {
  NgModule,
  Optional,
  SkipSelf
} from '@angular/core';

import {
  provideHttpClient,
  withInterceptors,
  withXsrfConfiguration
} from '@angular/common/http';

import { authInterceptor } from './auth/interceptors/auth-interceptor';

@NgModule({
  providers: [
    provideHttpClient(

      withXsrfConfiguration({
        cookieName: 'XSRF-TOKEN',
        headerName: 'X-XSRF-TOKEN'
      }),

      withInterceptors([
        authInterceptor
      ])
    )
  ]
})
export class CoreModule {

  constructor(
    @Optional()
    @SkipSelf()
    parentModule: CoreModule | null
  ) {

    if (parentModule) {
      throw new Error(
        'CoreModule deve ser importado somente no AppModule.'
      );
    }
  }
}
