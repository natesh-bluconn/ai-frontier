import { z } from 'zod';

/** `@Param('id', { schema: idParamSchema })`: a UUID path parameter; anything else is a 400. */
export const idParamSchema = z.uuid();
