"use client";

import { useEffect } from "react";
import { getLocale } from "@/lib/i18n";

export function LocaleDocument() {
  useEffect(() => {
    const updateDocumentLocale = () => {
      const locale = getLocale(
        localStorage.getItem("locale") || navigator.language.slice(0, 2)
      );
      document.documentElement.lang = locale;
    };

    updateDocumentLocale();
    window.addEventListener("localechange", updateDocumentLocale);
    return () =>
      window.removeEventListener("localechange", updateDocumentLocale);
  }, []);

  return null;
}
