import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { formatSessionLastReplyDate } from "../src/lib/sidebar-session-date.ts";

const sidebarSource = await readFile(
  new URL("../src/components/Sidebar.tsx", import.meta.url),
  "utf8",
);
const rowSource = await readFile(new URL("../src/components/SidebarSessionRow.tsx", import.meta.url), "utf8");
const sidebarStyles = await Promise.all([
  readFile(new URL("../src/styles/sidebar-threads.css", import.meta.url), "utf8"),
  readFile(new URL("../src/styles/sessions.css", import.meta.url), "utf8"),
]).then((styles) => styles.join("\n"));

test("formats elapsed session activity without zero-day labels, including across midnight", () => {
  const now = new Date(2026, 9, 16, 0, 20);
  const ago = (ms) => new Date(now.getTime() - ms).toISOString();
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  const label = (ms, locale = "zh-CN") =>
    formatSessionLastReplyDate(ago(ms), now, locale, locale === "zh-CN" ? "刚刚" : "Just now");
  assert.equal(label(0), "刚刚");
  assert.equal(label(59_999), "刚刚");
  assert.equal(label(minute), "1分钟前");
  assert.equal(label(59 * minute + 59_999), "59分钟前");
  assert.equal(label(hour), "1小时前");
  assert.equal(label(23 * hour + 59 * minute), "23小时前");
  assert.equal(label(day), "1天前");
  assert.equal(label(7 * day), "7天前");
  assert.equal(label(8 * day, "en"), "Oct 8");
  assert.equal(label(0, "en"), "Just now");
  assert.equal(label(2 * minute, "en"), "2 minutes ago");
  assert.equal(label(-30_000), "刚刚");
  assert.equal(label(-2 * day, "en"), "Oct 18");
});

test("invalid timestamps do not render a misleading date", () => {
  assert.equal(formatSessionLastReplyDate(undefined), "");
  assert.equal(formatSessionLastReplyDate("not-a-date"), "");
});

test("project session rows show the date until hover or focus reveals actions", () => {
  assert.match(sidebarSource, /sidebarSessionTime === true/);
  assert.match(sidebarSource, /menuOpen=\{sessionMenu === id\}/);
  assert.match(rowSource, /className=\{cx\("thread-item-meta", menuOpen && "is-menu-open"/);
  assert.match(rowSource, /className="thread-item-last-reply"/);
  assert.match(
    sidebarStyles,
    /\.thread-item:hover \.thread-item-last-reply,[\s\S]*?\.thread-item:focus-within \.thread-item-last-reply\s*\{\s*opacity:\s*0;\s*visibility:\s*hidden;/,
  );
  assert.match(
    sidebarStyles,
    /\.thread-item:hover \.thread-item-more[\s\S]*?\.thread-item:focus-within \.thread-item-more[\s\S]*?opacity:\s*1;/,
  );
});
