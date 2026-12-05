export const Role = {
  SUPERADMIN: 'superadmin',
  ADMIN: 'admin',
  PLAYER: 'player',
} as const;

export type Role = (typeof Role)[keyof typeof Role];