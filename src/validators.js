// Shared form-validation helpers.

// Pragmatic email check: one @, no spaces, a dotted domain.
export const EMAIL_RE = /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;

// Matches the naive-ui prompt `validate` contract: null means valid.
export const validateEmail = value => EMAIL_RE.test(String(value).toLowerCase()) ? null : 'Invalid email address';
