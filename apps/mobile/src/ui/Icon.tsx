import { SymbolView, type AndroidSymbol, type SFSymbol } from "expo-symbols";
import { type ColorValue } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { PHOSPHOR_BY_NAME } from "./phosphor";

type IconSpec = { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol };

/** Every icon in the app comes from this map so pages stay consistent. */
export const icons = {
  company: { ios: "building.2", android: "apartment", web: "apartment" },
  briefcase: { ios: "briefcase", android: "work", web: "work" },
  location: { ios: "mappin", android: "location_on", web: "location_on" },
  salary: { ios: "banknote", android: "payments", web: "payments" },
  clock: { ios: "clock", android: "schedule", web: "schedule" },
  calendar: { ios: "calendar", android: "calendar_month", web: "calendar_month" },
  message: { ios: "bubble.left", android: "chat_bubble", web: "chat_bubble" },
  send: { ios: "paperplane.fill", android: "send", web: "send" },
  edit: { ios: "pencil", android: "edit", web: "edit" },
  add: { ios: "plus", android: "add", web: "add" },
  trash: { ios: "trash", android: "delete", web: "delete" },
  doc: { ios: "doc.text", android: "description", web: "description" },
  link: { ios: "link", android: "link", web: "link" },
  education: { ios: "graduationcap", android: "school", web: "school" },
  skills: { ios: "wrench.and.screwdriver", android: "construction", web: "construction" },
  person: { ios: "person", android: "person", web: "person" },
  people: { ios: "person.3", android: "group", web: "group" },
  premium: { ios: "sparkles", android: "auto_awesome", web: "auto_awesome" },
  verified: { ios: "checkmark.seal", android: "verified", web: "verified" },
  news: { ios: "newspaper", android: "newspaper", web: "newspaper" },
  settings: { ios: "gearshape", android: "settings", web: "settings" },
  search: { ios: "magnifyingglass", android: "search", web: "search" },
  filter: { ios: "line.3.horizontal.decrease", android: "filter_list", web: "filter_list" },
  withdraw: { ios: "arrow.uturn.backward", android: "undo", web: "undo" },
  billing: { ios: "creditcard", android: "credit_card", web: "credit_card" },
  chart: { ios: "chart.bar", android: "bar_chart", web: "bar_chart" },
  signout: { ios: "rectangle.portrait.and.arrow.right", android: "logout", web: "logout" },
  bookmark: { ios: "bookmark", android: "bookmark_border", web: "bookmark_border" },
  /** A saved item: the solid version of `bookmark`, so saved vs not saved reads at a glance. */
  bookmarkFilled: { ios: "bookmark.fill", android: "bookmark", web: "bookmark" },
  globe: { ios: "globe", android: "language", web: "language" },
  pause: { ios: "pause.circle", android: "pause_circle", web: "pause_circle" },
  play: { ios: "play.circle", android: "play_circle", web: "play_circle" },
  close: { ios: "xmark.circle", android: "cancel", web: "cancel" },
  bell: { ios: "bell", android: "notifications", web: "notifications" },
  chevronDown: { ios: "chevron.down", android: "keyboard_arrow_down", web: "keyboard_arrow_down" },
  chevronRight: { ios: "chevron.right", android: "chevron_right", web: "chevron_right" },
  chevronLeft: { ios: "chevron.left", android: "chevron_left", web: "chevron_left" },
  /** "Go deeper": a disclosure chevron that points the reading direction (mirrors in Arabic). */
  next: { ios: "chevron.right", android: "chevron_right", web: "chevron_right" },
  sun: { ios: "sun.max.fill", android: "light_mode", web: "light_mode" },
  moon: { ios: "moon.fill", android: "dark_mode", web: "dark_mode" },
  eye: { ios: "eye", android: "visibility", web: "visibility" },
  eyeSlash: { ios: "eye.slash", android: "visibility_off", web: "visibility_off" },
  check: { ios: "checkmark", android: "check", web: "check" },
  camera: { ios: "camera", android: "photo_camera", web: "photo_camera" },
  image: { ios: "photo", android: "image", web: "image" },
  lock: { ios: "lock", android: "lock", web: "lock" },
  video: { ios: "video", android: "videocam", web: "videocam" },
  ai: { ios: "wand.and.stars", android: "auto_fix_high", web: "auto_fix_high" },
  shield: { ios: "lock.shield", android: "shield", web: "shield" },
  plug: { ios: "app.connected.to.app.below.fill", android: "power", web: "power" },
  folder: { ios: "folder", android: "folder", web: "folder" },
  copy: { ios: "doc.on.doc", android: "content_copy", web: "content_copy" },
  clipboard: { ios: "list.clipboard", android: "assignment", web: "assignment" },
  phone: { ios: "phone", android: "call", web: "call" },
  info: { ios: "info.circle", android: "info", web: "info" },
  mail: { ios: "envelope", android: "mail", web: "mail" },
  more: { ios: "ellipsis", android: "more_horiz", web: "more_horiz" },
  flag: { ios: "flag", android: "flag", web: "flag" },
  block: { ios: "nosign", android: "block", web: "block" },
} satisfies Record<string, IconSpec>;

export type IconName = keyof typeof icons;

export function Icon({
  name,
  size = 16,
  color,
}: {
  name: IconName;
  size?: number;
  color?: ColorValue;
}) {
  const t = useTheme();
  const { isRTL } = useI18n();
  // The app lays Arabic out by reversing rows rather than with native RTL, so
  // system symbols never mirror on their own: `next` is flipped here.
  // chevronLeft/chevronRight stay literal (positional controls).
  const spec = name === "next" && isRTL ? icons.chevronLeft : icons[name];
  // Design experiment: thin outline icons in the Refresh look.
  if (t.design === "refresh") {
    const Glyph = PHOSPHOR_BY_NAME[name === "next" && isRTL ? "chevronLeft" : name];
    const weight = name.endsWith("Filled") ? "fill" : "regular";
    if (Glyph) return <Glyph size={size} color={String(color ?? t.color.muted)} weight={weight} />;
  }
  return (
    <SymbolView
      name={{ ios: spec.ios, android: spec.android, web: spec.web }}
      tintColor={color ?? t.color.muted}
      size={size}
      style={{ width: size, height: size }}
    />
  );
}
