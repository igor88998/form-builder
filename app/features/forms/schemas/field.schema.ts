import { z } from "zod";

export const TextFieldSchema = z.object({
  type: z.literal("text"),
  name: z.string(),
  label: z.string(),
  placeholder: z.string().optional(),
  required: z.boolean().default(false),
  minLength: z.number().int().nonnegative().optional(),
  maxLength: z.number().int().positive().optional(),
});

export const NumberFieldSchema = z.object({
  type: z.literal("number"),
  name: z.string(),
  label: z.string(),
  placeholder: z.string().optional(),
  required: z.boolean().default(false),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().optional(),
});

export const TextareaFieldSchema = z.object({
  type: z.literal("textarea"),
  name: z.string(),
  label: z.string(),
  placeholder: z.string().optional(),
  required: z.boolean().default(false),
  minLength: z.number().int().nonnegative().optional(),
  maxLength: z.number().int().positive().optional(),
  rows: z.number().int().positive().default(3),
});

export const FieldSchema = z.discriminatedUnion("type", [
  TextFieldSchema,
  NumberFieldSchema,
  TextareaFieldSchema,
]);

export type Field = z.infer<typeof FieldSchema>;
