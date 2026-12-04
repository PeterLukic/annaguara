import {z} from "zod";

export const contactFormSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  email: z.email().max(254),
  phone: z.string().trim().max(40).optional(),
  subject: z.string().trim().min(1).max(140),
  message: z.string().trim().min(10).max(3000),
  consent: z.literal(true),
  website: z.string().max(200),
  locale: z.enum(["sl", "en"]),
});

export type ContactFormInput = z.infer<typeof contactFormSchema>;
