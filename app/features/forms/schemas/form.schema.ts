import { z } from "zod";
import { FieldSchema } from "./field.schema";

export const FormSchema = z.object({
  fields: z.array(FieldSchema).min(1),
});

export type FormSchemaType = z.infer<typeof FormSchema>;
