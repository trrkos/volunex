import { ApiError } from '../api';

export interface FormErrorItem {
  field?: string;
  message: string;
}

/**
 * Parses ApiError, Error, or string into a list of form errors.
 * Use with <FormError /> for consistent, accessible error display.
 */
export function parseFormError(error: unknown): FormErrorItem[] {
  if (error instanceof ApiError) {
    const details = error.details as Record<string, unknown> | undefined;
    const field = typeof details?.field === 'string' ? details.field : undefined;
    return [{ field, message: error.message }];
  }
  if (typeof error === 'string') return [{ message: error }];
  if (error instanceof Error) return [{ message: error.message }];
  return [{ message: 'Unknown error' }];
}

/**
 * Hook that returns a function to parse any thrown value into FormErrorItem[].
 */
export function useFormError(): (error: unknown) => FormErrorItem[] {
  return parseFormError;
}
