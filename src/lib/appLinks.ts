/** The ProCounsel app's store pages (the same links the app install card has always used). */
export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.catalystai.ProCounsel";
export const APP_STORE_URL = "https://apps.apple.com/in/app/procounsel/id6752525886";

/** Marks the inline app card (AppPromoCard) in the DOM, so the app popup (AppInstallBanner) never shows on the same page. */
export const APP_PROMO_CARD_ATTR = "data-app-promo-card";
/** The app popup's "closed" timestamp: closing either app prompt keeps both away for 30 days. */
export const APP_BANNER_DISMISSED_KEY = "pc_app_banner_dismissed_at";
