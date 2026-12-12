import type { ZodTypeAny } from 'zod';

/**
 * Adapts a Zod schema into a Formik-compatible synchronous validate function.
 */
export function zodToFormikValidate<T extends object>(schema: ZodTypeAny) {
  return (values: T): Record<string, string> => {
    const result = schema.safeParse(values);
    if (result.success) {
      return {};
    }

    const errors: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = issue.path[0];
      if (typeof key === 'string' && !errors[key]) {
        errors[key] = issue.message;
      }
    }
    return errors;
  };
}
