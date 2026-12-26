"use client";

import { useEffect, useState } from "react";
import { getLocale, locales } from "@/lib/i18n";

export function LanguageSwitcher() {
  const [locale, setLocale] = useState("en");

  useEffect(() => {
    const savedLocale = localStorage.getItem("locale");
    const browserLocale = navigator.language.slice(0, 2);
    setLocale(getLocale(savedLocale || browserLocale));
  }, []);

  const changeLocale = (value: string) => {
    const nextLocale = getLocale(value);
    setLocale(nextLocale);
    localStorage.setItem("locale", nextLocale);
    window.dispatchEvent(new Event("localechange"));
  };

  return (
    <select
      aria-label="Language"
      value={locale}
      onChange={(event) => changeLocale(event.target.value)}
      className="px-3 py-2 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 rounded-lg"
    >
      {locales.map((item) => (
        <option key={item} value={item}>
          {item.toUpperCase()}
        </option>
      ))}
    </select>
  );
}
