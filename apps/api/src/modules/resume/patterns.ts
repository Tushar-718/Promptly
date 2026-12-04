// Patterns shared by the ATS checks and the privacy filter. They live in ONE place on
// purpose: if the ATS check can find a phone number but the filter cannot, that number
// would be sent to the AI. Both modules must agree on what an email or phone looks like.

export const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;

// +91 98765 43210, 98765 43210, 98765-43210, (555) 123-4567, 555-123-4567
export const PHONE = /(\+\d[\d\s().-]{8,}\d)|(\b\d{5}[\s.-]?\d{5}\b)|(\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4})/;

export const PROFILE_LINK = /(linkedin\.com\/in\/|github\.com\/)/i;

// The same pattern, but finding every match (used for replacing).
export function globalOf(pattern: RegExp) {
  return new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`);
}
