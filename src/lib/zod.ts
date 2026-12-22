import { z } from 'zod'
import { RATE_KIND_KEY_RE } from '@/lib/rate-kinds'
import { PROPERTY_COMPLIANCE_KINDS } from '@/lib/portal'
import { REQUEST_STATUSES } from '@/lib/portal-interactions'
import { ENQUIRY_SERVICES, ENQUIRY_STATUSES } from '@/lib/enquiries'
import {
  BUDF_UNITS,
  DG_PACKING_GROUPS,
  PHYSICAL_NATURES,
  isValidWasteCode,
} from '@/lib/waste/qld-codes'

export const CLIENT_TYPES = [
  'builder',
  'strata',
  'council',
  'government',
  'facility_manager',
  'insurer',
  'private',
  'other',
] as const

export type ClientType = (typeof CLIENT_TYPES)[number]

export const clientSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  type: z.enum(CLIENT_TYPES),
  abn: z
    .string()
    .optional()
    .transform((v) => (v?.trim() === '' ? undefined : v?.trim()))
    .refine(
      (v) => v === undefined || /^\d{11}$/.test(v.replace(/\s/g, '')),
      'ABN must be 11 digits'
    ),
  address: z
    .string()
    .optional()
    .transform((v) => (v?.trim() === '' ? undefined : v?.trim())),
  payment_terms_days: z.coerce
    .number()
    .int()
    .min(0)
    .max(120)
    .default(30),
  notes: z
    .string()
    .optional()
    .transform((v) => (v?.trim() === '' ? undefined : v?.trim())),
})

export type ClientInput = z.infer<typeof clientSchema>

export const contactSchema = z.object({
  id: z.string().uuid().optional(),
  client_id: z.string().uuid(),
  name: z.string().min(1, 'Name is required'),
  role: z
    .string()
    .optional()
    .transform((v) => (v?.trim() === '' ? undefined : v?.trim())),
  email: z
    .string()
    .optional()
    .transform((v) => (v?.trim() === '' ? undefined : v?.trim()))
    .refine(
      (v) => v === undefined || z.string().email().safeParse(v).success,
      'Invalid email address'
    ),
  phone: z
    .string()
    .optional()
    .transform((v) => (v?.trim() === '' ? undefined : v?.trim())),
})

export type ContactInput = z.infer<typeof contactSchema>

export const siteSchema = z.object({
  id: z.string().uuid().optional(),
  client_id: z.string().uuid(),
  name: z.string().min(1, 'Site name is required'),
  address: z
    .string()
    .optional()
    .transform((v) => (v?.trim() === '' ? undefined : v?.trim())),
  suburb: z
    .string()
    .optional()
    .transform((v) => (v?.trim() === '' ? undefined : v?.trim())),
  state: z
    .string()
    .optional()
    .transform((v) => (v?.trim() === '' ? undefined : v?.trim())),
  postcode: z
    .string()
    .optional()
    .transform((v) => (v?.trim() === '' ? undefined : v?.trim())),
  notes: z
    .string()
    .optional()
    .transform((v) => (v?.trim() === '' ? undefined : v?.trim())),
})

export type SiteInput = z.infer<typeof siteSchema>

// ─── Settings ────────────────────────────────────────────────────────────────

/** Trims a string; empty/missing becomes null (clears the column on update). */
const optionalText = z
  .string()
  .nullish()
  .transform((v) => {
    const t = v?.trim()
    return t ? t : null
  })

export const settingsSchema = z.object({
  company_name: z.string().min(1, 'Company name is required'),
  abn: optionalText.refine(
    (v) => v === null || /^\d{11}$/.test(v.replace(/\s/g, '')),
    'ABN must be 11 digits'
  ),
  address: optionalText,
  phone: optionalText,
  email: optionalText.refine(
    (v) => v === null || z.email().safeParse(v).success,
    'Invalid email address'
  ),
  gst_rate: z.coerce.number().min(0).max(100),
  quote_footer: optionalText,
  invoice_footer: optionalText,
  claim_footer: optionalText,
  logo_path: optionalText.optional(),
})

export type SettingsInput = z.infer<typeof settingsSchema>

// ─── Users / profiles ────────────────────────────────────────────────────────

export const USER_ROLES = ['admin', 'office', 'supervisor', 'field'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const userCreateSchema = z.object({
  full_name: z.string().min(1, 'Name is required'),
  email: z.email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(USER_ROLES),
  phone: optionalText.optional(),
  position: optionalText.optional(),
  hourly_cost: z.number().min(0).nullable().optional(),
})

export type UserCreateInput = z.infer<typeof userCreateSchema>

export const profileUpdateSchema = z.object({
  full_name: z.string().min(1, 'Name is required').optional(),
  phone: optionalText.optional(),
  position: optionalText.optional(),
  role: z.enum(USER_ROLES).optional(),
  hourly_cost: z.number().min(0).nullable().optional(),
  active: z.boolean().optional(),
})

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>

// ─── Rate items ──────────────────────────────────────────────────────────────

export const RATE_KINDS = [
  'labour',
  'plant',
  'material',
  'subbie',
  'other',
] as const
export type RateKind = (typeof RATE_KINDS)[number]

/**
 * A rate category key: one of the built-ins above, 'consumable', or a custom
 * category the owner added (lib/rate-kinds). Shape only — the rate_kinds
 * foreign key and the settings actions check the key exists.
 */
export const rateKindKey = z.string().regex(RATE_KIND_KEY_RE, 'Unknown category')
export const rateKindLabel = z
  .string()
  .trim()
  .min(1, 'Name is required')
  .max(40, 'Keep the name under 40 characters')

export const rateKindCreateSchema = z.object({ label: rateKindLabel })
export const rateKindRenameSchema = z.object({ key: rateKindKey, label: rateKindLabel })

export const rateItemSchema = z.object({
  id: z.string().uuid().optional(),
  kind: rateKindKey,
  supplier: optionalText.optional(),
  product_code: optionalText.optional(),
  name: z.string().min(1, 'Name is required'),
  unit: z.string().min(1, 'Unit is required'),
  cost: z.coerce.number().min(0),
  default_markup_pct: z.coerce.number().min(0).max(1000),
  active: z.boolean().default(true),
})

export type RateItemInput = z.infer<typeof rateItemSchema>

export const rateImportSchema = z
  .array(
    z.object({
      kind: rateKindKey,
      name: z.string().min(1),
      unit: z.string().min(1),
      cost: z.coerce.number().min(0),
      default_markup_pct: z.coerce.number().min(0).max(1000),
    })
  )
  .min(1)
  .max(500)

export type RateImportInput = z.infer<typeof rateImportSchema>

// ─── Cost codes ──────────────────────────────────────────────────────────────

export const COST_CODE_CATEGORIES = [
  'labour',
  'plant',
  'materials',
  'subcontract',
  'other',
] as const
export type CostCodeCategory = (typeof COST_CODE_CATEGORIES)[number]

export const costCodeSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().min(1, 'Code is required').transform((v) => v.trim()),
  name: z.string().min(1, 'Name is required'),
  category: z.enum(COST_CODE_CATEGORIES),
  active: z.boolean().default(true),
})

export type CostCodeInput = z.infer<typeof costCodeSchema>

// ─── Plant ───────────────────────────────────────────────────────────────────

export const PLANT_OWNERSHIP = ['owned', 'hired'] as const
export type PlantOwnership = (typeof PLANT_OWNERSHIP)[number]

export const plantSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1, 'Name is required'),
  type: optionalText,
  rego: optionalText,
  ownership: z.enum(PLANT_OWNERSHIP),
  hourly_rate: z.number().min(0).nullable(),
  active: z.boolean().default(true),
})

export type PlantInput = z.infer<typeof plantSchema>

// ─── Quotes ──────────────────────────────────────────────────────────────────

export const QUOTE_STATUSES = ['draft', 'sent', 'accepted', 'lost'] as const
export type QuoteStatus = (typeof QUOTE_STATUSES)[number]

export const quoteCreateSchema = z.object({
  client_id: z.uuid('Pick a client'),
  site_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  contact_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  title: z.string().min(1, 'Title is required'),
  /** Office-side owner; createQuote defaults it to the creator when null. */
  pm_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  /** Quote template to snapshot at creation; null = standard layout. */
  template_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
})

export type QuoteCreateInput = z.infer<typeof quoteCreateSchema>

export const quoteHeaderSchema = z.object({
  title: z.string().min(1, 'Title is required').optional(),
  description: optionalText.optional(),
  valid_days: z.coerce.number().int().min(1).max(365).optional(),
  notes: optionalText.optional(),
  pm_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
})

export type QuoteHeaderInput = z.infer<typeof quoteHeaderSchema>

/** Moving a quote to another client: site and contact are re-picked with it. */
export const quoteClientSchema = z.object({
  client_id: z.uuid('Pick a client'),
  site_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  contact_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
})

export type QuoteClientInput = z.infer<typeof quoteClientSchema>

export const quoteStatusSchema = z.object({
  status: z.enum(['sent', 'accepted', 'lost']),
  lost_reason: optionalText.optional(),
})

export type QuoteStatusInput = z.infer<typeof quoteStatusSchema>

export const quoteSectionSchema = z.object({
  quote_id: z.uuid(),
  title: z.string().min(1, 'Section title is required'),
})

export type QuoteSectionInput = z.infer<typeof quoteSectionSchema>

export const quoteLineCreateSchema = z.object({
  quote_id: z.uuid(),
  section_id: z.uuid(),
  /** When set, the line is prefilled from this rate item. */
  rate_item_id: z.uuid().optional(),
  /** Cost category for a blank manual line; ignored when rate_item_id is set. */
  kind: rateKindKey.optional(),
})

export type QuoteLineCreateInput = z.infer<typeof quoteLineCreateSchema>

export const quoteLineUpdateSchema = z.object({
  description: z.string(),
  qty: z.coerce.number().min(0),
  unit: z.string().min(1, 'Unit is required'),
  unit_cost: z.coerce.number().min(0),
  markup_pct: z.coerce.number().min(-100).max(1000),
  unit_sell: z.coerce.number().min(0),
  /** When false, unit_sell is recomputed server-side from cost + markup. */
  sell_overridden: z.boolean(),
  /** Cost category; null = uncategorised. */
  kind: rateKindKey.nullable(),
})

export type QuoteLineUpdateInput = z.infer<typeof quoteLineUpdateSchema>

export const quoteLineLockSchema = z.object({
  locked: z.boolean(),
})

// ─── Takeoff & estimating ────────────────────────────────────────────────────

export const TAKEOFF_SOURCES = ['measured', 'manual', 'report', 'assembly'] as const
export type TakeoffSource = (typeof TAKEOFF_SOURCES)[number]

export const TAKEOFF_SHAPES = ['area', 'line', 'count'] as const
export type TakeoffShape = (typeof TAKEOFF_SHAPES)[number]

export const takeoffSheetSchema = z.object({
  quote_id: z.uuid(),
  attachment_id: z.uuid(),
  name: z.string().min(1, 'Give the sheet a name'),
  page: z.coerce.number().int().min(1).default(1),
})

export type TakeoffSheetInput = z.infer<typeof takeoffSheetSchema>

export const takeoffItemSchema = z.object({
  quote_id: z.uuid(),
  sheet_id: z.uuid().nullish().transform((v) => v ?? null),
  source: z.enum(TAKEOFF_SOURCES).default('manual'),
  shape: z.enum(TAKEOFF_SHAPES).nullish().transform((v) => v ?? null),
  /** [[x,y],…] in PDF point coordinates. */
  geometry: z.array(z.tuple([z.number(), z.number()])).nullish().transform((v) => v ?? null),
  deduction: z.boolean().default(false),
  color: optionalText.optional(),
  description: z.string().min(1, 'Description is required'),
  qty: z.coerce.number(),
  unit: z.string().min(1, 'Unit is required'),
  rate_item_id: z.uuid().nullish().transform((v) => v ?? null),
  unit_cost: z.coerce.number().min(0).nullish().transform((v) => v ?? null),
  markup_pct: z.coerce.number().min(-100).max(1000).nullish().transform((v) => v ?? null),
  section_title: optionalText.optional(),
  notes: optionalText.optional(),
})

export type TakeoffItemInput = z.infer<typeof takeoffItemSchema>

export const takeoffCalibrateSchema = z.object({
  scale_m_per_pt: z.coerce.number().positive('Calibration must be positive'),
})

export const takeoffAssemblySchema = z.object({
  name: z.string().min(1, 'Name is required'),
  unit: z.string().min(1, 'Unit is required'),
  description: optionalText.optional(),
})

export type TakeoffAssemblyInput = z.infer<typeof takeoffAssemblySchema>

export const takeoffAssemblyComponentSchema = z.object({
  assembly_id: z.uuid(),
  description: z.string().min(1, 'Description is required'),
  unit: z.string().min(1, 'Unit is required'),
  factor: z.coerce.number().min(0).default(1),
  fixed_qty: z.coerce.number().min(0).nullish().transform((v) => v ?? null),
  rate_item_id: z.uuid().nullish().transform((v) => v ?? null),
})

export type TakeoffAssemblyComponentInput = z.infer<typeof takeoffAssemblyComponentSchema>

// ─── Maintenance log ─────────────────────────────────────────────────────────

export const MAINTENANCE_KINDS = [
  'make_safe',
  'repair',
  'maintenance',
  'inspection',
] as const
export type MaintenanceKind = (typeof MAINTENANCE_KINDS)[number]

export const maintenanceEntrySchema = z.object({
  site_id: z.uuid('Pick a property'),
  kind: z.enum(MAINTENANCE_KINDS),
  title: z.string().min(1, 'Title is required'),
  description: optionalText,
  done_at: z.string().min(1, 'When was it done?'),
  /** 'open' = temporary measure in place, needs a permanent fix. */
  status: z.enum(['open', 'resolved']).default('resolved'),
  follow_up: optionalText,
  /** Optional deadline for the permanent fix — drives calendar + chasing. */
  follow_up_due: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null)),
  job_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  project_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  client_visible: z.boolean().default(true),
})

export type MaintenanceEntryInput = z.infer<typeof maintenanceEntrySchema>

export const maintenanceEntryUpdateSchema = maintenanceEntrySchema
  .partial()
  .extend({
    flagged: z.boolean().optional(),
    flag_note: optionalText.optional(),
  })
  .omit({ site_id: true })

export type MaintenanceEntryUpdateInput = z.infer<typeof maintenanceEntryUpdateSchema>

// ─── Invoices ────────────────────────────────────────────────────────────────

export const INVOICE_STATUSES = ['draft', 'sent', 'paid', 'void'] as const
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number]

export const INVOICE_BASES = ['quote', 'costs', 'blank'] as const
export type InvoiceBasis = (typeof INVOICE_BASES)[number]

export const invoiceBasisSchema = z.enum(INVOICE_BASES)

export const invoiceHeaderSchema = z.object({
  issue_date: z.string().min(1, 'Issue date is required').optional(),
  due_date: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null))
    .optional(),
})

export type InvoiceHeaderInput = z.infer<typeof invoiceHeaderSchema>

export const invoiceLineUpdateSchema = z.object({
  description: z.string(),
  qty: z.coerce.number().min(0),
  unit: z.string().min(1, 'Unit is required'),
  unit_sell: z.coerce.number().min(0),
  kind: rateKindKey.nullable().optional(),
})

export type InvoiceLineUpdateInput = z.infer<typeof invoiceLineUpdateSchema>

export const PAYMENT_METHODS = ['cash', 'eft', 'card', 'cheque', 'other'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const paymentSchema = z.object({
  invoice_id: z.uuid(),
  date: z.string().min(1, 'Date is required'),
  amount: z.coerce.number().positive('Amount must be positive'),
  method: z.enum(PAYMENT_METHODS),
  reference: optionalText.optional(),
})

export type PaymentInput = z.infer<typeof paymentSchema>

// ─── Xero mapping (Settings → Xero) ───────────────────────────────────────────

export const xeroMappingSchema = z.object({
  xero_email_mode: z.enum(['draft', 'xero', 'ecr']),
  xero_default_account: optionalText.nullable(),
  xero_account_by_kind: z.record(rateKindKey, z.string().min(1)).default({}),
  xero_claims_account: optionalText.nullable(),
  xero_gst_tax_type: z.string().min(1),
  xero_no_gst_tax_type: z.string().min(1),
  xero_tracking_category_id: optionalText.nullable(),
})
export type XeroMappingInput = z.infer<typeof xeroMappingSchema>

// ─── Checklist templates ─────────────────────────────────────────────────────

export const checklistTemplateSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(1, 'Title is required'),
  items: z
    .array(z.string())
    .transform((arr) => arr.map((s) => s.trim()).filter(Boolean))
    .refine((arr) => arr.length > 0, 'Add at least one item'),
})

export type ChecklistTemplateInput = z.infer<typeof checklistTemplateSchema>

// ─── Jobs ────────────────────────────────────────────────────────────────────

export const JOB_STATUSES = [
  'quote',
  'scheduled',
  'in_progress',
  'completed',
  'invoiced',
  'paid',
  'lost',
] as const
export type JobStatus = (typeof JOB_STATUSES)[number]

export const jobCreateSchema = z.object({
  client_id: z.uuid('Pick a client'),
  site_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  title: z.string().min(1, 'Title is required'),
  description: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null)),
  supervisor_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  pm_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
})

export type JobCreateInput = z.infer<typeof jobCreateSchema>

export const jobUpdateSchema = z.object({
  title: z.string().min(1, 'Title is required').optional(),
  description: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null))
    .optional(),
  site_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  supervisor_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  pm_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  scheduled_start: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null))
    .optional(),
  scheduled_end: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null))
    .optional(),
})

export type JobUpdateInput = z.infer<typeof jobUpdateSchema>

/** The two facts that decide which records a job must hold (src/lib/job-records.ts). */
export const jobRecordProfileSchema = z.object({
  licensed_removal: z.enum(['none', 'class_a', 'class_b']),
  regulated_waste: z.boolean(),
})

export type JobRecordProfileInput = z.infer<typeof jobRecordProfileSchema>

export const jobStatusSchema = z.object({
  status: z.enum(['scheduled', 'in_progress', 'completed', 'lost']),
  scheduled_start: z.string().nullish().optional(),
})

export const jobScheduleSchema = z.object({
  scheduled_start: z.string().min(1, 'A start date is required'),
  scheduled_end: z
    .string()
    .nullish()
    .transform((v) => v || null),
})

export type JobScheduleInput = z.infer<typeof jobScheduleSchema>

export type JobStatusInput = z.infer<typeof jobStatusSchema>

export const checklistItemSchema = z.object({
  job_id: z.uuid(),
  text: z.string().min(1, 'Item text is required'),
})

export type ChecklistItemInput = z.infer<typeof checklistItemSchema>

export const projectChecklistItemSchema = z.object({
  project_id: z.uuid(),
  text: z.string().min(1, 'Item text is required'),
})

export type ProjectChecklistItemInput = z.infer<typeof projectChecklistItemSchema>

export const workLogSchema = z.object({
  job_id: z.uuid(),
  date: z.string().min(1, 'Date is required'),
  notes: z.string().min(1, 'Notes are required'),
})

export type WorkLogInput = z.infer<typeof workLogSchema>

// ─── P&L ──────────────────────────────────────────────────────────────────────

export const costLineSchema = z
  .object({
    kind: z.enum(['labour', 'other']),
    parent_type: z.enum(['job', 'project']),
    parent_id: z.uuid(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date is required'),
    description: z.string().trim().max(500).default(''),
    cost_code_id: z.uuid().nullish().transform((v) => v ?? null),
    amount: z.coerce.number().positive('Amount must be positive').max(100_000_000).optional(),
    hours: z.coerce.number().positive('Hours must be positive').max(10_000).optional(),
    rate: z.coerce.number().min(0, 'Rate cannot be negative').max(100_000).optional(),
    worker_id: z.uuid().nullish().transform((v) => v ?? null),
    worker_name: z.string().trim().max(120).nullish().transform((v) => v || null),
    // "Other cost" picked from the price list (or a custom line with a category).
    category: z
      .enum(['labour', 'plant', 'materials', 'consumables', 'subcontract', 'other'])
      .nullish()
      .transform((v) => v ?? null),
    rate_item_id: z.uuid().nullish().transform((v) => v ?? null),
    qty: z.coerce.number().positive('Qty must be positive').max(1_000_000).nullish().transform((v) => v ?? null),
    unit_cost: z.coerce.number().min(0).max(10_000_000).nullish().transform((v) => v ?? null),
  })
  .superRefine((v, ctx) => {
    if (v.kind === 'labour') {
      if (v.hours == null) ctx.addIssue({ code: 'custom', message: 'Hours are required', path: ['hours'] })
      if (v.rate == null) ctx.addIssue({ code: 'custom', message: 'Rate is required', path: ['rate'] })
      if (!v.worker_id && !v.worker_name)
        ctx.addIssue({ code: 'custom', message: 'Pick a worker or type a name', path: ['worker_name'] })
    } else {
      if (v.amount == null) ctx.addIssue({ code: 'custom', message: 'Amount is required', path: ['amount'] })
      if (!v.description) ctx.addIssue({ code: 'custom', message: 'Description is required', path: ['description'] })
    }
  })
export type CostLineInput = z.infer<typeof costLineSchema>

export const priceAdjustmentSchema = z.object({
  job_id: z.uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date is required'),
  description: z.string().trim().min(1, 'Description is required').max(500),
  amount: z.coerce.number().refine((n) => n !== 0, 'Amount cannot be zero'),
})

export const jobBasePriceSchema = z.object({
  job_id: z.uuid(),
  price: z.coerce.number().min(0, 'Price cannot be negative').max(100_000_000),
})

// ─── Projects ────────────────────────────────────────────────────────────────

export const PROJECT_STATUSES = [
  'active',
  'practical_completion',
  'defects_liability',
  'closed',
] as const
export type ProjectStatus = (typeof PROJECT_STATUSES)[number]

export const projectCreateSchema = z.object({
  client_id: z.uuid('Pick a client'),
  site_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  name: z.string().min(1, 'Name is required'),
  description: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null)),
  contract_sum: z.coerce.number().min(0).default(0),
  retention_pct: z.coerce.number().min(0).max(100).default(10),
  retention_cap_pct: z.coerce.number().min(0).max(100).default(5),
  dlp_months: z.coerce.number().int().min(0).max(120).default(12),
  claim_day: z.coerce.number().int().min(1).max(31).default(25),
  start_date: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null)),
  supervisor_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  pm_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
})

export type ProjectCreateInput = z.infer<typeof projectCreateSchema>

/** Status transitions are validated in the server action (forward-only chain). */
export const projectUpdateSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  description: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null))
    .optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  site_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  supervisor_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  pm_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  contract_sum: z.coerce.number().min(0).optional(),
  retention_pct: z.coerce.number().min(0).max(100).optional(),
  retention_cap_pct: z.coerce.number().min(0).max(100).optional(),
  dlp_months: z.coerce.number().int().min(0).max(120).optional(),
  claim_day: z.coerce.number().int().min(1).max(31).optional(),
  start_date: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null))
    .optional(),
  client_ref: optionalText.optional(),
  superintendent: optionalText.optional(),
})

export type ProjectUpdateInput = z.infer<typeof projectUpdateSchema>

export const budgetLineSchema = z.object({
  project_id: z.uuid(),
  cost_code_id: z.uuid('Pick a cost code'),
  description: z.string().min(1, 'Description is required'),
  /** Cost budget — what committed/actual spend is tracked against. */
  budget_amount: z.coerce.number().min(0),
  /** Contract (sell) value — what progress claims bill. Defaults to the budget
   *  amount when omitted so a manually built budget is still claimable. */
  sell_amount: z.coerce.number().min(0).optional(),
})

export type BudgetLineInput = z.infer<typeof budgetLineSchema>

export const budgetLineUpdateSchema = z.object({
  description: z.string().min(1, 'Description is required').optional(),
  cost_code_id: z.uuid('Pick a cost code').optional(),
  budget_amount: z.coerce.number().min(0).optional(),
  sell_amount: z.coerce.number().min(0).optional(),
})

export type BudgetLineUpdateInput = z.infer<typeof budgetLineUpdateSchema>

export const projectCostSchema = z.object({
  project_id: z.uuid(),
  date: z.string().min(1, 'Date is required'),
  description: z.string().min(1, 'Description is required'),
  amount: z.coerce.number().positive('Amount must be positive'),
  cost_code_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  budget_line_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
})

export type ProjectCostInput = z.infer<typeof projectCostSchema>

// ─── Purchase orders ──────────────────────────────────────────────────────────

export const PO_STATUSES = ['draft', 'issued', 'closed', 'cancelled'] as const
export type PoStatus = (typeof PO_STATUSES)[number]

export const poCreateSchema = z.object({
  project_id: z.uuid(),
  vendor_id: z.uuid('Pick a supplier'),
  notes: optionalText.optional(),
})

export type PoCreateInput = z.infer<typeof poCreateSchema>

export const poHeaderSchema = z.object({
  vendor_id: z.uuid().optional(),
  notes: optionalText.optional(),
})

export type PoHeaderInput = z.infer<typeof poHeaderSchema>

export const poLineCreateSchema = z.object({
  po_id: z.uuid(),
  description: z.string().min(1, 'Description is required'),
  cost_code_id: z.uuid().nullish().transform((v) => v ?? null),
  qty: z.coerce.number().min(0),
  unit: z.string().min(1, 'Unit is required'),
  unit_cost: z.coerce.number().min(0),
  budget_line_id: z.uuid().nullish().transform((v) => v ?? null),
})

export type PoLineCreateInput = z.infer<typeof poLineCreateSchema>

export const poLineUpdateSchema = z.object({
  description: z.string().min(1, 'Description is required').optional(),
  cost_code_id: z.uuid().nullish().transform((v) => v ?? null).optional(),
  qty: z.coerce.number().min(0).optional(),
  unit: z.string().min(1, 'Unit is required').optional(),
  unit_cost: z.coerce.number().min(0).optional(),
  budget_line_id: z.uuid().nullish().transform((v) => v ?? null).optional(),
})

export type PoLineUpdateInput = z.infer<typeof poLineUpdateSchema>

export const poStatusSchema = z.object({
  status: z.enum(['issued', 'closed', 'cancelled'] as const),
})

export type PoStatusInput = z.infer<typeof poStatusSchema>

// ─── Variations ──────────────────────────────────────────────────────────────

export const VARIATION_STATUSES = [
  'notified',
  'priced',
  'submitted',
  'approved',
  'rejected',
] as const
export type VariationStatus = (typeof VARIATION_STATUSES)[number]

export const variationCreateSchema = z.object({
  project_id: z.uuid(),
  title: z.string().min(1, 'Title is required'),
  description: optionalText,
  cost_estimate: z.coerce.number().min(0).nullable().default(null),
  sell_amount: z.coerce.number().min(0).nullable().default(null),
  client_ref: optionalText,
  time_bar_date: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null)),
  notes: optionalText,
})

export type VariationCreateInput = z.infer<typeof variationCreateSchema>

export const variationUpdateSchema = z.object({
  title: z.string().min(1, 'Title is required').optional(),
  description: optionalText.optional(),
  cost_estimate: z.coerce.number().min(0).nullable().optional(),
  sell_amount: z.coerce.number().min(0).nullable().optional(),
  client_ref: optionalText.optional(),
  time_bar_date: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null))
    .optional(),
  notes: optionalText.optional(),
})

export type VariationUpdateInput = z.infer<typeof variationUpdateSchema>

export const variationStatusSchema = z.object({
  status: z.enum(VARIATION_STATUSES),
})

export type VariationStatusInput = z.infer<typeof variationStatusSchema>

// ─── Claims ──────────────────────────────────────────────────────────────────

export const CLAIM_STATUSES = ['draft', 'submitted', 'certified', 'paid'] as const
export type ClaimStatus = (typeof CLAIM_STATUSES)[number]

export const claimLineUpdateSchema = z.object({
  pct_complete: z.coerce
    .number()
    .min(0, '% complete cannot be negative')
    .max(100, '% complete cannot exceed 100'),
  /** Unlocks values below the previously-claimed floor (credit situations). */
  allow_reduction: z.boolean().default(false),
})

export type ClaimLineUpdateInput = z.infer<typeof claimLineUpdateSchema>

export const claimCertifySchema = z.object({
  certified_amount: z.coerce.number().min(0, 'Certified amount cannot be negative'),
  schedule_received_at: z.string().min(1, 'Schedule received date is required'),
})

export type ClaimCertifyInput = z.infer<typeof claimCertifySchema>

// ─── Vendors ─────────────────────────────────────────────────────────────────

export const vendorQuickSchema = z.object({
  name: z.string().min(1, 'Supplier name is required'),
  email: optionalText.refine(
    (v) => v === null || z.email().safeParse(v).success,
    'Invalid email address'
  ).optional(),
  trade: optionalText.optional(),
})

export type VendorQuickInput = z.infer<typeof vendorQuickSchema>

export const vendorSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  abn: optionalText.refine(
    (v) => v === null || /^\d{11}$/.test(v.replace(/\s/g, '')),
    'ABN must be 11 digits'
  ).optional(),
  trades: z
    .string()
    .optional()
    .transform((v) =>
      (v ?? '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    ),
  contact_name: optionalText.optional(),
  email: optionalText
    .refine(
      (v) => v === null || z.email().safeParse(v).success,
      'Invalid email address'
    )
    .optional(),
  phone: optionalText.optional(),
  payment_terms_days: z.coerce.number().int().min(0).max(120).default(30),
  notes: optionalText.optional(),
  // Waste transport (migration 0054). The depot address is separate street
  // number and street name because BUDF fields 26/27 are separate and both
  // null-not-allowed; a PO Box is not accepted for any address field.
  street_number: optionalText.optional(),
  street_name: optionalText.optional(),
  suburb: optionalText.optional(),
  postcode: optionalText
    .refine((v) => v === null || /^\d{4}$/.test(v), 'Postcode must be 4 digits')
    .optional(),
  is_waste_transporter: z.boolean().default(false),
  /** Non-null IS the flag: the date the waste-tracking agent agreement was signed. */
  agent_agreement_date: optionalText.optional(),
})

export type VendorInput = z.infer<typeof vendorSchema>

export const COMPLIANCE_DOC_KINDS = [
  'public_liability',
  'workers_comp',
  'licence',
  // The transporter's environmental authority (BUDF field 31). Riding the
  // compliance-doc table is what gives EA numbers expiry monitoring and the
  // 30-day traffic light for free — reference holds the number, expiry_date
  // its expiry. Added to the database constraint in migration 0054.
  'environmental_authority',
  'other',
] as const
export type ComplianceDocKind = (typeof COMPLIANCE_DOC_KINDS)[number]

export const COMPLIANCE_DOC_KIND_LABELS: Record<ComplianceDocKind, string> = {
  public_liability: 'Public Liability',
  workers_comp: "Workers' Comp",
  licence: 'Licence',
  environmental_authority: 'Environmental Authority (waste transport)',
  other: 'Other',
}

export const complianceDocSchema = z.object({
  id: z.string().uuid().optional(),
  vendor_id: z.string().uuid(),
  kind: z.enum(COMPLIANCE_DOC_KINDS),
  reference: optionalText.optional(),
  expiry_date: z.string().min(1, 'Expiry date is required'),
})

export type ComplianceDocInput = z.infer<typeof complianceDocSchema>

// ─── Retention ────────────────────────────────────────────────────────────────

export const RETENTION_RELEASE_KINDS = ['release_pc', 'release_final'] as const
export type RetentionReleaseKind = (typeof RETENTION_RELEASE_KINDS)[number]

export const retentionReleaseSchema = z.object({
  kind: z.enum(RETENTION_RELEASE_KINDS),
  amount: z.coerce.number().positive('Amount must be positive'),
  date: z.string().min(1, 'Date is required'),
  notes: optionalText.optional(),
})

export type RetentionReleaseInput = z.infer<typeof retentionReleaseSchema>

// ─── Trade packages ───────────────────────────────────────────────────────────

export const PACKAGE_STATUSES = [
  'planned',
  'rfq_out',
  'quotes_in',
  'recommended',
  'awarded',
] as const
export type PackageStatus = (typeof PACKAGE_STATUSES)[number]

export const packageCreateSchema = z.object({
  project_id: z.uuid(),
  name: z.string().min(1, 'Package name is required'),
  budget_amount: z.coerce.number().min(0).default(0),
  cost_code_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  owner_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  let_by_date: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null)),
  notes: optionalText,
})

export type PackageCreateInput = z.infer<typeof packageCreateSchema>

export const RFQ_STATUSES = ['invited', 'quoted', 'declined'] as const
export type RfqStatus = (typeof RFQ_STATUSES)[number]

export const rfqSendSchema = z.object({
  vendor_ids: z.array(z.uuid()).min(1, 'Select at least one supplier'),
  email_snapshot: z.string().min(1, 'Email body is required'),
})

export type RfqSendInput = z.infer<typeof rfqSendSchema>

export const rfqStatusSchema = z.object({
  status: z.enum(RFQ_STATUSES),
})

export type RfqStatusInput = z.infer<typeof rfqStatusSchema>

export const packageQuoteSchema = z.object({
  vendor_id: z.uuid('Pick a supplier'),
  amount: z.coerce.number().min(0, 'Amount cannot be negative'),
  inclusions: optionalText,
  exclusions: optionalText,
  notes: optionalText,
  received_at: z.string().min(1, 'Received date is required'),
})

export type PackageQuoteInput = z.infer<typeof packageQuoteSchema>

export const packageAwardSchema = z.object({
  vendor_id: z.uuid('Pick a supplier'),
  amount: z.coerce.number().positive('Amount must be positive'),
  cost_code_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  budget_line_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  description: z.string().min(1, 'Description is required'),
})

export type PackageAwardInput = z.infer<typeof packageAwardSchema>

// ─── Timesheet entries ───────────────────────────────────────────────────────

const exactlyOneWork = (d: { job_id: string | null; project_id: string | null }) =>
  (d.job_id ? 1 : 0) + (d.project_id ? 1 : 0) === 1

// Check-in is allowed on any live job or project, scheduled or not. The
// server looks up the schedule entry itself (see src/app/field/actions.ts).
export const checkInSchema = z
  .object({
    job_id: z.uuid().nullable(),
    project_id: z.uuid().nullable(),
  })
  .refine(exactlyOneWork, { message: 'Pick one job or project' })

export type CheckInInput = z.infer<typeof checkInSchema>

export const manualEntrySchema = z
  .object({
    job_id: z.uuid().nullable(),
    project_id: z.uuid().nullable(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date is required'),
    start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid time (HH:MM)'),
    end_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid time (HH:MM)'),
  })
  .refine(exactlyOneWork, { message: 'Pick one job or project' })
  .refine(
    (d) => {
      const [sh, sm] = d.start_time.split(':').map(Number)
      const [eh, em] = d.end_time.split(':').map(Number)
      return eh * 60 + em > sh * 60 + sm
    },
    { message: 'End time must be after start time', path: ['end_time'] }
  )

export type ManualEntryInput = z.infer<typeof manualEntrySchema>

// ─── Site diary ──────────────────────────────────────────────────────────────

export const WEATHER_OPTIONS = [
  'Fine',
  'Overcast',
  'Rain — work affected',
  'Rain — work stopped',
] as const
export type WeatherOption = (typeof WEATHER_OPTIONS)[number]

export const diarySchema = z.object({
  project_id: z.uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
  /** Free text — usually one of WEATHER_OPTIONS with an optional addendum. */
  weather: optionalText.optional(),
  work_performed: z.string().min(1, 'Describe the work performed'),
  delays: optionalText.optional(),
  instructions: optionalText.optional(),
  visitors: optionalText.optional(),
})

export type DiaryInput = z.infer<typeof diarySchema>

export const labourRowSchema = z.object({
  diary_id: z.uuid(),
  user_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  name: z.string().min(1, 'Name is required'),
  trade: optionalText.optional(),
  headcount: z.coerce.number().int().min(1, 'Headcount must be at least 1').max(500),
  hours: z.coerce.number().min(0).max(24, 'Hours cannot exceed 24'),
})

export type LabourRowInput = z.infer<typeof labourRowSchema>

export const labourRowUpdateSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  trade: optionalText.optional(),
  headcount: z.coerce.number().int().min(1).max(500).optional(),
  hours: z.coerce.number().min(0).max(24).optional(),
})

export type LabourRowUpdateInput = z.infer<typeof labourRowUpdateSchema>

export const PLANT_STATUSES = ['working', 'idle', 'down'] as const
export type PlantStatus = (typeof PLANT_STATUSES)[number]

export const plantRowSchema = z.object({
  diary_id: z.uuid(),
  plant_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  name: z.string().min(1, 'Name is required'),
  status: z.enum(PLANT_STATUSES),
  hours: z.coerce.number().min(0).max(24, 'Hours cannot exceed 24'),
})

export type PlantRowInput = z.infer<typeof plantRowSchema>

// ─── SWMS ────────────────────────────────────────────────────────────────────

export const RISK_LEVELS = ['H', 'M', 'L'] as const
export type RiskLevel = (typeof RISK_LEVELS)[number]

export const RISK_LEVEL_LABELS: Record<RiskLevel, string> = {
  H: 'High',
  M: 'Medium',
  L: 'Low',
}

/** Legacy flat hazard row (pre-SWMS-2.0). Kept for reading old body/hazards
 * columns — migration 0030 maps these into structured steps (src/lib/swms.ts,
 * which also holds the template/instance schemas that replaced the old
 * swmsTemplateSchema / swmsInstanceCreateSchema). */
export const swmsHazardSchema = z.object({
  task: z.string().min(1, 'Task is required'),
  hazards: z.string().min(1, 'Hazards are required'),
  risk: z.enum(RISK_LEVELS),
  controls: z.string().min(1, 'Controls are required'),
  residual_risk: z.enum(RISK_LEVELS),
})

export type SwmsHazard = z.infer<typeof swmsHazardSchema>

export const swmsSignSchema = z.object({
  instance_id: z.uuid(),
  name: z.string().min(1, 'Name is required'),
  /** The instance version the worker actually VIEWED and is attesting to.
   * signSwms compares this against the current instance.version (compare-and-set)
   * and rejects if the SWMS was revised between view and sign. */
  version: z.coerce.number().int(),
  /** PNG data URL exported from the signature pad. Char cap mirrors
   * formSignonSchema / the swms_signatures_signature_data DB check. */
  signature: z
    .string()
    .startsWith('data:image/png;base64,', 'Signature must be a PNG image')
    .max(140000, 'Signature image is too large'),
})

export type SwmsSignInput = z.infer<typeof swmsSignSchema>

// ─── Assignments ─────────────────────────────────────────────────────────────

export const assignmentSchema = z.object({
  user_id: z.uuid('Pick a person'),
  date: z.string().min(1, 'Date is required'),
  job_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  project_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  note: optionalText.optional(),
  /** Optional: create rows for every Mon–Sun day in range (capped 14 days, skip dupes). */
  repeat_until: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null))
    .optional(),
}).refine(
  (d) => d.job_id !== null || d.project_id !== null,
  'Assign to a job or project'
)

export type AssignmentInput = z.infer<typeof assignmentSchema>

export const assignmentUpdateSchema = z.object({
  date: z.string().min(1, 'Date is required').optional(),
  job_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  project_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  note: optionalText.optional(),
})

export type AssignmentUpdateInput = z.infer<typeof assignmentUpdateSchema>

// ─── Docket / cost-from-docket ────────────────────────────────────────────────

/** Validates docket metadata stored in attachment.meta. */
export const docketMetaSchema = z.object({
  supplier: z.string().min(1, 'Supplier is required'),
  docket_no: z.string().min(1, 'Docket number is required'),
  docket_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (YYYY-MM-DD)'),
  /** Set after a cost row is created from this docket. */
  cost_id: z.string().uuid().optional().nullable(),
})

export type DocketMeta = z.infer<typeof docketMetaSchema>

export const costFromDocketSchema = z.object({
  attachment_id: z.string().uuid(),
  /** Mirrors costs_parent_type_check — the COSTS row's parent, deliberately
   * narrower than attachments.parent_type. Do not widen. */
  parent_type: z.enum(['job', 'project']),
  parent_id: z.string().uuid(),
  date: z.string().min(1, 'Date is required'),
  description: z.string().min(1, 'Description is required'),
  amount: z.coerce.number().positive('Amount must be positive'),
  cost_code_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
})

export type CostFromDocketInput = z.infer<typeof costFromDocketSchema>

export const packageUpdateSchema = z.object({
  name: z.string().min(1, 'Package name is required').optional(),
  budget_amount: z.coerce.number().min(0).optional(),
  cost_code_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  owner_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  let_by_date: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null))
    .optional(),
  notes: optionalText.optional(),
})

export type PackageUpdateInput = z.infer<typeof packageUpdateSchema>

// ─── Programme (Gantt) ───────────────────────────────────────────────────────

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (YYYY-MM-DD)')

export const programmeTaskSchema = z
  .object({
    project_id: z.uuid(),
    name: z.string().min(1, 'Task name is required'),
    phase: optionalText,
    start_date: isoDate,
    end_date: isoDate,
    progress_pct: z.coerce.number().min(0).max(100).default(0),
  })
  .refine((d) => d.end_date >= d.start_date, {
    message: 'End date must be on or after the start date',
    path: ['end_date'],
  })

export type ProgrammeTaskInput = z.infer<typeof programmeTaskSchema>

export const programmeTaskUpdateSchema = z
  .object({
    name: z.string().min(1, 'Task name is required').optional(),
    phase: optionalText.optional(),
    start_date: isoDate.optional(),
    end_date: isoDate.optional(),
    progress_pct: z.coerce.number().min(0).max(100).optional(),
  })
  .refine(
    (d) => !d.start_date || !d.end_date || d.end_date >= d.start_date,
    { message: 'End date must be on or after the start date', path: ['end_date'] }
  )

export type ProgrammeTaskUpdateInput = z.infer<typeof programmeTaskUpdateSchema>

export const programmePredecessorsSchema = z.object({
  task_id: z.uuid(),
  project_id: z.uuid(),
  predecessor_ids: z.array(z.uuid()).max(50),
})

export type ProgrammePredecessorsInput = z.infer<typeof programmePredecessorsSchema>

// ─── WHS form templates ──────────────────────────────────────────────────────

export const FORM_TEMPLATE_KINDS = [
  'prestart',
  'prestart_meeting',
  'take5',
  'toolbox',
  'induction',
  'incident',
  'custom',
  'audit',
] as const
export type FormTemplateKind = (typeof FORM_TEMPLATE_KINDS)[number]

export const FORM_FIELD_TYPES = [
  'text',
  'textarea',
  'number',
  'select',
  'checkbox',
  'date',
  'time',
  'photo',
  'signature',
  'rating',
] as const
export type FormFieldType = (typeof FORM_FIELD_TYPES)[number]

const slugRegex = /^[a-z0-9_]+$/

export const formFieldSchema = z.object({
  key: z
    .string()
    .min(1, 'Key is required')
    .regex(slugRegex, 'Key must be lowercase letters, numbers and underscores only'),
  label: z.string().min(1, 'Label is required'),
  type: z.enum(FORM_FIELD_TYPES),
  options: z.array(z.string()).default([]),
  required: z.boolean().default(false),
})

export type FormField = z.infer<typeof formFieldSchema>

export const formTemplateSchema = z
  .object({
    id: z.string().uuid().optional(),
    kind: z.enum(FORM_TEMPLATE_KINDS),
    name: z.string().min(1, 'Name is required'),
    description: optionalText,
    schema: z
      .array(formFieldSchema)
      .min(1, 'Add at least one field')
      .refine(
        (fields) => {
          const keys = fields.map((f) => f.key)
          return keys.length === new Set(keys).size
        },
        'Field keys must be unique'
      ),
    requires_signon: z.boolean().default(false),
    active: z.boolean().default(true),
  })

export type FormTemplateInput = z.infer<typeof formTemplateSchema>

// ─── Form submissions (field) ────────────────────────────────────────────────

/**
 * Envelope for a dynamic form submission. The jsonb `data` payload is
 * validated separately against the template schema via
 * validateSubmissionData() in src/lib/form-validate.ts.
 */
export const formSubmissionSchema = z
  .object({
    template_id: z.uuid(),
    project_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    job_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    plant_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    data: z.record(z.string(), z.unknown()).default({}),
    /** Optional id of an earlier submission this one amends (audit chain). */
    amends: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
  })
  .refine(
    (d) => d.project_id !== null || d.job_id !== null,
    'Pick a project or job'
  )

export type FormSubmissionInput = z.infer<typeof formSubmissionSchema>

export const formSignonSchema = z.object({
  submission_id: z.uuid(),
  name: z.string().min(1, 'Name is required'),
  company: optionalText.optional(),
  /** PNG data URL exported from the signature pad. */
  signature: z
    .string()
    .startsWith('data:image/png;base64,', 'Signature must be a PNG image')
    .max(140000, 'Signature image is too large'),
  /** true = the signed-in user signing for themselves; false = pass-the-phone. */
  self: z.boolean(),
})

export type FormSignonInput = z.infer<typeof formSignonSchema>

// ─── Incidents ───────────────────────────────────────────────────────────────

export const INCIDENT_TYPES = [
  'injury',
  'near_miss',
  'property',
  'environmental',
] as const
export type IncidentType = (typeof INCIDENT_TYPES)[number]

export const INCIDENT_TYPE_LABELS: Record<IncidentType, string> = {
  injury: 'Injury',
  near_miss: 'Near miss',
  property: 'Property damage',
  environmental: 'Environmental',
}

export const INCIDENT_STATUSES = ['open', 'investigating', 'closed'] as const
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number]

export const incidentCreateSchema = z
  .object({
    project_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    job_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    type: z.enum(INCIDENT_TYPES),
    severity: z.coerce.number().int().min(1).max(5),
    /** datetime-local value: YYYY-MM-DDTHH:MM */
    occurred_at: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, 'When it happened is required'),
    location: optionalText,
    description: z.string().min(1, 'Describe what happened'),
    immediate_action: optionalText,
    /** UUID of the reporting profile. */
    reported_by: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
  })
  .refine(
    (d) => d.project_id !== null || d.job_id !== null,
    'Pick a project or job'
  )

export type IncidentCreateInput = z.infer<typeof incidentCreateSchema>

export const incidentUpdateSchema = z.object({
  type: z.enum(INCIDENT_TYPES).optional(),
  severity: z.coerce.number().int().min(1).max(5).optional(),
  occurred_at: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, 'When it happened is required')
    .optional(),
  location: optionalText.optional(),
  description: z.string().min(1, 'Describe what happened').optional(),
  immediate_action: optionalText.optional(),
  reported_by: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  project_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  job_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
})

export type IncidentUpdateInput = z.infer<typeof incidentUpdateSchema>

export const incidentStatusSchema = z.object({
  status: z.enum(INCIDENT_STATUSES),
})

export type IncidentStatusInput = z.infer<typeof incidentStatusSchema>

// ─── Corrective actions ───────────────────────────────────────────────────────

export const correctiveActionSchema = z.object({
  incident_id: z.uuid(),
  description: z.string().min(1, 'Description is required'),
  /** UUID of assigned profile (optional). */
  assigned_to: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  due_date: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null)),
})

export type CorrectiveActionInput = z.infer<typeof correctiveActionSchema>

export const correctiveActionUpdateSchema = z.object({
  description: z.string().min(1, 'Description is required').optional(),
  assigned_to: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  due_date: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null))
    .optional(),
})

// ─── NCR / CAPA register (ISO 9001/14001 §10.2) ──────────────────────────────

export const NCR_SOURCES = [
  'quality',
  'environmental',
  'customer_complaint',
  'audit_finding',
  'supplier',
  'safety',
  'legal_compliance',
  'itp',
  'other',
] as const
export type NcrSource = (typeof NCR_SOURCES)[number]

export const NCR_SOURCE_LABELS: Record<NcrSource, string> = {
  quality: 'Quality',
  environmental: 'Environmental',
  customer_complaint: 'Customer complaint',
  audit_finding: 'Audit finding',
  supplier: 'Supplier',
  safety: 'Safety',
  legal_compliance: 'Legal compliance',
  itp: 'ITP / Lot',
  other: 'Other',
}

// Lifecycle, in order. The verification gate sits between 'actions' and
// 'verified'; 'closed' is reachable only from 'verified' (enforced in the
// server action, never bypassable from the client).
export const NCR_STATUSES = [
  'open',
  'investigating',
  'actions',
  'verified',
  'closed',
] as const
export type NcrStatus = (typeof NCR_STATUSES)[number]

// SMS-R-08 classification, stored as written.
export const NCR_CLASSIFICATIONS = ['Major', 'Minor', 'OFI'] as const
export type NcrClassification = (typeof NCR_CLASSIFICATIONS)[number]

/** The 1–5 severity a classification stands for when none is picked at raise. */
export const NCR_CLASSIFICATION_SEVERITY: Record<NcrClassification, number> = {
  Major: 4,
  Minor: 2,
  OFI: 1,
}

/**
 * Office-side raise: a fuller form than the field report. Severity is required
 * by the table but may be left blank when a classification is chosen — it then
 * follows NCR_CLASSIFICATION_SEVERITY.
 */
export const ncrCreateSchema = z
  .object({
    source: z.enum(NCR_SOURCES),
    source_detail: optionalText,
    classification: z
      .enum(NCR_CLASSIFICATIONS, { error: 'Classification must be Major, Minor or OFI' })
      .nullish()
      .transform((v) => v ?? null),
    category: optionalText,
    severity: z.coerce.number().int().min(1).max(5).nullish(),
    title: z.string().min(1, 'Title is required'),
    description: z.string().min(1, 'Describe the nonconformance'),
    immediate_action: optionalText,
    assigned_to_text: optionalText,
    due_date: z
      .string()
      .nullish()
      .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null)),
    project_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    job_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    vendor_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    incident_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    occurred_on: z
      .string()
      .nullish()
      .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null)),
  })
  .transform((d, ctx) => {
    const severity =
      d.severity ?? (d.classification ? NCR_CLASSIFICATION_SEVERITY[d.classification] : null)
    if (severity == null) {
      ctx.addIssue({
        code: 'custom',
        message: 'Choose a classification or a severity',
        path: ['severity'],
      })
      return z.NEVER
    }
    return { ...d, severity }
  })

export type NcrCreateInput = z.infer<typeof ncrCreateSchema>

/** Field-side raise (report-only): phone-simple, no CAPA/management fields. */
export const ncrFieldRaiseSchema = z.object({
  source: z.enum(['quality', 'environmental', 'safety', 'other'] as const),
  title: z.string().min(1, 'Title is required'),
  description: z.string().min(1, 'Describe the problem'),
  project_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
})

export type NcrFieldRaiseInput = z.infer<typeof ncrFieldRaiseSchema>

/**
 * Edit while not closed. Includes root_cause (captured during investigation)
 * and implemented (SMS-R-08: date and what was done).
 */
export const ncrUpdateSchema = z.object({
  source: z.enum(NCR_SOURCES).optional(),
  source_detail: optionalText.optional(),
  classification: z
    .enum(NCR_CLASSIFICATIONS, { error: 'Classification must be Major, Minor or OFI' })
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  category: optionalText.optional(),
  severity: z.coerce.number().int().min(1).max(5).optional(),
  title: z.string().min(1, 'Title is required').optional(),
  description: z.string().min(1, 'Describe the nonconformance').optional(),
  immediate_action: optionalText.optional(),
  root_cause: optionalText.optional(),
  assigned_to_text: optionalText.optional(),
  due_date: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null))
    .optional(),
  implemented: optionalText.optional(),
  project_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  job_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  vendor_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  occurred_on: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null))
    .optional(),
})

export type NcrUpdateInput = z.infer<typeof ncrUpdateSchema>

/**
 * Status transition. Moving to 'verified' requires verification_notes (the
 * verification-of-effectiveness evidence). The forward chain and the close gate
 * are enforced in the server action.
 */
export const ncrStatusSchema = z
  .object({
    status: z.enum(NCR_STATUSES),
    verification_notes: optionalText.optional(),
  })
  .refine(
    (d) => d.status !== 'verified' || Boolean(d.verification_notes),
    {
      message: 'Verification notes are required to verify effectiveness',
      path: ['verification_notes'],
    }
  )

export type NcrStatusInput = z.infer<typeof ncrStatusSchema>

export const CAPA_KINDS = ['corrective', 'preventive'] as const
export type CapaKind = (typeof CAPA_KINDS)[number]

export const CAPA_KIND_LABELS: Record<CapaKind, string> = {
  corrective: 'Corrective',
  preventive: 'Preventive',
}

export const capaActionSchema = z.object({
  ncr_id: z.uuid(),
  kind: z.enum(CAPA_KINDS),
  description: z.string().min(1, 'Description is required'),
  assigned_to: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  due_date: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null)),
})

export type CapaActionInput = z.infer<typeof capaActionSchema>

export const capaActionUpdateSchema = z.object({
  kind: z.enum(CAPA_KINDS).optional(),
  description: z.string().min(1, 'Description is required').optional(),
  assigned_to: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  due_date: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null))
    .optional(),
})

export type CapaActionUpdateInput = z.infer<typeof capaActionUpdateSchema>

// ─── Hold points ─────────────────────────────────────────────────────────────

export const holdPointSchema = z.object({
  id: z.uuid().optional(),
  project_id: z.uuid(),
  task_id: z.uuid(),
  title: z.string().min(1, 'Title is required'),
  required_by: z.string().min(1, 'Required by is required').default('Superintendent'),
  date: isoDate,
  notes: optionalText,
})

export type HoldPointInput = z.infer<typeof holdPointSchema>

export const holdPointReleaseSchema = z.object({
  released_by: z.string().min(1, 'Released by is required'),
  release_ref: optionalText,
})

export type HoldPointReleaseInput = z.infer<typeof holdPointReleaseSchema>

// ─── Subbie SWMS ─────────────────────────────────────────────────────────────

export const SUBBIE_SWMS_STATUSES = [
  'submitted',
  'under_review',
  'accepted',
  'rejected',
] as const
export type SubbieSwmsStatus = (typeof SUBBIE_SWMS_STATUSES)[number]

export const SUBBIE_SWMS_STATUS_LABELS: Record<SubbieSwmsStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under review',
  accepted: 'Accepted',
  rejected: 'Rejected',
}

/** Review transition for a subbie SWMS row (notes required when rejecting). */
export const subbieSwmsStatusSchema = z
  .object({
    status: z.enum(['under_review', 'accepted', 'rejected'] as const),
    notes: optionalText,
    /** Optional vendor match, stored on accept. */
    vendor_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
  })
  .refine(
    (v) => v.status !== 'rejected' || Boolean(v.notes),
    'Notes are required when rejecting'
  )

export type SubbieSwmsStatusInput = z.infer<typeof subbieSwmsStatusSchema>

// ─── Controlled document register (ISO 9001 §7.5) ────────────────────────────

export const DOC_CATEGORIES = [
  'policy',
  'procedure',
  'work_instruction',
  'form',
  'register',
  'plan',
  'sds',
  'external',
  'other',
] as const
export type DocCategory = (typeof DOC_CATEGORIES)[number]

export const DOC_CATEGORY_LABELS: Record<DocCategory, string> = {
  policy: 'Policy',
  procedure: 'Procedure',
  work_instruction: 'Work Instruction',
  form: 'Form',
  register: 'Register',
  plan: 'Plan',
  sds: 'SDS',
  external: 'External',
  other: 'Other',
}

/** IMS revisions are whole numbers from 0, written 'Rev 2' (SMS-02); no lettered revisions. */
const docRevision = z
  .string()
  .transform((v) => v.trim().replace(/\s+/g, ' '))
  .pipe(z.string().regex(/^Rev (0|[1-9]\d*)$/, 'Write the revision as Rev 0, Rev 1, Rev 2 … (SMS-02)'))

export const DOC_SYSTEMS = ['qms', 'ems', 'ohs', 'integrated'] as const
export type DocSystem = (typeof DOC_SYSTEMS)[number]

export const DOC_SYSTEM_LABELS: Record<DocSystem, string> = {
  qms: 'QMS',
  ems: 'EMS',
  ohs: 'OHS',
  integrated: 'Integrated',
}

// Approval lifecycle, in order. The status stepper renders this sequence;
// 'superseded'/'archived' are terminal off-ramps shown separately.
export const DOC_STATUSES = [
  'draft',
  'in_review',
  'approved',
  'issued',
  'superseded',
  'archived',
] as const
export type DocStatus = (typeof DOC_STATUSES)[number]

/** The forward approval steps a document moves through to become live. */
export const DOC_LIFECYCLE: DocStatus[] = ['draft', 'in_review', 'approved', 'issued']

/**
 * New document (or new version) in the controlled register. A draft may be
 * created with no file yet (file_path/filename null); the issue action guards
 * against issuing without a file. The file, when present, is uploaded by the
 * browser client to attachments/documents/ first; this validates the row the
 * server action records afterwards. When supersedes_id is set the new row starts
 * in 'draft' and the old row stays in force until the new one is issued.
 */
export const documentSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  category: z.enum(DOC_CATEGORIES),
  system: z.enum(DOC_SYSTEMS),
  doc_number: optionalText,
  version: docRevision,
  file_path: z
    .string()
    .regex(/^documents\//, 'Invalid file path')
    .refine((v) => !v.includes('..'), 'Invalid file path')
    .nullish()
    .transform((v) => v ?? null),
  filename: optionalText,
  content_type: optionalText,
  size: z.coerce
    .number()
    .int()
    .positive()
    .nullish()
    .transform((v) => v ?? null),
  review_due: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null)),
  notes: optionalText,
  supersedes_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
})

export type DocumentInput = z.infer<typeof documentSchema>

/** Metadata-only edit of an existing register document (no file change). */
export const documentUpdateSchema = z.object({
  title: z.string().min(1, 'Title is required').optional(),
  category: z.enum(DOC_CATEGORIES).optional(),
  system: z.enum(DOC_SYSTEMS).optional(),
  doc_number: optionalText.optional(),
  version: docRevision.optional(),
  review_due: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null))
    .optional(),
  notes: optionalText.optional(),
})

/**
 * Records — completed forms, minutes, audit reports, certificates, insurance —
 * share the documents table as category 'record' but are filed, not controlled:
 * no revision, no approval workflow, never edited after filing (SMS-02 rule 4).
 * They stay out of DOC_CATEGORIES so the controlled register never offers them.
 */
export const RECORD_CATEGORY = 'record'

/** The sub-folders of 6. Records in the ECR IMS Rev 1 folder. */
export const RECORD_FOLDERS = [
  'Management review',
  'Internal audit',
  'Corrective actions',
  'Certification body',
  'Inductions',
  'Position descriptions',
  'Competency',
  'Insurance',
  'Compliance',
  'Other',
] as const
export type RecordFolder = (typeof RECORD_FOLDERS)[number]

export const recordSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  reference: optionalText,
  folder: z.enum(RECORD_FOLDERS),
  dated: isoDate,
  file_path: z
    .string()
    .regex(/^documents\//, 'Invalid file path')
    .refine((v) => !v.includes('..'), 'Invalid file path'),
  filename: z.string().min(1, 'File is required'),
  content_type: optionalText,
  size: z.coerce
    .number()
    .int()
    .positive()
    .nullish()
    .transform((v) => v ?? null),
})

// ─── Internal audit programme (ISO 9001/14001/45001 §9.2) ────────────────────

export const AUDIT_STANDARDS = ['9001', '14001', '45001'] as const
export type AuditStandard = (typeof AUDIT_STANDARDS)[number]

export const AUDIT_STANDARD_LABELS: Record<AuditStandard, string> = {
  '9001': 'ISO 9001',
  '14001': 'ISO 14001',
  '45001': 'ISO 45001',
}

export const AUDIT_PROGRAMME_STATUSES = ['draft', 'active', 'closed'] as const
export type AuditProgrammeStatus = (typeof AUDIT_PROGRAMME_STATUSES)[number]

// Lifecycle, in order. 'complete' requires a conducted checklist; 'closed'
// requires no open findings — both enforced in the server action.
export const AUDIT_STATUSES = [
  'planned',
  'in_progress',
  'complete',
  'closed',
] as const
export type AuditStatus = (typeof AUDIT_STATUSES)[number]

export const AUDIT_STATUS_LABELS: Record<AuditStatus, string> = {
  planned: 'Planned',
  in_progress: 'In progress',
  complete: 'Complete',
  closed: 'Closed',
}

export const FINDING_CLASSIFICATIONS = [
  'observation',
  'minor_nc',
  'major_nc',
  'opportunity',
] as const
export type FindingClassification = (typeof FINDING_CLASSIFICATIONS)[number]

export const FINDING_CLASSIFICATION_LABELS: Record<FindingClassification, string> = {
  observation: 'Observation',
  minor_nc: 'Minor NC',
  major_nc: 'Major NC',
  opportunity: 'Opportunity',
}

export const auditProgrammeSchema = z.object({
  year: z.string().min(1, 'Year is required'),
  title: z.string().min(1, 'Title is required'),
  notes: optionalText,
})

export type AuditProgrammeInput = z.infer<typeof auditProgrammeSchema>

export const auditCreateSchema = z.object({
  programme_id: z.uuid('Pick a programme'),
  area_id: z.uuid('Pick an area'),
  standards: z
    .array(z.enum(AUDIT_STANDARDS))
    .min(1, 'Pick at least one standard'),
  auditor_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  auditee: optionalText,
  planned_date: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null)),
  checklist_template_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
})

export type AuditCreateInput = z.infer<typeof auditCreateSchema>

/** Edit while not closed. Summary is captured at close-out. */
export const auditUpdateSchema = z.object({
  area_id: z.uuid().optional(),
  standards: z
    .array(z.enum(AUDIT_STANDARDS))
    .min(1, 'Pick at least one standard')
    .optional(),
  auditor_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  auditee: optionalText.optional(),
  planned_date: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v?.trim() ?? null))
    .optional(),
  checklist_template_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  summary: optionalText.optional(),
})

export type AuditUpdateInput = z.infer<typeof auditUpdateSchema>

export const auditStatusSchema = z.object({
  status: z.enum(AUDIT_STATUSES),
})

export type AuditStatusInput = z.infer<typeof auditStatusSchema>

/** Conduct the checklist: dynamic data validated against the template schema. */
export const auditChecklistSchema = z.object({
  audit_id: z.uuid(),
  data: z.record(z.string(), z.unknown()).default({}),
})

export type AuditChecklistInput = z.infer<typeof auditChecklistSchema>

export const findingCreateSchema = z.object({
  audit_id: z.uuid(),
  classification: z.enum(FINDING_CLASSIFICATIONS),
  description: z.string().min(1, 'Describe the finding'),
  clause_ref: optionalText,
})

export type FindingCreateInput = z.infer<typeof findingCreateSchema>

export const findingUpdateSchema = z.object({
  classification: z.enum(FINDING_CLASSIFICATIONS).optional(),
  description: z.string().min(1, 'Describe the finding').optional(),
  clause_ref: optionalText.optional(),
})

export type FindingUpdateInput = z.infer<typeof findingUpdateSchema>

/** Raise an NCR from a finding — prefilled create, source 'audit_finding'. */
export const findingRaiseNcrSchema = z.object({
  finding_id: z.uuid(),
  severity: z.coerce.number().int().min(1).max(5),
  title: z.string().min(1, 'Title is required'),
  description: z.string().min(1, 'Describe the nonconformance'),
  category: optionalText,
})

export type FindingRaiseNcrInput = z.infer<typeof findingRaiseNcrSchema>

// ─── Training & competency register (ISO 7.2) ─────────────────────────────────

export const COMPETENCY_CATEGORIES = [
  'licence',
  'ticket',
  'voc',
  'induction',
  'course',
  'medical',
] as const
export type CompetencyCategory = (typeof COMPETENCY_CATEGORIES)[number]

export const COMPETENCY_CATEGORY_LABELS: Record<CompetencyCategory, string> = {
  licence: 'Licence',
  ticket: 'Ticket',
  voc: 'VOC',
  induction: 'Induction',
  course: 'Course',
  medical: 'Medical',
}

/** Roles used for role→required-competency mapping (mirrors profiles.role). */
export const WORKER_ROLES = ['field', 'supervisor', 'office', 'admin'] as const
export type WorkerRole = (typeof WORKER_ROLES)[number]

export const WORKER_ROLE_LABELS: Record<WorkerRole, string> = {
  field: 'Field',
  supervisor: 'Supervisor',
  office: 'Office',
  admin: 'Admin',
}

/** Worker (staff-linked or standalone subbie individual). */
export const workerSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().min(1, 'Name is required'),
  company: optionalText, // null = direct employee
  role: z.enum(WORKER_ROLES),
  active: z.boolean().default(true),
})

export type WorkerInput = z.infer<typeof workerSchema>

export const competencyTypeSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().min(1, 'Name is required'),
  category: z.enum(COMPETENCY_CATEGORIES),
  validity_months: z.coerce
    .number()
    .int()
    .positive('Validity must be a positive number of months')
    .nullish()
    .transform((v) => v ?? null),
  active: z.boolean().default(true),
})

export type CompetencyTypeInput = z.infer<typeof competencyTypeSchema>

/**
 * New competency record. Evidence, when present, is uploaded by the browser
 * to attachments/competency/ first (documents-register pattern); this
 * validates the row the server action records afterwards. The action also
 * auto-supersedes any previous non-superseded record of the same
 * (worker, type) — the de-dup rule.
 */
export const competencyRecordSchema = z
  .object({
    worker_id: z.uuid('Pick a worker'),
    competency_type_id: z.uuid('Pick a competency type'),
    issuer: optionalText,
    reference_no: optionalText,
    issue_date: isoDate,
    expiry_date: isoDate
      .nullish()
      .transform((v) => (v?.trim() === '' ? null : v ?? null)),
    evidence_path: z
      .string()
      .regex(/^competency\//, 'Invalid evidence path')
      .refine((v) => !v.includes('..'), 'Invalid evidence path')
      .nullish()
      .transform((v) => v ?? null),
    evidence_filename: optionalText,
  })
  .refine(
    (d) => d.expiry_date === null || d.expiry_date >= d.issue_date,
    'Expiry cannot be before the issue date'
  )

export type CompetencyRecordInput = z.infer<typeof competencyRecordSchema>

export const roleRequirementSchema = z.object({
  id: z.uuid().optional(),
  role: z.enum(WORKER_ROLES),
  competency_type_id: z.uuid('Pick a competency type'),
  is_mandatory: z.boolean().default(true),
})

export type RoleRequirementInput = z.infer<typeof roleRequirementSchema>

export type DocumentUpdateInput = z.infer<typeof documentUpdateSchema>

// ─── Risk & Opportunity register (ISO 9001/14001/45001 §6.1) ─────────────────
// The 5×5 rating bands live in src/lib/risk.ts (mirroring the DB fn) — NOT here.

export const RISK_KINDS = ['risk', 'opportunity'] as const
export type RiskKind = (typeof RISK_KINDS)[number]

export const RISK_KIND_LABELS: Record<RiskKind, string> = {
  risk: 'Risk',
  opportunity: 'Opportunity',
}

export const RISK_SOURCES = [
  'context_analysis',
  'interested_party',
  'legal',
  'incident',
  'audit',
  'process',
  'project',
  'other',
] as const
export type RiskSource = (typeof RISK_SOURCES)[number]

export const RISK_SOURCE_LABELS: Record<RiskSource, string> = {
  context_analysis: 'Context analysis',
  interested_party: 'Interested party',
  legal: 'Legal / compliance',
  incident: 'Incident',
  audit: 'Audit',
  process: 'Process',
  project: 'Project',
  other: 'Other',
}

export const RISK_DOMAINS = ['quality', 'environmental', 'ohs', 'multi'] as const
export type RiskDomain = (typeof RISK_DOMAINS)[number]

export const RISK_DOMAIN_LABELS: Record<RiskDomain, string> = {
  quality: 'Quality (9001)',
  environmental: 'Environmental (14001)',
  ohs: 'OHS (45001)',
  multi: 'Multi-standard',
}

export const RISK_STATUSES = ['open', 'treating', 'accepted', 'closed'] as const
export type RiskStatus = (typeof RISK_STATUSES)[number]

export const RISK_STATUS_LABELS: Record<RiskStatus, string> = {
  open: 'Open',
  treating: 'Treating',
  accepted: 'Accepted',
  closed: 'Closed',
}

/** Seeded starter category list (risk_items.category is free text in the DB —
 *  this const is the curated pick list, matching the migration 0022 seed). */
export const RISK_CATEGORIES = [
  'Strategic',
  'People',
  'Subcontractor',
  'Environmental',
  'Safety',
  'Financial',
  'Compliance',
  'Project Delivery',
] as const

const score1to5 = z.coerce.number().int().min(1).max(5)

/** Optional residual score field: '' / null → null, else 1–5. */
const residualScore = z
  .union([score1to5, z.literal('').transform(() => null), z.null(), z.undefined()])
  .transform((v) => v ?? null)

export const riskItemCreateSchema = z
  .object({
    kind: z.enum(RISK_KINDS),
    title: z.string().min(1, 'Title is required'),
    context: optionalText,
    source: z.enum(RISK_SOURCES),
    iso_domain: z.enum(RISK_DOMAINS),
    project_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    category: optionalText,
    existing_controls: optionalText,
    likelihood: score1to5,
    consequence: score1to5,
    residual_likelihood: residualScore,
    residual_consequence: residualScore,
    owner_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    review_date: isoDate
      .nullish()
      .transform((v) => (v?.trim() === '' ? null : v ?? null)),
  })
  .refine(
    (d) => (d.residual_likelihood == null) === (d.residual_consequence == null),
    'Score both residual likelihood and consequence, or neither'
  )

export type RiskItemCreateInput = z.infer<typeof riskItemCreateSchema>

export const riskItemUpdateSchema = z
  .object({
    kind: z.enum(RISK_KINDS).optional(),
    title: z.string().min(1, 'Title is required').optional(),
    context: optionalText.optional(),
    source: z.enum(RISK_SOURCES).optional(),
    iso_domain: z.enum(RISK_DOMAINS).optional(),
    project_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null)
      .optional(),
    category: optionalText.optional(),
    existing_controls: optionalText.optional(),
    likelihood: score1to5.optional(),
    consequence: score1to5.optional(),
    residual_likelihood: residualScore.optional(),
    residual_consequence: residualScore.optional(),
    owner_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null)
      .optional(),
    review_date: isoDate
      .nullish()
      .transform((v) => (v?.trim() === '' ? null : v ?? null))
      .optional(),
  })
  .refine(
    (d) =>
      (d.residual_likelihood === undefined &&
        d.residual_consequence === undefined) ||
      (d.residual_likelihood == null) === (d.residual_consequence == null),
    'Score both residual likelihood and consequence, or neither'
  )

export type RiskItemUpdateInput = z.infer<typeof riskItemUpdateSchema>

/** Status transition — the close gates live in src/lib/risk.ts + the action. */
export const riskStatusSchema = z.object({
  status: z.enum(RISK_STATUSES),
})

export type RiskStatusInput = z.infer<typeof riskStatusSchema>

export const riskTreatmentSchema = z.object({
  risk_item_id: z.uuid(),
  description: z.string().min(1, 'Description is required'),
  assigned_to: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  due_date: isoDate
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v ?? null)),
})

export type RiskTreatmentInput = z.infer<typeof riskTreatmentSchema>

export const riskTreatmentUpdateSchema = z.object({
  description: z.string().min(1, 'Description is required').optional(),
  assigned_to: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  due_date: isoDate
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v ?? null))
    .optional(),
})

export type RiskTreatmentUpdateInput = z.infer<typeof riskTreatmentUpdateSchema>

// ─── Objectives & KPIs (ISO 9001/14001/45001 §6.2 / §9.1) ────────────────────
// Period/traffic-light logic lives in src/lib/objectives.ts; the auto-metric
// compute registry in src/lib/kpi-metrics.ts (server-only). Objectives share
// the RISK_DOMAINS iso_domain vocabulary.

export const OBJECTIVE_DIRECTIONS = ['at_most', 'at_least'] as const
export type ObjectiveDirection = (typeof OBJECTIVE_DIRECTIONS)[number]

export const OBJECTIVE_DIRECTION_LABELS: Record<ObjectiveDirection, string> = {
  at_most: 'At most (lower is better)',
  at_least: 'At least (higher is better)',
}

export const OBJECTIVE_PERIODS = ['monthly', 'quarterly'] as const
export type ObjectivePeriod = (typeof OBJECTIVE_PERIODS)[number]

export const OBJECTIVE_PERIOD_LABELS: Record<ObjectivePeriod, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
}

export const OBJECTIVE_SOURCES = ['manual', 'auto'] as const
export type ObjectiveSource = (typeof OBJECTIVE_SOURCES)[number]

export const OBJECTIVE_SOURCE_LABELS: Record<ObjectiveSource, string> = {
  manual: 'Manual entry',
  auto: 'Auto-derived',
}

export const OBJECTIVE_STATUSES = ['active', 'achieved', 'retired'] as const
export type ObjectiveStatus = (typeof OBJECTIVE_STATUSES)[number]

export const OBJECTIVE_STATUS_LABELS: Record<ObjectiveStatus, string> = {
  active: 'Active',
  achieved: 'Achieved',
  retired: 'Retired',
}

const monthKey = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Invalid month (YYYY-MM)')

const anyPeriodKey = z
  .string()
  .regex(
    /^\d{4}-((0[1-9]|1[0-2])|Q[1-4])$/,
    'Invalid period key (YYYY-MM or YYYY-Qn)'
  )

/**
 * New objective. One source per objective: auto requires an auto_metric_key
 * (validated against the registry keys in the server action); manual forbids
 * one. Mirrors the DB CHECK.
 */
export const objectiveCreateSchema = z
  .object({
    title: z.string().min(1, 'Title is required'),
    description: optionalText,
    iso_domain: z.enum(RISK_DOMAINS),
    metric_name: z.string().min(1, 'Metric name is required'),
    unit: z.string().min(1, 'Unit is required'),
    target_value: z.coerce.number(),
    direction: z.enum(OBJECTIVE_DIRECTIONS),
    period: z.enum(OBJECTIVE_PERIODS),
    source: z.enum(OBJECTIVE_SOURCES),
    auto_metric_key: optionalText,
    owner_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
  })
  .refine((d) => (d.source === 'auto') === (d.auto_metric_key !== null), {
    message: 'Auto objectives need a metric; manual objectives must not set one',
    path: ['auto_metric_key'],
  })

export type ObjectiveCreateInput = z.infer<typeof objectiveCreateSchema>

/**
 * Edit while active. Source/metric/period are FIXED after creation — changing
 * how a KPI is measured mid-history would silently reinterpret every stored
 * period value; retire the objective and raise a new one instead.
 */
export const objectiveUpdateSchema = z.object({
  title: z.string().min(1, 'Title is required').optional(),
  description: optionalText.optional(),
  iso_domain: z.enum(RISK_DOMAINS).optional(),
  metric_name: z.string().min(1, 'Metric name is required').optional(),
  unit: z.string().min(1, 'Unit is required').optional(),
  target_value: z.coerce.number().optional(),
  direction: z.enum(OBJECTIVE_DIRECTIONS).optional(),
  owner_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
})

export type ObjectiveUpdateInput = z.infer<typeof objectiveUpdateSchema>

export const objectiveStatusSchema = z.object({
  status: z.enum(OBJECTIVE_STATUSES),
})

export type ObjectiveStatusInput = z.infer<typeof objectiveStatusSchema>

/**
 * Manual KPI value for a period (manual objectives only — guarded in the
 * server action AND by the kpi_values entry-guard DB trigger). The period must
 * be current or elapsed, never future (checked in the action against AU today).
 */
export const kpiManualValueSchema = z.object({
  objective_id: z.uuid(),
  period_key: anyPeriodKey,
  value: z.coerce.number(),
  note: optionalText,
})

export type KpiManualValueInput = z.infer<typeof kpiManualValueSchema>

/** Monthly hours-worked entry (LTIFR denominator — payroll figure). */
export const companyHoursSchema = z.object({
  period_key: monthKey,
  hours: z.coerce
    .number()
    .min(0, 'Hours cannot be negative')
    .max(1_000_000, 'Hours look wrong'),
})

export type CompanyHoursInput = z.infer<typeof companyHoursSchema>

export const objectiveActionSchema = z.object({
  objective_id: z.uuid(),
  description: z.string().min(1, 'Description is required'),
  assigned_to: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  due_date: isoDate
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v ?? null)),
})

export type ObjectiveActionInput = z.infer<typeof objectiveActionSchema>

export const objectiveActionUpdateSchema = z.object({
  description: z.string().min(1, 'Description is required').optional(),
  assigned_to: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  due_date: isoDate
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v ?? null))
    .optional(),
})

export type ObjectiveActionUpdateInput = z.infer<typeof objectiveActionUpdateSchema>

// ─── Management Review (ISO 9001/14001/45001 §9.3) ────────────────────────────
// The controlled 9.3.2 input list + close/transition gates live in
// src/lib/mgmt-review.ts; the server-side snapshot engine in
// src/lib/mgmt-review-data.ts. Inputs are addressed by row id — the key set
// is fixed (DB CHECK), so no schema here ever accepts an input_key.

export const MGMT_REVIEW_STATUSES = ['draft', 'in_progress', 'closed'] as const
export type MgmtReviewStatus = (typeof MGMT_REVIEW_STATUSES)[number]

export const MGMT_REVIEW_STATUS_LABELS: Record<MgmtReviewStatus, string> = {
  draft: 'Draft',
  in_progress: 'In Progress',
  closed: 'Closed',
}

export const RAG_STATUSES = ['green', 'amber', 'red'] as const
export type RagStatus = (typeof RAG_STATUSES)[number]

export const RAG_LABELS: Record<RagStatus, string> = {
  green: 'Green — satisfactory',
  amber: 'Amber — monitor',
  red: 'Red — action required',
}

export const mgmtReviewCreateSchema = z.object({
  review_date: isoDate,
  period_covered: optionalText,
  chaired_by: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
})

export type MgmtReviewCreateInput = z.infer<typeof mgmtReviewCreateSchema>

export const mgmtReviewUpdateSchema = z.object({
  review_date: isoDate.optional(),
  period_covered: optionalText.optional(),
  chaired_by: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  general_minutes: optionalText.optional(),
})

export type MgmtReviewUpdateInput = z.infer<typeof mgmtReviewUpdateSchema>

/**
 * Close request. The confirm flag drives the SOFT gate: without it a close
 * with un-reviewed inputs is rejected (listing them); with it the close
 * proceeds. Open output actions never block a close.
 */
export const mgmtReviewCloseSchema = z.object({
  confirm: z.boolean().default(false),
})

export type MgmtReviewCloseInput = z.infer<typeof mgmtReviewCloseSchema>

/** RAG / minute / reviewed flags on one seeded input row. */
export const mgmtReviewInputUpdateSchema = z.object({
  rag: z
    .enum(RAG_STATUSES)
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  minute: optionalText.optional(),
  reviewed: z.boolean().optional(),
})

export type MgmtReviewInputUpdateInput = z.infer<typeof mgmtReviewInputUpdateSchema>

/** An attendee is an internal profile OR an external name (or a named profile
 *  stand-in) — mirrors the DB CHECK. */
export const mgmtReviewAttendeeSchema = z
  .object({
    review_id: z.uuid(),
    profile_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    name: optionalText,
    role_title: optionalText,
  })
  .refine((d) => d.profile_id !== null || d.name !== null, {
    message: 'Pick a team member or enter an external attendee name',
    path: ['name'],
  })

export type MgmtReviewAttendeeInput = z.infer<typeof mgmtReviewAttendeeSchema>

export const mgmtReviewActionSchema = z.object({
  review_id: z.uuid(),
  description: z.string().min(1, 'Description is required'),
  assigned_to: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  due_date: isoDate
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v ?? null)),
})

export type MgmtReviewActionInput = z.infer<typeof mgmtReviewActionSchema>

export const mgmtReviewActionUpdateSchema = z.object({
  description: z.string().min(1, 'Description is required').optional(),
  assigned_to: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  due_date: isoDate
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v ?? null))
    .optional(),
})

export type MgmtReviewActionUpdateInput = z.infer<typeof mgmtReviewActionUpdateSchema>

// ─── Legal & compliance obligations register (ISO 6.1.3 / 9.1.2) ─────────────
// current_compliance is DERIVED by DB trigger from the latest evaluation and
// is deliberately absent from every schema here — the app can never set it.
// Latest-evaluation / next-review helpers live in src/lib/legal.ts.

export const LEGAL_CATEGORIES = [
  'act',
  'regulation',
  'code_of_practice',
  'standard',
  'permit',
  'licence',
  'client_requirement',
  'other',
] as const
export type LegalCategory = (typeof LEGAL_CATEGORIES)[number]

export const LEGAL_CATEGORY_LABELS: Record<LegalCategory, string> = {
  act: 'Act',
  regulation: 'Regulation',
  code_of_practice: 'Code of Practice',
  standard: 'Standard',
  permit: 'Permit',
  licence: 'Licence',
  client_requirement: 'Client requirement',
  other: 'Other',
}

// Single-valued by design (locked decision) — duplicate the obligation per
// state if cross-border work ever needs it.
export const LEGAL_JURISDICTIONS = [
  'commonwealth',
  'qld',
  'nsw',
  'local',
  'other',
] as const
export type LegalJurisdiction = (typeof LEGAL_JURISDICTIONS)[number]

export const LEGAL_JURISDICTION_LABELS: Record<LegalJurisdiction, string> = {
  commonwealth: 'Commonwealth',
  qld: 'Queensland',
  nsw: 'New South Wales',
  local: 'Local government',
  other: 'Other / national',
}

export const COMPLIANCE_STATES = ['compliant', 'gap', 'not_evaluated'] as const
export type ComplianceState = (typeof COMPLIANCE_STATES)[number]

export const COMPLIANCE_STATE_LABELS: Record<ComplianceState, string> = {
  compliant: 'Compliant',
  gap: 'Gap',
  not_evaluated: 'Not evaluated',
}

export const COMPLIANCE_VERDICTS = ['compliant', 'gap'] as const
export type ComplianceVerdict = (typeof COMPLIANCE_VERDICTS)[number]

export const COMPLIANCE_VERDICT_LABELS: Record<ComplianceVerdict, string> = {
  compliant: 'Compliant',
  gap: 'Gap',
}

export const OBLIGATION_STATUSES = ['active', 'retired'] as const
export type ObligationStatus = (typeof OBLIGATION_STATUSES)[number]

export const OBLIGATION_STATUS_LABELS: Record<ObligationStatus, string> = {
  active: 'Active',
  retired: 'Retired',
}

export const legalObligationCreateSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  category: z.enum(LEGAL_CATEGORIES),
  jurisdiction: z.enum(LEGAL_JURISDICTIONS),
  iso_domain: z.enum(RISK_DOMAINS),
  summary: optionalText,
  how_it_applies: optionalText,
  how_we_comply: optionalText,
  controlling_document_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  responsible_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  review_frequency_months: z.coerce.number().int().min(1).max(120).default(12),
  next_review_date: isoDate
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v ?? null)),
})

export type LegalObligationCreateInput = z.infer<typeof legalObligationCreateSchema>

/** Edit while active. next_review_date stays manually adjustable (initial
 *  scheduling); after an evaluation the DB trigger advances it. */
export const legalObligationUpdateSchema = z.object({
  title: z.string().min(1, 'Title is required').optional(),
  category: z.enum(LEGAL_CATEGORIES).optional(),
  jurisdiction: z.enum(LEGAL_JURISDICTIONS).optional(),
  iso_domain: z.enum(RISK_DOMAINS).optional(),
  summary: optionalText.optional(),
  how_it_applies: optionalText.optional(),
  how_we_comply: optionalText.optional(),
  controlling_document_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  responsible_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  review_frequency_months: z.coerce.number().int().min(1).max(120).optional(),
  next_review_date: isoDate
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v ?? null))
    .optional(),
})

export type LegalObligationUpdateInput = z.infer<typeof legalObligationUpdateSchema>

/**
 * Record a compliance evaluation — always a NEW row (append-only; no update
 * schema exists by design). A 'gap' verdict MUST escalate into the NCR/CAPA
 * spine: either link an existing NCR or create one (source 'legal_compliance',
 * description prefilled from the obligation in the server action).
 */
export const recordEvaluationSchema = z
  .object({
    obligation_id: z.uuid(),
    evaluated_on: isoDate,
    verdict: z.enum(COMPLIANCE_VERDICTS),
    notes: optionalText,
    /** Link an existing NCR (gap only)… */
    ncr_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    /** …or raise a new one. */
    create_ncr: z.boolean().default(false),
    /** Severity for the raised NCR (create_ncr only). */
    ncr_severity: z.coerce.number().int().min(1).max(5).default(3),
  })
  .refine((d) => d.verdict !== 'gap' || d.create_ncr || d.ncr_id !== null, {
    message: 'A gap must raise a new NCR or link an existing one',
    path: ['ncr_id'],
  })
  .refine((d) => !(d.create_ncr && d.ncr_id !== null), {
    message: 'Choose to raise a new NCR or link an existing one, not both',
    path: ['ncr_id'],
  })
  .refine((d) => d.verdict === 'gap' || (!d.create_ncr && d.ncr_id === null), {
    message: 'Only a gap verdict carries an NCR',
    path: ['ncr_id'],
  })

export type RecordEvaluationInput = z.infer<typeof recordEvaluationSchema>

// ─── Client portal (CP1): property compliance items + client links ──────────
// Kinds/labels + light derivation live in src/lib/portal.ts (pure, tested).

export const propertyComplianceItemSchema = z
  .object({
    site_id: z.uuid(),
    kind: z.enum(PROPERTY_COMPLIANCE_KINDS),
    title: z.string().min(1, 'Title is required').max(300),
    issue_date: isoDate,
    /** null = no review/expiry (clearances, air monitoring). */
    review_due: isoDate
      .nullish()
      .transform((v) => (v?.trim() === '' ? null : v ?? null)),
    /** Set after the browser two-phase upload; prefix enforced by DB CHECK too. */
    evidence_path: z
      .string()
      .startsWith('property-compliance/', 'Evidence must be under property-compliance/')
      .refine((v) => !v.includes('..'), 'Invalid evidence path')
      .nullish()
      .transform((v) => v ?? null),
    evidence_filename: z
      .string()
      .max(300)
      .nullish()
      .transform((v) => (v?.trim() === '' ? null : v ?? null)),
    /** Optional link into the controlled document register. */
    document_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    notes: optionalText,
    /** Replace flow: the active item this new one supersedes. */
    supersedes_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
  })
  .refine((d) => d.review_due === null || d.review_due >= d.issue_date, {
    message: 'Review date cannot be before the issue date',
    path: ['review_due'],
  })

export type PropertyComplianceItemInput = z.infer<typeof propertyComplianceItemSchema>

/** Null = all sites. Required, so a missing choice never shares everything. */
export const clientLinkSitesSchema = z
  .array(z.uuid())
  .min(1, 'Tick at least one site')
  .nullable()

export const clientLinkCreateSchema = z.object({
  client_id: z.uuid(),
  site_ids: clientLinkSitesSchema,
  label: z.string().min(1, 'Label is required').max(200),
  expiresDays: z.coerce
    .number()
    .int()
    .min(1)
    .max(3650)
    .nullish()
    .transform((v) => v ?? null),
})

export type ClientLinkCreateInput = z.infer<typeof clientLinkCreateSchema>

export const clientLinkInviteSchema = z.object({
  link_id: z.uuid(),
  client_id: z.uuid(),
  contact_id: z.uuid('Pick a contact'),
  note: z.string().max(1000).nullish(),
})
export type ClientLinkInviteInput = z.infer<typeof clientLinkInviteSchema>

// ─── Access reviews (go-live hardening — ISO 27001-aligned access control) ──

export const accessReviewSchema = z
  .object({
    reviewed_on: isoDate,
    reviewer_id: z.uuid(),
    findings: z.string().trim().min(1, 'Findings are required').max(4000),
    actions: optionalText,
    next_review_due: isoDate,
  })
  .refine((d) => d.next_review_due > d.reviewed_on, {
    message: 'Next review must be after the review date',
    path: ['next_review_due'],
  })

export type AccessReviewInput = z.infer<typeof accessReviewSchema>

// ─── Client portal CP2b: correspondence + work requests (office side) ────────
// Portal-side (anon) validation happens inside the SECURITY DEFINER fns;
// these schemas guard the OFFICE server actions.

export const officePortalMessageSchema = z.object({
  client_id: z.uuid(),
  site_id: z.uuid(),
  body: z.string().trim().min(1, 'Message is required').max(2000),
})

export type OfficePortalMessageInput = z.infer<typeof officePortalMessageSchema>

/** Planned-date fields for the "Mark scheduled" dialog ('' → null). */
const scheduledForField = isoDate
  .nullish()
  .or(z.literal(''))
  .transform((v) => (v ? v : null))

const scheduledNoteField = z
  .string()
  .max(500, 'Keep the note under 500 characters')
  .nullish()
  .transform((v) => (v?.trim() ? v.trim() : null))

export const portalRequestStatusSchema = z.object({
  status: z.enum(REQUEST_STATUSES),
  // Only meaningful when status = 'scheduled' (the office scheduling dialog);
  // the action ignores them for every other target.
  scheduled_for: scheduledForField.optional(),
  scheduled_note: scheduledNoteField.optional(),
})

export type PortalRequestStatusInput = z.infer<typeof portalRequestStatusSchema>

/** Edit the planned date/note while a request sits at 'scheduled'. */
export const portalRequestScheduleSchema = z.object({
  scheduled_for: scheduledForField,
  scheduled_note: scheduledNoteField,
})

export type PortalRequestScheduleInput = z.infer<typeof portalRequestScheduleSchema>

// ─── Environmental module (ISO 14001 operational core — migration 0031) ──────
// Significance maths + permit reconciliation live in src/lib/env.ts (mirroring
// the DB generated columns) — NOT here.

export const WASTE_CLASSIFICATIONS = [
  'general',
  'green',
  'concrete_masonry',
  'contaminated_soil',
  'regulated',
  'asbestos',
  'other',
] as const
export type WasteClassification = (typeof WASTE_CLASSIFICATIONS)[number]

export const WASTE_CLASSIFICATION_LABELS: Record<WasteClassification, string> = {
  general: 'General / C&D',
  green: 'Green waste',
  concrete_masonry: 'Concrete / masonry',
  contaminated_soil: 'Contaminated soil',
  regulated: 'Regulated waste',
  asbestos: 'Asbestos waste',
  other: 'Other',
}

export const WASTE_UNITS = ['m3', 't'] as const
export type WasteUnitKey = (typeof WASTE_UNITS)[number]

export const WASTE_UNIT_LABELS: Record<WasteUnitKey, string> = {
  m3: 'm³',
  t: 't',
}

const wasteQty = z.coerce
  .number()
  .positive('Quantity must be greater than zero')
  .max(999999, 'Quantity is too large')

export const wasteLoadCreateSchema = z
  .object({
    project_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    job_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    date: isoDate,
    classification: z.enum(WASTE_CLASSIFICATIONS),
    classification_detail: optionalText,
    qty: wasteQty,
    unit: z.enum(WASTE_UNITS),
    facility_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    permit_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    transporter: optionalText,
    vendor_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    docket_ref: optionalText,
    notes: optionalText,
    override_reason: optionalText,
  })
  .refine((d) => d.project_id !== null || d.job_id !== null, {
    message: 'Pick a project or job',
    path: ['project_id'],
  })

export type WasteLoadCreateInput = z.infer<typeof wasteLoadCreateSchema>

export const wasteLoadUpdateSchema = z.object({
  date: isoDate.optional(),
  classification: z.enum(WASTE_CLASSIFICATIONS).optional(),
  classification_detail: optionalText.optional(),
  qty: wasteQty.optional(),
  unit: z.enum(WASTE_UNITS).optional(),
  facility_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  permit_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  transporter: optionalText.optional(),
  vendor_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null)
    .optional(),
  docket_ref: optionalText.optional(),
  notes: optionalText.optional(),
  override_reason: optionalText.optional(),
})

export type WasteLoadUpdateInput = z.infer<typeof wasteLoadUpdateSchema>

export const envFacilitySchema = z.object({
  name: z.string().trim().min(1, 'Facility name is required'),
  // For a QLD receiving facility this IS the environmental authority number
  // (BUDF field 38, max 15). See migration 0054.
  licence_no: optionalText,
  licence_expiry: isoDate
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v ?? null)),
  waste_types: optionalText,
  active: z.boolean().default(true),
  // Receiver details required by the BUDF record (fields 39–46).
  abn: optionalText,
  street_number: optionalText,
  street_name: optionalText,
  suburb: optionalText,
  postcode: optionalText.refine(
    (v) => v === null || /^\d{4}$/.test(v),
    'Postcode must be 4 digits'
  ),
  contact_name: optionalText,
  contact_number: optionalText,
  receives_regulated: z.boolean().default(false),
  /** Non-null IS the flag: the date the waste-tracking agent agreement was signed. */
  agent_agreement_date: isoDate
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v ?? null)),
})

export type EnvFacilityInput = z.infer<typeof envFacilitySchema>

export const envPermitSchema = z.object({
  project_id: z.uuid(),
  reference: z.string().trim().min(1, 'Permit reference is required'),
  description: optionalText,
  classification: z.enum(WASTE_CLASSIFICATIONS),
  allowance_qty: wasteQty,
  allowance_unit: z.enum(WASTE_UNITS),
  expiry: isoDate
    .nullish()
    .transform((v) => (v?.trim() === '' ? null : v ?? null)),
})

export type EnvPermitInput = z.infer<typeof envPermitSchema>

const envScore1to5 = z.coerce.number().int().min(1).max(5)

export const envAspectSchema = z.object({
  activity: z.string().trim().min(1, 'Activity is required'),
  aspect: z.string().trim().min(1, 'Aspect is required'),
  impact: z.string().trim().min(1, 'Impact is required'),
  likelihood: envScore1to5,
  severity: envScore1to5,
  existing_controls: optionalText,
  objective_id: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
})

export type EnvAspectInput = z.infer<typeof envAspectSchema>

// ─── QLD regulated (trackable) waste movements ───────────────────────────────
//
// The Schedule 12 prescribed dataset, captured at the gate. Field lengths and
// permitted values come from DETSI ESR/2023/6563 v2.01 — see
// src/lib/waste/qld-codes.ts and docs/superpowers/specs/
// 2026-07-28-qld-waste-tracking-design.md.
//
// This schema covers what is knowable AT CAPTURE. Parts 2 and 3 (the
// transporter's vehicles and the receiver's weighbridge figures) arrive later
// through the QR links or the office register, and are validated in their own
// database RPCs. The EXPORT is what enforces full BUDF conformance.

const regulatedText = (max: number, label: string) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long (max ${max})`)

const regulatedOptionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v && v.trim() !== '' ? v.trim() : null))

const postcode = z
  .string()
  .trim()
  .regex(/^\d{4}$/, 'Postcode must be 4 digits')

/** Stored as given; the export normalises and enforces the spec's N(10). */
const contactNumber = z
  .string()
  .trim()
  .min(1, 'Contact number is required')
  .refine((v) => v.replace(/\D/g, '').length === 10, 'Contact number must be 10 digits')

export const REGULATED_GENERATOR_KINDS = ['client', 'company'] as const
export type RegulatedGeneratorKind = (typeof REGULATED_GENERATOR_KINDS)[number]

export const regulatedMovementCreateSchema = z
  .object({
    project_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    job_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    permit_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),

    // Generator — the ACTUAL generator, never the agent lodging on their behalf.
    generator_kind: z.enum(REGULATED_GENERATOR_KINDS),
    generator_client_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    generator_site_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    generator_name: regulatedText(60, 'Generator name'),
    generator_abn: regulatedOptionalText(20),
    generator_street_number: regulatedText(20, 'Generator street number'),
    generator_street_name: regulatedText(40, 'Generator street name'),
    generator_suburb: regulatedText(25, 'Generator suburb'),
    generator_postcode: postcode,
    generator_contact_name: regulatedText(50, 'Generator contact name'),
    generator_contact_number: contactNumber,
    collection_date: isoDate,
    local_government_area: regulatedOptionalText(50),

    // Waste as classified by the generator.
    waste_physical_nature: z.enum(PHYSICAL_NATURES),
    waste_code: z
      .string()
      .trim()
      .toUpperCase()
      .refine(isValidWasteCode, 'Pick a waste code from Appendix A'),
    waste_amount: z.coerce
      .number()
      .positive('Amount must be greater than zero')
      .max(99_999_999, 'Amount is too large'),
    waste_unit: z.enum(BUDF_UNITS),
    waste_description: regulatedOptionalText(225),
    consignment_authorisation: regulatedOptionalText(225),

    // Dangerous goods — optional block.
    dg_un_class: regulatedOptionalText(2),
    dg_un_number: regulatedOptionalText(4),
    dg_subsidiary_risk: regulatedOptionalText(2),
    dg_packaging_count: regulatedOptionalText(5),
    dg_packaging_type: regulatedOptionalText(20),
    dg_packing_group: z
      .enum(DG_PACKING_GROUPS)
      .nullish()
      .transform((v) => v ?? null),

    // Transporter. transporter_ea_number has no optional path by design: it is
    // an offence under s96 of the Environmental Protection Regulation 2019 to
    // give trackable waste to an unauthorised transporter.
    transporter_vendor_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    transporter_name: regulatedText(60, 'Transporter name'),
    transporter_contact_name: regulatedText(50, 'Transporter contact name'),
    transporter_contact_number: contactNumber,
    transporter_street_number: regulatedText(20, 'Transporter street number'),
    transporter_street_name: regulatedText(40, 'Transporter street name'),
    transporter_suburb: regulatedText(25, 'Transporter suburb'),
    transporter_postcode: postcode,
    transporter_abn: regulatedOptionalText(20),
    transporter_ea_number: regulatedText(50, 'Transporter environmental authority number'),

    // Receiver identity — known at the gate; Part 3 figures arrive later.
    receiver_facility_id: z
      .uuid()
      .nullish()
      .transform((v) => v ?? null),
    receiver_ea_number: regulatedOptionalText(15),
    receiver_name: regulatedText(50, 'Receiver name'),
    receiver_contact_name: regulatedText(50, 'Receiver contact name'),
    receiver_contact_number: contactNumber,
    receiver_street_number: regulatedText(20, 'Receiver street number'),
    receiver_street_name: regulatedText(40, 'Receiver street name'),
    receiver_suburb: regulatedText(25, 'Receiver suburb'),
    receiver_postcode: postcode,
    receiver_abn: regulatedOptionalText(20),

    notes: optionalText,
  })
  .refine((d) => d.project_id !== null || d.job_id !== null, {
    message: 'Pick a project or job',
    path: ['project_id'],
  })
  .refine((d) => d.generator_kind !== 'client' || d.generator_client_id !== null, {
    message: 'A client-generated load needs the client on the project',
    path: ['generator_client_id'],
  })

export type RegulatedMovementCreateInput = z.infer<
  typeof regulatedMovementCreateSchema
>

// ─── ITP / Lot conformance / test records (ISO 9001 8.5/8.6/8.7) ─────────────

export const ITP_POINT_TYPES = ['hold', 'witness', 'surveillance'] as const
export type ItpPointType = (typeof ITP_POINT_TYPES)[number]

export const ITP_POINT_TYPE_LABELS: Record<ItpPointType, string> = {
  hold: 'Hold',
  witness: 'Witness',
  surveillance: 'Surveillance',
}

export const ITP_ITEM_STATUSES = ['pending', 'passed', 'failed', 'na'] as const
export type ItpItemStatus = (typeof ITP_ITEM_STATUSES)[number]

export const ITP_ITEM_STATUS_LABELS: Record<ItpItemStatus, string> = {
  pending: 'Pending',
  passed: 'Passed',
  failed: 'Failed',
  na: 'N/A',
}

// open/conforming/nonconforming are COMPUTED (lot_conformance() in SQL,
// mirrored by sync triggers); 'closed' is set only by the gated close action.
export const LOT_STATUSES = [
  'open',
  'conforming',
  'nonconforming',
  'closed',
] as const
export type LotStatus = (typeof LOT_STATUSES)[number]

export const LOT_STATUS_LABELS: Record<LotStatus, string> = {
  open: 'Open',
  conforming: 'Conforming',
  nonconforming: 'Nonconforming',
  closed: 'Closed',
}

export const LOT_TEST_TYPES = [
  'compaction',
  'concrete_strength',
  'survey_conformance',
  'environmental_validation',
  'other',
] as const
export type LotTestType = (typeof LOT_TEST_TYPES)[number]

export const LOT_TEST_TYPE_LABELS: Record<LotTestType, string> = {
  compaction: 'Compaction',
  concrete_strength: 'Concrete strength',
  survey_conformance: 'Survey conformance',
  environmental_validation: 'Environmental validation',
  other: 'Other',
}

export const itpTemplateSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().min(1, 'Name is required'),
  activity: z.string().min(1, 'Activity is required'),
  discipline: optionalText,
  active: z.boolean().default(true),
})

export type ItpTemplateInput = z.infer<typeof itpTemplateSchema>

export const itpTemplateItemSchema = z.object({
  id: z.uuid().optional(),
  template_id: z.uuid(),
  description: z.string().min(1, 'Inspection / test description is required'),
  acceptance_criteria: z.string().min(1, 'Acceptance criteria are required'),
  spec_ref: optionalText,
  point_type: z.enum(ITP_POINT_TYPES).default('surveillance'),
  record_required: z.boolean().default(true),
  responsible: optionalText,
})

export type ItpTemplateItemInput = z.infer<typeof itpTemplateItemSchema>

export const itpAdoptSchema = z.object({
  project_id: z.uuid(),
  template_id: z.uuid(),
})

export type ItpAdoptInput = z.infer<typeof itpAdoptSchema>

export const lotCreateSchema = z.object({
  project_id: z.uuid(),
  itp_instance_id: z.uuid(),
  description: z.string().min(1, 'Describe the work the lot covers'),
  location: optionalText,
})

export type LotCreateInput = z.infer<typeof lotCreateSchema>

export const lotInspectionSchema = z.object({
  lot_id: z.uuid(),
  itp_instance_item_id: z.uuid(),
  result: z.enum(['pass', 'fail']),
  notes: optionalText,
})

export type LotInspectionInput = z.infer<typeof lotInspectionSchema>

export const lotTestResultSchema = z
  .object({
    lot_id: z.uuid(),
    test_type: z.enum(LOT_TEST_TYPES),
    description: z.string().min(1, 'Describe the test'),
    value: z.coerce.number().nullish().transform((v) => v ?? null),
    uom: optionalText,
    spec_min: z.coerce.number().nullish().transform((v) => v ?? null),
    spec_max: z.coerce.number().nullish().transform((v) => v ?? null),
    pass: z.boolean(),
    lab_ref: optionalText,
    tested_on: isoDate.nullish().transform((v) => v ?? null),
  })
  .refine(
    (d) => d.spec_min === null || d.spec_max === null || d.spec_min <= d.spec_max,
    { message: 'Spec min must be ≤ spec max', path: ['spec_max'] }
  )

export type LotTestResultInput = z.infer<typeof lotTestResultSchema>

/** Raise an NCR from a failed lot inspection or test (source 'itp'). */
export const lotRaiseNcrSchema = z.object({
  kind: z.enum(['inspection', 'test']),
  record_id: z.uuid(),
  severity: z.coerce.number().int().min(1).max(5),
  title: z.string().min(1, 'Title is required'),
  description: z.string().min(1, 'Describe the nonconformance'),
  category: optionalText,
})

export type LotRaiseNcrInput = z.infer<typeof lotRaiseNcrSchema>

// ─── Website enquiries (public contact form + office register) ──────────────
// Lengths mirror the CHECKs on website_enquiries and the re-validation inside
// submit_website_enquiry() (migration 0082).

const enquiryText = (max: number) =>
  z
    .string()
    .max(max, `Keep this under ${max} characters`)
    .nullish()
    .transform((v) => (v == null || v.trim() === '' ? null : v.trim()))

/** The public enquiry form. At least one way to reply is required. */
export const enquirySubmitSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Your name is required')
      .max(120, 'Keep your name under 120 characters'),
    company: enquiryText(160),
    phone: enquiryText(40),
    email: enquiryText(200).refine(
      (v) => v === null || z.email().safeParse(v).success,
      'That email address does not look right'
    ),
    service: z.enum(ENQUIRY_SERVICES).default('other'),
    location: enquiryText(160),
    message: z
      .string()
      .trim()
      .min(1, 'Tell us a little about the job')
      .max(4000, 'Keep the message under 4000 characters'),
  })
  .refine((v) => v.phone !== null || v.email !== null, {
    message: 'Give us a phone number or an email so we can reply',
    path: ['phone'],
  })

export type EnquirySubmitInput = z.infer<typeof enquirySubmitSchema>

export const enquiryStatusSchema = z.object({
  status: z.enum(ENQUIRY_STATUSES),
})

export const enquiryNoteSchema = z.object({
  office_note: z
    .string()
    .max(2000, 'Keep the note under 2000 characters')
    .transform((v) => (v.trim() === '' ? null : v.trim())),
})

/** "Create quote" from an enquiry: against an existing client or a new one. */
export const enquiryQuoteSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('existing'),
    title: z.string().trim().min(1, 'Title is required'),
    client_id: z.uuid('Pick a client'),
  }),
  z.object({
    mode: z.literal('new'),
    title: z.string().trim().min(1, 'Title is required'),
    client_name: z.string().trim().min(1, 'Client name is required'),
    client_type: z.enum(CLIENT_TYPES),
  }),
])

export type EnquiryQuoteInput = z.infer<typeof enquiryQuoteSchema>
