import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { JwtPayload } from '../types/auth';

/** İstekteki kimliği döndürür: @CurrentUser() user veya @CurrentUser('sub') userId */
export const CurrentUser = createParamDecorator(
  (data: keyof JwtPayload | undefined, ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest<{ user?: JwtPayload }>();
    return data ? req.user?.[data] : req.user;
  },
);
