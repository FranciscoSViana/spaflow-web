import {
    Component,
    inject
} from '@angular/core';

import {
    ActivatedRoute
} from '@angular/router';

import {
    LegalDocument
} from '../../models/legal-document.model';

import {
    LEGAL_RELEASE_V2
} from '../../config/legal-documents.config';

@Component({

    selector: 'app-legal-document',

    standalone: false,

    templateUrl: './legal-document.component.html',

    styleUrl: './legal-document.component.scss'
})
export class LegalDocumentComponent {

    private readonly route = inject(ActivatedRoute);

    readonly document: LegalDocument | null =
        this.route.snapshot.data['document'] ?? null;

    readonly release = LEGAL_RELEASE_V2;

    readonly contactHref =
        `mailto:${this.release.contactEmail}`;
}
