// Tells MongoDB to treat "email" and "Email" as the same name, in an index or when sorting.
export const IGNORE_CAPITALS = { locale: 'en', strength: 2 };
