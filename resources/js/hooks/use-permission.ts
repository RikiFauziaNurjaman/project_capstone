import { usePage } from '@inertiajs/react';

export function usePermission() {
    const { auth } = usePage().props;
    const roles = auth?.roles ?? [];
    const permissions = auth?.permissions ?? [];
    const isDeveloper =
        roles.includes('developer') || auth?.user?.role === 'developer';
    const isAdmin =
        isDeveloper || roles.includes('admin') || auth?.user?.role === 'admin';

    const hasRole = (role: string): boolean => roles.includes(role);

    const can = (permission: string): boolean =>
        isAdmin || permissions.includes(permission);

    const canAny = (requiredPermissions: readonly string[]): boolean =>
        isAdmin ||
        requiredPermissions.some((permission) =>
            permissions.includes(permission),
        );

    return {
        isDeveloper,
        isAdmin,
        roles,
        permissions,
        hasRole,
        can,
        canAny,
    };
}
