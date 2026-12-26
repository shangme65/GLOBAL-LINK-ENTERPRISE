import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getLocale, translate } from "../src/lib/i18n";

describe("internationalization", () => {
  it("normalizes supported locales", () => {
    assert.equal(getLocale("es"), "es");
    assert.equal(getLocale("fr"), "fr");
    assert.equal(getLocale("de"), "en");
  });

  it("returns localized navigation and tracking labels", () => {
    assert.equal(translate("en", "trackShipment"), "Track Shipment");
    assert.equal(translate("es", "trackShipment"), "Rastrear envio");
    assert.equal(translate("fr", "trackShipment"), "Suivre l'expedition");
  });
});
