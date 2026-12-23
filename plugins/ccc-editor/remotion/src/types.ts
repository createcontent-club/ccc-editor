import type {ExplainerSpec} from './explainer/Body';
import type {TopSpec} from './components/TopHalf';
import type {DynSpec} from './Dynamic';
import type {FontSpec} from './style';
/**
 * Deo originalnog snimka koji ostaje. srcStart/srcEnd = tačan isečak zvuka (s);
 * vFrom/vFrames = koji izvorni frejmovi idu u sliku (engine ih raspoređuje da prate zvuk ±½ frejma).
 */
export type Segment = {srcStart: number; srcEnd: number; vFrom?: number; vFrames?: number};

/** Jedan titl: 2–4 reči, vreme na IZLAZNOJ vremenskoj liniji (posle rezova), u sekundama. */
export type CaptionWord = {text: string; start: number};
/** y = sopstvena pozicija titla (Dynamic Edit: po sceni); bez nje važi captionY. */
export type CaptionChunk = {text: string; start: number; end: number; wt?: CaptionWord[]; key?: number; emphasis?: string[]; y?: number; scene?: number};
/** clean = Stil 1 (blur-in) · karaoke = Stil 2 (pop + aktivna reč u boji) · box = Stil 3 (crn boks, reči se pune)
 *  · minimal = Stil 4 (glavna reč Inter Bold, ostalo Inter Light). */
export type CaptionStyle = 'clean' | 'karaoke' | 'box' | 'minimal' | 'paper' | 'glass' | 'card';

/** box = Stil 1 (TikTok boks) · serif = Stil 2 (Editorial Serif) · color = Stil 3 (Color Block) · stack = Stil 4 (Stacked). */
export type HookStyle = 'box' | 'serif' | 'color' | 'stack' | 'paper' | 'noir' | 'glass' | 'card';

export type HookSpec = {
  style?: HookStyle;
  /** Color Block: boja boksa (brend) i teksta (crna/bela po kontrastu). */
  bg?: string;
  fg?: string;
  /** Stacked: veličina fonta i visina oblika po delu, preklapanje oblika (px). */
  sizes?: number[];
  heights?: number[];
  overlap?: number;
  /** Hook na kartici (TextCard.tsx): prva i poslednja reč glavne fraze, kad koja reč dobija punu boju, boje fraze. */
  key?: [number, number] | null;
  wt?: number[];
  padY?: number;
  marker?: string;
  markerAlpha?: number;
  keyInk?: string;
  /** Tekst koji je uneo klijent, već prelomljen u redove (engine). */
  lines: string[];
  /** Razmak redova (px) — engine ga računa po stilu. */
  pitch?: number;
  /** y vrha prvog boksa (px na 1080×1920) — ispod brade. */
  y: number;
  /** Hook ode na rezu scene, bez izlazne animacije (engine: render.hook_cut). */
  cut?: boolean;
  /** Smanjen hook (iznad glave bez mesta u punoj veličini): 0.85; podrazumevano 1. */
  scale?: number;
  start: number;
  end: number;
};

/** Kamera za jedan segment: skala na početku/kraju segmenta, centar zuma (px na 1080×1920). */
export type CameraCue = {seg: number; from: number; to: number; ox: number; oy: number};

export type EditProps = {
  /** Geometrijska proba (engine/ccc/geometry.py): meri raspored i piše CCC_GEOM u konzolu. */
  probe?: boolean;
  /** Putanja snimka u odnosu na public/. */
  video: string;
  /** Isečen zvuk (voice.wav iz engine-a). Ako postoji, zvuk snimka se utišava. */
  audio?: string;
  /** fps kompozicije = fps snimka (bez pretvaranja 25→30). */
  fps: number;
  /** Render sa fps × fpsMult (Split Screen: 2 → glatke animacije); snimak se ne ubrzava. */
  fpsMult?: number;
  segments: Segment[];
  captions: CaptionChunk[];
  hook?: HookSpec | null;
  /** Punch-in / push-in po segmentu (engine/ccc/camera.py). */
  camera?: CameraCue[];
  /** Vertikalni centar titla (px na 1080×1920) — tačno ispod brade. */
  captionY: number;
  captionStyle?: CaptionStyle;
  /** Boja naglaska (Karaoke) — boja brenda klijenta, #RRGGBB. */
  captionAccent?: string;
  /** Set fontova za titlove i hook (engine/ccc/fonts.py); bez njega CCC podrazumevani. */
  font?: FontSpec | null;
  /** Raspored: bez njega ceo kadar; split = sadržaj gore, govornik dole (isečak izvora od cropY). */
  layout?: {type: 'split' | 'dynamic'; line: number; cropY?: number; /** horizontalan izvor, Dynamic scena 2 (PLAN §29.11) */ splitVideo?: string} | null;
  /** Split Screen: titlovi kreću tek kad hook nestane (s); 0 = od starta. */
  captionsFrom?: number;
  /** Jezik govora (engine/ccc/lang.py): oznake šablona na tom jeziku (i18n.ts). */
  lang?: string;
  /** Split Screen: gornja polovina — stil, akcenat i momenti. */
  top?: TopSpec | DynSpec | null;
  /** Visual Explainer: ceo kadar je crtež (engine/ccc/explainer.py); bez njega običan video. */
  explainer?: ExplainerSpec | null;
};
