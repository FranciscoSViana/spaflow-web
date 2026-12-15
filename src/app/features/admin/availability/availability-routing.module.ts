import { NgModule } from '@angular/core';

import {
    RouterModule,
    Routes
} from '@angular/router';

import {
    AvailabilityOverviewComponent
} from './components/availability-overview/availability-overview.component';

import {
    WeeklyHoursListComponent
} from './components/weekly-hours-list/weekly-hours-list.component';

import {
    WeeklyHoursFormComponent
} from './components/weekly-hours-form/weekly-hours-form.component';

import {
    TimeBlockListComponent
} from './components/time-block-list/time-block-list.component';

import {
    TimeBlockFormComponent
} from './components/time-block-form/time-block-form.component';

import {
    AvailableSlotsComponent
} from './components/available-slots/available-slots.component';

const routes: Routes = [

    {
        path: '',
        pathMatch: 'full',
        component: AvailabilityOverviewComponent,
        title: 'Disponibilidade | SpaFlow'
    },

    {
        path: 'weekly-hours',
        pathMatch: 'full',
        component: WeeklyHoursListComponent,
        title: 'Horários semanais | SpaFlow'
    },

    {
        path: 'weekly-hours/new',
        component: WeeklyHoursFormComponent,
        title: 'Novo horário semanal | SpaFlow'
    },

    {
        path: 'weekly-hours/:id/edit',
        component: WeeklyHoursFormComponent,
        title: 'Editar horário semanal | SpaFlow'
    },

    {
        path: 'blocks',
        pathMatch: 'full',
        component: TimeBlockListComponent,
        title: 'Bloqueios de agenda | SpaFlow'
    },

    {
        path: 'blocks/new',
        component: TimeBlockFormComponent,
        title: 'Novo bloqueio | SpaFlow'
    },

    {
        path: 'blocks/:id/edit',
        component: TimeBlockFormComponent,
        title: 'Editar bloqueio | SpaFlow'
    },

    {
        path: 'slots',
        component: AvailableSlotsComponent,
        title: 'Horários disponíveis | SpaFlow'
    }
];

@NgModule({

    imports: [

        RouterModule.forChild(routes)
    ],

    exports: [

        RouterModule
    ]
})
export class AvailabilityRoutingModule { }
