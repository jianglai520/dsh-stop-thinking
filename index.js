/**
 * Host half of the stop-thinking bundle.
 *
 * Everything this plugin does already exists on the Client: the session
 * controller exposes `cancel()` and `prompt()`, the Session status source
 * exposes the running bit, and `shell.overlay` allocates the space for the
 * control. No Host-side service is needed, so activation only has to succeed.
 */
export function apply() {}
