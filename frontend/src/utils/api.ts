/**
 * A link to one of Django's own pages (login, admin). In development they go through
 * Vite's proxy, like the API, so the login cookie is set for the app's own address.
 */
export const djangoUrl = (path: string) => `${import.meta.env.DEV ? "" : import.meta.env.VITE_API_URL}${path}`;
