/**
 * All UI texts in Arabic and English.
 * Add new keys here; TypeScript will then autocomplete them everywhere.
 */
export const TRANSLATIONS = {
  // ----- Navigation -----
  'nav.home': { ar: 'الرئيسية', en: 'Home' },
  'nav.products': { ar: 'المنتجات', en: 'Products' },
  'nav.cart': { ar: 'السلة', en: 'Cart' },
  'nav.login': { ar: 'تسجيل الدخول', en: 'Sign in' },
  'nav.menu': { ar: 'القائمة', en: 'Menu' },
  'nav.switchLang': { ar: 'English', en: 'العربية' },
  'nav.mainNav': { ar: 'التنقل الرئيسي', en: 'Main navigation' },

  // ----- Footer -----
  'footer.about': {
    ar: 'صيدلية ومتجر جمال أونلاين: منتجات أصلية للعناية والصحة لحد باب البيت.',
    en: 'An online pharmacy and beauty store: genuine care and health products delivered to your door.',
  },
  'footer.shop': { ar: 'تسوّق', en: 'Shop' },
  'footer.allProducts': { ar: 'كل المنتجات', en: 'All products' },
  'footer.account': { ar: 'حسابي', en: 'Account' },
  'footer.rights': { ar: 'كل الحقوق محفوظة', en: 'All rights reserved' },
  'footer.tagline': { ar: 'جمال · عناية · ثقة', en: 'Beauty · Care · Confidence' },

  // ----- Pages -----
  'home.comingSoon': { ar: 'الصفحة الرئيسية هتتبني في الخطوة الجاية', en: 'The homepage is built in the next step' },
  'notFound.title': { ar: 'الصفحة دي مش موجودة', en: 'Page not found' },
  'notFound.text': { ar: 'اللينك ممكن يكون غلط أو الصفحة اتنقلت.', en: 'The link may be wrong or the page has moved.' },
  'notFound.back': { ar: 'رجوع للرئيسية', en: 'Back to home' },
} as const satisfies Record<string, { ar: string; en: string }>;

/** 'nav.home' | 'nav.products' | ... */
export type TranslationKey = keyof typeof TRANSLATIONS;