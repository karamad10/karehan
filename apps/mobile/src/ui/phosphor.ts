// Thin outline icons for the "Refresh" design experiment (Phosphor, on the
// react-native-svg the app already ships). One import per icon so the bundle
// carries these, not the whole 1,500-icon set. Classic keeps SF Symbols.
import type { Icon as PhosphorIcon } from "phosphor-react-native";
import { ArrowUUpLeft } from "phosphor-react-native/src/icons/ArrowUUpLeft";
import { Bell } from "phosphor-react-native/src/icons/Bell";
import { BookmarkSimple } from "phosphor-react-native/src/icons/BookmarkSimple";
import { Briefcase } from "phosphor-react-native/src/icons/Briefcase";
import { Buildings } from "phosphor-react-native/src/icons/Buildings";
import { CalendarBlank } from "phosphor-react-native/src/icons/CalendarBlank";
import { Camera } from "phosphor-react-native/src/icons/Camera";
import { CaretDown } from "phosphor-react-native/src/icons/CaretDown";
import { CaretLeft } from "phosphor-react-native/src/icons/CaretLeft";
import { CaretRight } from "phosphor-react-native/src/icons/CaretRight";
import { ChartBar } from "phosphor-react-native/src/icons/ChartBar";
import { ChatCircle } from "phosphor-react-native/src/icons/ChatCircle";
import { ChatsCircle } from "phosphor-react-native/src/icons/ChatsCircle";
import { Check } from "phosphor-react-native/src/icons/Check";
import { ClipboardText } from "phosphor-react-native/src/icons/ClipboardText";
import { Clock } from "phosphor-react-native/src/icons/Clock";
import { Copy } from "phosphor-react-native/src/icons/Copy";
import { DotsThree } from "phosphor-react-native/src/icons/DotsThree";
import { CreditCard } from "phosphor-react-native/src/icons/CreditCard";
import { Envelope } from "phosphor-react-native/src/icons/Envelope";
import { Eye } from "phosphor-react-native/src/icons/Eye";
import { EyeSlash } from "phosphor-react-native/src/icons/EyeSlash";
import { FileText } from "phosphor-react-native/src/icons/FileText";
import { Flag } from "phosphor-react-native/src/icons/Flag";
import { Folder } from "phosphor-react-native/src/icons/Folder";
import { FunnelSimple } from "phosphor-react-native/src/icons/FunnelSimple";
import { Gear } from "phosphor-react-native/src/icons/Gear";
import { Globe } from "phosphor-react-native/src/icons/Globe";
import { GraduationCap } from "phosphor-react-native/src/icons/GraduationCap";
import { House } from "phosphor-react-native/src/icons/House";
import { Image } from "phosphor-react-native/src/icons/Image";
import { Info } from "phosphor-react-native/src/icons/Info";
import { Link } from "phosphor-react-native/src/icons/Link";
import { Lock } from "phosphor-react-native/src/icons/Lock";
import { MagicWand } from "phosphor-react-native/src/icons/MagicWand";
import { MagnifyingGlass } from "phosphor-react-native/src/icons/MagnifyingGlass";
import { MapPin } from "phosphor-react-native/src/icons/MapPin";
import { Money } from "phosphor-react-native/src/icons/Money";
import { Moon } from "phosphor-react-native/src/icons/Moon";
import { Newspaper } from "phosphor-react-native/src/icons/Newspaper";
import { PaperPlaneTilt } from "phosphor-react-native/src/icons/PaperPlaneTilt";
import { PauseCircle } from "phosphor-react-native/src/icons/PauseCircle";
import { PencilSimple } from "phosphor-react-native/src/icons/PencilSimple";
import { Phone } from "phosphor-react-native/src/icons/Phone";
import { PlayCircle } from "phosphor-react-native/src/icons/PlayCircle";
import { Plug } from "phosphor-react-native/src/icons/Plug";
import { Plus } from "phosphor-react-native/src/icons/Plus";
import { Prohibit } from "phosphor-react-native/src/icons/Prohibit";
import { Rows } from "phosphor-react-native/src/icons/Rows";
import { SealCheck } from "phosphor-react-native/src/icons/SealCheck";
import { ShieldCheck } from "phosphor-react-native/src/icons/ShieldCheck";
import { SignOut } from "phosphor-react-native/src/icons/SignOut";
import { Sparkle } from "phosphor-react-native/src/icons/Sparkle";
import { SquaresFour } from "phosphor-react-native/src/icons/SquaresFour";
import { Sun } from "phosphor-react-native/src/icons/Sun";
import { Trash } from "phosphor-react-native/src/icons/Trash";
import { User } from "phosphor-react-native/src/icons/User";
import { UserCircle } from "phosphor-react-native/src/icons/UserCircle";
import { Users } from "phosphor-react-native/src/icons/Users";
import { VideoCamera } from "phosphor-react-native/src/icons/VideoCamera";
import { Wrench } from "phosphor-react-native/src/icons/Wrench";
import { XCircle } from "phosphor-react-native/src/icons/XCircle";

/** Every app icon name, as a Phosphor icon. */
export const PHOSPHOR_BY_NAME: Record<string, PhosphorIcon> = {
  company: Buildings,
  briefcase: Briefcase,
  location: MapPin,
  salary: Money,
  clock: Clock,
  calendar: CalendarBlank,
  message: ChatCircle,
  send: PaperPlaneTilt,
  edit: PencilSimple,
  add: Plus,
  trash: Trash,
  doc: FileText,
  link: Link,
  education: GraduationCap,
  skills: Wrench,
  person: User,
  people: Users,
  premium: Sparkle,
  verified: SealCheck,
  news: Newspaper,
  settings: Gear,
  search: MagnifyingGlass,
  filter: FunnelSimple,
  withdraw: ArrowUUpLeft,
  billing: CreditCard,
  chart: ChartBar,
  signout: SignOut,
  bookmark: BookmarkSimple,
  bookmarkFilled: BookmarkSimple,
  globe: Globe,
  pause: PauseCircle,
  play: PlayCircle,
  close: XCircle,
  bell: Bell,
  chevronDown: CaretDown,
  chevronRight: CaretRight,
  chevronLeft: CaretLeft,
  next: CaretRight,
  sun: Sun,
  moon: Moon,
  eye: Eye,
  eyeSlash: EyeSlash,
  check: Check,
  camera: Camera,
  image: Image,
  lock: Lock,
  video: VideoCamera,
  ai: MagicWand,
  shield: ShieldCheck,
  plug: Plug,
  folder: Folder,
  copy: Copy,
  clipboard: ClipboardText,
  phone: Phone,
  info: Info,
  mail: Envelope,
  more: DotsThree,
  flag: Flag,
  block: Prohibit,
};

/** SF Symbol names used by the tab bar and header buttons (without `.fill`). */
export const PHOSPHOR_BY_SYMBOL: Record<string, PhosphorIcon> = {
  "house": House,
  "briefcase": Briefcase,
  "bookmark": BookmarkSimple,
  "message": ChatCircle,
  "list.bullet.clipboard": ClipboardText,
  "person.crop.circle": UserCircle,
  "sparkles": Sparkle,
  "square.grid.2x2": SquaresFour,
  "person.2": Users,
  "bell": Bell,
  "bubble.left.and.bubble.right": ChatsCircle,
  "text.bubble": Rows,
  "newspaper": Newspaper,
};

/** The Phosphor twin of an SF Symbol, or undefined to keep the symbol. */
export function phosphorForSymbol(ios: string): PhosphorIcon | undefined {
  return PHOSPHOR_BY_SYMBOL[ios.replace(/\.fill$/, "")];
}
