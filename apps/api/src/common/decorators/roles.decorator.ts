import { SetMetadata } from '@nestjs/common';
import { Role } from '@stok/shared';

export const ROLES_KEY = 'roles';

/** Endpoint'i yalnızca verilen rollere açar. Sunucu tarafı yetki kontrolü. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
