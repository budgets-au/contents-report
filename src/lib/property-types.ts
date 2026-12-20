// Property types and their preset rooms (client-safe, no server imports).
//
// The type is stored on Property.type as one of PROPERTY_TYPES (a plain String
// column — SQLite has no enums). Type labels live in the messages files
// (onboarding.property.types.<key>); preset room names are here, per locale,
// because they become data (PropertyLocation names) in the language the user
// picks during onboarding — not necessarily the page's current locale.

export const PROPERTY_TYPES = [
  "house",
  "apartment",
  "townhouse",
  "holidayHome",
  "office",
  "retail",
  "warehouse",
  "shed",
  "storageUnit",
  "other",
] as const;

export type PropertyType = (typeof PROPERTY_TYPES)[number];

export function isPropertyType(v: unknown): v is PropertyType {
  return typeof v === "string" && (PROPERTY_TYPES as readonly string[]).includes(v);
}

type RoomKey =
  | "living" | "kitchen" | "dining" | "master" | "bedroom" | "bedroom2" | "bedroom3"
  | "bathroom" | "laundry" | "garage" | "garden" | "homeOffice" | "balcony" | "storage"
  | "courtyard" | "deck" | "reception" | "openOffice" | "meeting" | "privateOffice"
  | "kitchenette" | "server" | "shopFloor" | "counter" | "stockroom" | "office"
  | "staffRoom" | "warehouseFloor" | "loadingDock" | "workshop"
  | "workbench" | "toolWall" | "shelving" | "loft" | "carBay"
  | "unitFront" | "unitMiddle" | "unitBack" | "boxes";

const PRESETS: Record<PropertyType, RoomKey[]> = {
  house: ["living", "kitchen", "dining", "master", "bedroom2", "bedroom3", "bathroom", "laundry", "homeOffice", "garage", "garden"],
  apartment: ["living", "kitchen", "bedroom", "bathroom", "laundry", "balcony", "storage"],
  townhouse: ["living", "kitchen", "dining", "master", "bedroom2", "bathroom", "laundry", "garage", "courtyard"],
  holidayHome: ["living", "kitchen", "bedroom", "bathroom", "deck", "storage"],
  office: ["reception", "openOffice", "meeting", "privateOffice", "kitchenette", "server", "storage"],
  retail: ["shopFloor", "counter", "stockroom", "office", "staffRoom"],
  warehouse: ["warehouseFloor", "loadingDock", "workshop", "office", "storage"],
  shed: ["workbench", "toolWall", "shelving", "loft", "garden", "carBay"],
  storageUnit: ["unitFront", "unitMiddle", "unitBack", "shelving", "boxes"],
  other: [],
};

// Locales: en, zh, es, ar, hi, fr, pt-BR, ja (src/lib/i18n.ts SUPPORTED_LANGUAGES)
const ROOMS: Record<RoomKey, Record<string, string>> = {
  living:        { en: "Living Room", zh: "客厅", es: "Sala de Estar", ar: "غرفة المعيشة", hi: "बैठक कक्ष", fr: "Salon", "pt-BR": "Sala de Estar", ja: "リビングルーム" },
  kitchen:       { en: "Kitchen", zh: "厨房", es: "Cocina", ar: "المطبخ", hi: "रसोई", fr: "Cuisine", "pt-BR": "Cozinha", ja: "キッチン" },
  dining:        { en: "Dining Room", zh: "餐厅", es: "Comedor", ar: "غرفة الطعام", hi: "भोजन कक्ष", fr: "Salle à Manger", "pt-BR": "Sala de Jantar", ja: "ダイニングルーム" },
  master:        { en: "Master Bedroom", zh: "主卧室", es: "Dormitorio Principal", ar: "غرفة النوم الرئيسية", hi: "मुख्य शयनकक्ष", fr: "Chambre Principale", "pt-BR": "Quarto Principal", ja: "主寝室" },
  bedroom:       { en: "Bedroom", zh: "卧室", es: "Dormitorio", ar: "غرفة النوم", hi: "शयनकक्ष", fr: "Chambre", "pt-BR": "Quarto", ja: "寝室" },
  bedroom2:      { en: "Bedroom 2", zh: "卧室 2", es: "Dormitorio 2", ar: "غرفة النوم 2", hi: "शयनकक्ष 2", fr: "Chambre 2", "pt-BR": "Quarto 2", ja: "寝室 2" },
  bedroom3:      { en: "Bedroom 3", zh: "卧室 3", es: "Dormitorio 3", ar: "غرفة النوم 3", hi: "शयनकक्ष 3", fr: "Chambre 3", "pt-BR": "Quarto 3", ja: "寝室 3" },
  bathroom:      { en: "Bathroom", zh: "浴室", es: "Baño", ar: "الحمام", hi: "बाथरूम", fr: "Salle de Bain", "pt-BR": "Banheiro", ja: "バスルーム" },
  laundry:       { en: "Laundry", zh: "洗衣房", es: "Lavandería", ar: "غرفة الغسيل", hi: "लॉन्ड्री", fr: "Buanderie", "pt-BR": "Lavanderia", ja: "ランドリー" },
  garage:        { en: "Garage", zh: "车库", es: "Garaje", ar: "المرآب", hi: "गैराज", fr: "Garage", "pt-BR": "Garagem", ja: "ガレージ" },
  garden:        { en: "Garden / Outdoor", zh: "花园 / 户外", es: "Jardín / Exterior", ar: "الحديقة / الخارج", hi: "बगीचा / बाहरी क्षेत्र", fr: "Jardin / Extérieur", "pt-BR": "Jardim / Área Externa", ja: "庭 / 屋外" },
  homeOffice:    { en: "Home Office", zh: "居家办公室", es: "Oficina en Casa", ar: "مكتب منزلي", hi: "होम ऑफिस", fr: "Bureau à Domicile", "pt-BR": "Escritório em Casa", ja: "ホームオフィス" },
  balcony:       { en: "Balcony", zh: "阳台", es: "Balcón", ar: "الشرفة", hi: "बालकनी", fr: "Balcon", "pt-BR": "Varanda", ja: "バルコニー" },
  storage:       { en: "Storage", zh: "储藏室", es: "Almacenamiento", ar: "المخزن", hi: "भंडारण", fr: "Rangement", "pt-BR": "Depósito", ja: "収納" },
  courtyard:     { en: "Courtyard", zh: "庭院", es: "Patio", ar: "الفناء", hi: "आंगन", fr: "Cour", "pt-BR": "Quintal", ja: "中庭" },
  deck:          { en: "Deck / Patio", zh: "露台", es: "Terraza", ar: "الشرفة الخارجية", hi: "डेक / आँगन", fr: "Terrasse", "pt-BR": "Deck / Pátio", ja: "デッキ / テラス" },
  reception:     { en: "Reception", zh: "前台", es: "Recepción", ar: "الاستقبال", hi: "रिसेप्शन", fr: "Accueil", "pt-BR": "Recepção", ja: "受付" },
  openOffice:    { en: "Open-Plan Office", zh: "开放式办公区", es: "Oficina Abierta", ar: "مكتب مفتوح", hi: "ओपन ऑफिस", fr: "Open Space", "pt-BR": "Escritório Aberto", ja: "オープンオフィス" },
  meeting:       { en: "Meeting Room", zh: "会议室", es: "Sala de Reuniones", ar: "غرفة الاجتماعات", hi: "मीटिंग रूम", fr: "Salle de Réunion", "pt-BR": "Sala de Reuniões", ja: "会議室" },
  privateOffice: { en: "Private Office", zh: "独立办公室", es: "Despacho", ar: "مكتب خاص", hi: "निजी कार्यालय", fr: "Bureau Privé", "pt-BR": "Sala Privativa", ja: "個室" },
  kitchenette:   { en: "Kitchenette", zh: "茶水间", es: "Office / Cocina", ar: "مطبخ صغير", hi: "पैंट्री", fr: "Kitchenette", "pt-BR": "Copa", ja: "給湯室" },
  server:        { en: "Server / Comms Room", zh: "机房", es: "Sala de Servidores", ar: "غرفة الخوادم", hi: "सर्वर रूम", fr: "Salle Serveurs", "pt-BR": "Sala de Servidores", ja: "サーバールーム" },
  shopFloor:     { en: "Shop Floor", zh: "卖场", es: "Zona de Venta", ar: "صالة العرض", hi: "बिक्री क्षेत्र", fr: "Surface de Vente", "pt-BR": "Área de Vendas", ja: "売り場" },
  counter:       { en: "Counter / Checkout", zh: "收银台", es: "Mostrador / Caja", ar: "الكاشير", hi: "काउंटर", fr: "Comptoir / Caisse", "pt-BR": "Balcão / Caixa", ja: "レジ" },
  stockroom:     { en: "Stockroom", zh: "库房", es: "Almacén", ar: "غرفة المخزون", hi: "स्टॉक रूम", fr: "Réserve", "pt-BR": "Estoque", ja: "在庫室" },
  office:        { en: "Office", zh: "办公室", es: "Oficina", ar: "المكتب", hi: "कार्यालय", fr: "Bureau", "pt-BR": "Escritório", ja: "事務所" },
  staffRoom:     { en: "Staff Room", zh: "员工休息室", es: "Sala de Personal", ar: "غرفة الموظفين", hi: "स्टाफ रूम", fr: "Salle du Personnel", "pt-BR": "Sala dos Funcionários", ja: "休憩室" },
  warehouseFloor:{ en: "Warehouse Floor", zh: "仓库区", es: "Nave del Almacén", ar: "أرضية المستودع", hi: "गोदाम क्षेत्र", fr: "Entrepôt", "pt-BR": "Galpão", ja: "倉庫フロア" },
  loadingDock:   { en: "Loading Dock", zh: "装卸区", es: "Muelle de Carga", ar: "رصيف التحميل", hi: "लोडिंग डॉक", fr: "Quai de Chargement", "pt-BR": "Doca de Carga", ja: "荷捌き場" },
  workshop:      { en: "Workshop", zh: "车间", es: "Taller", ar: "الورشة", hi: "वर्कशॉप", fr: "Atelier", "pt-BR": "Oficina", ja: "作業場" },
  workbench:     { en: "Workbench", zh: "工作台", es: "Banco de Trabajo", ar: "طاولة العمل", hi: "वर्कबेंच", fr: "Établi", "pt-BR": "Bancada", ja: "作業台" },
  toolWall:      { en: "Tool Wall", zh: "工具墙", es: "Panel de Herramientas", ar: "جدار الأدوات", hi: "औज़ार दीवार", fr: "Mur à Outils", "pt-BR": "Painel de Ferramentas", ja: "工具壁" },
  shelving:      { en: "Shelving", zh: "货架", es: "Estanterías", ar: "الرفوف", hi: "शेल्फ़", fr: "Étagères", "pt-BR": "Prateleiras", ja: "棚" },
  loft:          { en: "Loft / Rafters", zh: "阁楼 / 梁上", es: "Altillo / Vigas", ar: "العلية / العوارض", hi: "मचान", fr: "Mezzanine / Combles", "pt-BR": "Mezanino / Vigas", ja: "ロフト / 梁" },
  carBay:        { en: "Car Bay", zh: "车位", es: "Plaza de Aparcamiento", ar: "موقف السيارة", hi: "कार पार्किंग", fr: "Place de Parking", "pt-BR": "Vaga de Carro", ja: "駐車スペース" },
  unitFront:     { en: "Front", zh: "前部", es: "Parte Delantera", ar: "الأمام", hi: "आगे", fr: "Avant", "pt-BR": "Frente", ja: "手前" },
  unitMiddle:    { en: "Middle", zh: "中部", es: "Centro", ar: "الوسط", hi: "बीच", fr: "Milieu", "pt-BR": "Meio", ja: "中央" },
  unitBack:      { en: "Back", zh: "后部", es: "Fondo", ar: "الخلف", hi: "पीछे", fr: "Fond", "pt-BR": "Fundo", ja: "奥" },
  boxes:         { en: "Boxes", zh: "箱子", es: "Cajas", ar: "الصناديق", hi: "डिब्बे", fr: "Cartons", "pt-BR": "Caixas", ja: "箱" },
};

/** Preset room names for a property type, in the given locale (English fallback). */
export function presetRooms(type: PropertyType | null, locale: string): string[] {
  if (!type) return [];
  return PRESETS[type].map((key) => ROOMS[key][locale] ?? ROOMS[key].en);
}
