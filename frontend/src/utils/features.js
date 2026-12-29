// Switches for features held back from the first release.

/** Meal photo and cloud label scanning. The server functions (supabase/functions) are not deployed. Before turning
 *  this on: deploy them, ask the user's permission before a photo leaves the phone, and update the privacy policy. */
export const PHOTO_AI = false;

/** Phone number sign-in. Needs an SMS provider set up in Supabase before it can be offered. */
export const PHONE_AUTH = false;
