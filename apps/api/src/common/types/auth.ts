import { Role } from '@stok/shared';

export interface JwtPayload {
  sub: string;
  username: string;
  role: Role;
}
