import {
  Backpack,
  BookOpen,
  Briefcase,
  Building2,
  Camera,
  CarFront,
  ChevronsRight,
  ChevronsUp,
  Disc3,
  Flag,
  FlagTriangleRight,
  Gauge,
  Gem,
  House,
  Landmark,
  MapPin,
  Mountain,
  Newspaper,
  PawPrint,
  Radar,
  Signpost,
  Sparkles,
  Spline,
  Star,
  Store,
  Tent,
  Ticket,
  Timer,
  Tornado,
  Trees,
  TriangleAlert,
  Users,
  UsersRound,
  Warehouse,
  Wind,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

/**
 * Community map markers (Settings → Features → Map markers, experimental). A static file of the web app, fetched
 * from the page's own origin. Made from a community marker list; see docs/web.md (Map markers).
 */
export const MARKERS_URL = "/maps/markers.json";

/**
 * Order of the marker menu's groups (`layer` in markers.json, matched ignoring case). Groups not listed here go after
 * these, alphabetically.
 */
export const MARKER_LAYER_ORDER: readonly string[] = [
  "Road Races",
  "Rally & Cross Country",
  "PR Stunts",
  "Events",
  "Stories",
  "Houses",
  "Landmarks",
  "Photo Subjects",
  "Aftermarket Cars",
  "Treasure Cars",
  "Barn Finds",
  "Mascots",
  "XP Boards",
];

/** Types hidden until the player turns them on in the marker menu (there are hundreds of each). */
export const DEFAULT_HIDDEN_MARKER_TYPES: readonly string[] = ["mascot", "xp_board"];

export type MarkerStyle = {
  /**
   * The type's icon (a 48 px PNG with its own white square background, `public/maps/marker-icons/`). Types without one
   * show `icon` instead.
   */
  image?: string;
  /** Shown in `color` on the marker's white square when the type has no `image`. */
  icon: LucideIcon;
  /** Every type has its own: the lucide icon's colour, so types without an image still differ. */
  color: string;
};

/** Where the marker icon PNGs are served from (`web/public/maps/marker-icons/<type>.png`). */
export const MARKER_ICONS_URL = "/maps/marker-icons";
const png = (type: string) => `${MARKER_ICONS_URL}/${type}.png`;

/**
 * Image, icon and colour for each `markerType` in markers.json. Colours step around the colour wheel, so types next to
 * each other in the list below differ most.
 */
export const MARKER_STYLES: Readonly<Record<string, MarkerStyle>> = {
  aftermarket_car: { icon: Wrench, color: "#be3317", image: png("aftermarket_car") },
  used_car: { icon: CarFront, color: "#31d77d", image: png("used_car") },
  barn_find: { icon: Warehouse, color: "#7c199d", image: png("barn_find") },
  car_meet: { icon: Users, color: "#b7be17", image: png("car_meet") },
  drag_meetup: { icon: UsersRound, color: "#31a0d7", image: png("drag_meetup") },
  horizon_event: { icon: Star, color: "#9d194b" },
  horizon_festival: { icon: Tent, color: "#25be17", image: png("horizon_festival") },
  horizon_rush: { icon: Zap, color: "#5431d7" },
  showcase: { icon: Sparkles, color: "#9d5b19" },
  house: { icon: House, color: "#6c9d19", image: png("house") },
  landmark: { icon: Landmark, color: "#174ebe", image: png("landmark") },
  mascot: { icon: PawPrint, color: "#d73138", image: png("mascot") },
  danger_sign: { icon: TriangleAlert, color: "#199d3a", image: png("danger_sign") },
  drift_zone: { icon: Wind, color: "#7217be", image: png("drift_zone") },
  speed_trap: { icon: Radar, color: "#d7bc31", image: png("speed_trap") },
  speed_zone: { icon: Gauge, color: "#198d9d", image: png("speed_zone") },
  trailblazer: { icon: Signpost, color: "#be1778", image: png("trailblazer") },
  trailblazer_finish: { icon: FlagTriangleRight, color: "#61d731", image: png("trailblazer_finish") },
  photography: { icon: Camera, color: "#1a199d" },
  cross_country_race: { icon: Trees, color: "#be4817", image: png("cross_country_race") },
  rally_race: { icon: Mountain, color: "#31d792", image: png("rally_race") },
  drag_race: { icon: ChevronsRight, color: "#8d199d", image: png("drag_race") },
  drift_attack: { icon: Tornado, color: "#f08c00", image: png("drift_attack") },
  road_race: { icon: Flag, color: "#a2be17", image: png("road_race") },
  street_race: { icon: Building2, color: "#318ad7", image: png("street_race") },
  time_attack: { icon: Timer, color: "#9d193a", image: png("time_attack") },
  touge_race: { icon: Spline, color: "#17be1f", image: png("touge_race") },
  day_trip: { icon: Backpack, color: "#199d4b", image: png("day_trip") },
  drift_club_japan: { icon: Disc3, color: "#8717be", image: png("drift_club_japan") },
  moto_auto_zine: { icon: Newspaper, color: "#d7d131", image: png("moto_auto_zine") },
  raku_raku_job: { icon: Briefcase, color: "#197c9d", image: png("raku_raku_job") },
  story: { icon: BookOpen, color: "#be1763", image: png("story") },
  "wrist-band-event": { icon: Ticket, color: "#4cd731", image: png("wrist-band-event") },
  yuji_auto: { icon: Store, color: "#2a199d", image: png("yuji_auto") },
  treasure_car: { icon: Gem, color: "#be5e17", image: png("treasure_car") },
  xp_board: { icon: ChevronsUp, color: "#31d7a8", image: png("xp_board") },
};

/** For a type the list above doesn't know yet (new data): still shown, with a grey pin. */
export const FALLBACK_MARKER_STYLE: MarkerStyle = { icon: MapPin, color: "#6b7280" };

export const markerStyle = (type: string): MarkerStyle =>
  Object.hasOwn(MARKER_STYLES, type) ? MARKER_STYLES[type] : FALLBACK_MARKER_STYLE;
