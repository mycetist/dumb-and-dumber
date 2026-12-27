/** Open the page with ?voice=0 to drive the bot with the arrow keys instead. */
export const VOICE = new URLSearchParams(globalThis.location?.search).get('voice') !== '0'
