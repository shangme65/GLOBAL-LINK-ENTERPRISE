export const locales = ["en", "es", "fr"] as const;
export type Locale = (typeof locales)[number];

const translations = {
  en: {
    dashboard: "Dashboard",
    shipments: "Shipments",
    notifications: "Notifications",
    payments: "Payments",
    profile: "Profile",
    welcome: "Welcome",
    trackShipment: "Track Shipment",
    newShipment: "New Shipment",
  },
  es: {
    dashboard: "Panel",
    shipments: "Envios",
    notifications: "Notificaciones",
    payments: "Pagos",
    profile: "Perfil",
    welcome: "Bienvenido",
    trackShipment: "Rastrear envio",
    newShipment: "Nuevo envio",
  },
  fr: {
    dashboard: "Tableau de bord",
    shipments: "Expeditions",
    notifications: "Notifications",
    payments: "Paiements",
    profile: "Profil",
    welcome: "Bienvenue",
    trackShipment: "Suivre l'expedition",
    newShipment: "Nouvelle expedition",
  },
} as const;

export function getLocale(value?: string): Locale {
  return locales.includes(value as Locale) ? (value as Locale) : "en";
}

export function translate(locale: Locale, key: keyof (typeof translations)["en"]) {
  return translations[locale][key];
}
