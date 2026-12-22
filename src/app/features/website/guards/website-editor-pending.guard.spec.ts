import {
    ActivatedRouteSnapshot,
    RouterStateSnapshot
} from '@angular/router';

import {
    describe,
    expect,
    it,
    vi
} from 'vitest';

import {
    WebsiteEditorComponent
} from '../components/website-editor/website-editor.component';

import {
    websiteEditorPendingGuard
} from './website-editor-pending.guard';

describe('WebsiteEditorPendingGuard', () => {

    it.each([true, false])(
        'should respect editor navigation decision %s',
        allowed => {

            const editor = {
                canLeave: vi.fn(() => allowed)
            };

            const result = websiteEditorPendingGuard(
                editor as unknown as WebsiteEditorComponent,
                {} as ActivatedRouteSnapshot,
                {} as RouterStateSnapshot,
                {} as RouterStateSnapshot
            );

            expect(result).toBe(allowed);
            expect(editor.canLeave).toHaveBeenCalledOnce();
        }
    );
});
