"use client";

import { useEffect, useState } from "react";
import { getLocale, locales } from "@/lib/i18n";

export function LanguageSwitcher() {
  const [locale, setLocale] = useState("en");

  useEffect(() => {
    setLocale(getLocale(localStorage.getItem("locale") || "en"));
  }, []);

  const changeLocale = (value: string) => {
    setLocale(value);
    localStorage.setItem("locale", value);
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
