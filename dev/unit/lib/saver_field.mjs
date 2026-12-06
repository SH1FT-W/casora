// The Studio's real casora_screensaver_kind field (from the panel's SECTIONS, through panel_env), for tests whose fake
// Panel needs _fieldFor: the chips take their list from it. Shared by the screensaver picker tests (ADR 0019).
import { loadPanel } from './panel_env.mjs';

export async function saverKindField() {
  const Panel = await loadPanel();
  return Panel.prototype._fieldFor.call({}, 'casora_screensaver_kind');
}
