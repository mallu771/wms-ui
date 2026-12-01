import type { Role } from '../api/types';

// Mirrors the API's permission classes. The API is the authority; this only shapes the UI.
export const canMoveStock = (role: Role) => role === 'admin' || role === 'technician';
export const canViewDashboard = (role: Role) => role === 'admin' || role === 'auditor';
export const canManageUsers = (role: Role) => role === 'admin';
