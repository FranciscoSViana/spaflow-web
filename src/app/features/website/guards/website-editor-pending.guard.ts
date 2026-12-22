import {
    CanDeactivateFn
} from '@angular/router';

import {
    WebsiteEditorComponent
} from '../components/website-editor/website-editor.component';

export const websiteEditorPendingGuard:
    CanDeactivateFn<WebsiteEditorComponent> =

    component => component.canLeave();
    