import { z } from 'zod';
import { COMPANY_CATEGORY } from '../../common/domain/index.js';
import { safeHttpUrlSchema } from '../../common/url/safe-url.js';

const MAX_NAME_LENGTH = 120;
const MAX_TEXT_LENGTH = 2000;
const MAX_SHORT_TEXT_LENGTH = 200;
const COUNTRY_PATTERN = /^[A-Za-z]{2}$/;

export const companyCategorySchema = z.enum(Object.values(COMPANY_CATEGORY));

const nameSchema = z.string().trim().min(1).max(MAX_NAME_LENGTH);
const websiteSchema = safeHttpUrlSchema.nullable();
const countrySchema = z
  .string()
  .regex(COUNTRY_PATTERN, 'must be an ISO 3166-1 alpha-2 code')
  .transform((value) => value.toUpperCase())
  .nullable();
const headquartersSchema = z.string().trim().min(1).max(MAX_SHORT_TEXT_LENGTH).nullable();
const descriptionSchema = z.string().trim().min(1).max(MAX_TEXT_LENGTH).nullable();

export const createCompanyBodySchema = z.object({
  name: nameSchema,
  website: websiteSchema.default(null),
  headquarters: headquartersSchema.default(null),
  country: countrySchema.default(null),
  category: companyCategorySchema,
  description: descriptionSchema.default(null),
  isActive: z.boolean().default(true),
});
export type CreateCompanyBody = z.infer<typeof createCompanyBodySchema>;

export const updateCompanyBodySchema = z
  .object({
    name: nameSchema,
    website: websiteSchema,
    headquarters: headquartersSchema,
    country: countrySchema,
    category: companyCategorySchema,
    description: descriptionSchema,
    isActive: z.boolean(),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'at least one field is required');
export type UpdateCompanyBody = z.infer<typeof updateCompanyBodySchema>;

const booleanQuerySchema = z.enum(['true', 'false']).transform((value) => value === 'true');

export const listCompaniesFiltersSchema = z.object({
  category: companyCategorySchema.optional(),
  country: z
    .string()
    .regex(COUNTRY_PATTERN, 'must be an ISO 3166-1 alpha-2 code')
    .transform((value) => value.toUpperCase())
    .optional(),
  isActive: booleanQuerySchema.optional(),
});
export type ListCompaniesFilters = z.infer<typeof listCompaniesFiltersSchema>;
