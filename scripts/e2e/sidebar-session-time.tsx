import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import i18next from "i18next";
import { I18nextProvider } from "react-i18next";
import { en, zhCN } from "@pi-desktop/i18n";
import { SidebarBody, SidebarSessionRow, type SidebarRowActions } from "../../apps/desktop/src/components/SidebarSessionRow";

const language = i18next.createInstance();
const ready = language.init({
  lng: "zh-CN", fallbackLng: "en",
  resources: { "zh-CN": { translation: zhCN }, en: { translation: en } },
  interpolation: { escapeValue: false },
});
const root = createRoot(document.querySelector("#root")!);
const now = new Date(2026, 9, 16, 12).getTime();
const minute = 60_000;
const rows = [
  ["recent", "New discussion", 20_000],
  ["minutes", "Project notes", 3 * minute],
  ["hours", "API review", 4 * 60 * minute],
  ["days", "Earlier work", 2 * 24 * 60 * minute],
] as const;
const noop = () => {};
const actions: SidebarRowActions = {
  beginSessionDrag: noop, endSessionDrag: noop, select: noop, contextMenu: noop,
  toggleMenu: noop, scheduleSessionPrefetch: noop, cancelSessionPrefetch: noop,
  prefetchSession: async () => {}, showSessionHoverCard: noop, scheduleSessionHoverCardHide: noop,
};
Object.assign(globalThis, { async sidebarTimeProbe(locale: string, clock = now) {
  await ready;
  await language.changeLanguage(locale);
  flushSync(() => root.render(
    <I18nextProvider i18n={language}>
      <SidebarBody actions={actions} onScroll={noop}>
        {rows.map(([id, title, age]) => (
          <SidebarSessionRow key={id} id={id} title={title} active={false}
            selected={false} dragging={false} draggable={false} deleting={false}
            pinned={false} archived={false} temporary={false} recentProject={false}
            native={false} remote={false} status={null} menuOpen={false}
            hovered={false} updatedAt={new Date(now - age).toISOString()}
            today={clock} creator={false} />
        ))}
      </SidebarBody>
    </I18nextProvider>,
  ));
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  return rows.map(([id]) => {
    const row = document.querySelector(`[data-sidebar-session-row="${id}"]`)!;
    const label = row.querySelector<HTMLElement>(".thread-item-last-reply")!;
    return { id, label: label.textContent, visible: getComputedStyle(label).visibility === "visible",
      withinRow: label.getBoundingClientRect().right <= row.getBoundingClientRect().right + 1,
      titleVisible: row.querySelector<HTMLElement>(".thread-item-title")!.getBoundingClientRect().width > 20 };
  });
}, sidebarFixtureNow: now });
