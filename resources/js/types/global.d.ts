import type { Auth } from '@/types/auth';
import type { HeaderNotificationsPayload } from '@/types/ui';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth;
            sidebarOpen: boolean;
            sidebarStats?: {
                itemsCount: number;
            };
            headerNotifications?: HeaderNotificationsPayload;
            [key: string]: unknown;
        };
    }
}
