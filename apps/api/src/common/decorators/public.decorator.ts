import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Bu endpoint kimlik doğrulaması gerektirmez (örn. login). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
