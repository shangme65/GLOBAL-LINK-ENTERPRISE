"use client";

import { useEffect, useState } from "react";
import { getLocale, Locale } from "@/lib/i18n";

export function useLocale() {
  const [locale, setLocale] = useState<Locale>("en");

  useEffect(() => {
    const update = () =>
      setLocale(
        getLocale(
          localStorage.getItem("locale") || navigator.language.slice(0, 2)
        )
      );

    update();
    window.addEventListener("localechange", update);
    return () => window.removeEventListener("localechange", update);
  }, []);

  return locale;
}
