import { BadRequestError } from "./http-errors";

const CALLING_CODES = new Set(["+220","+93","+355","+213","+244","+54","+61","+973","+880","+229","+267","+55","+226","+257","+237","+1","+238","+236","+235","+86","+269","+242","+243","+225","+253","+20","+240","+291","+268","+251","+33","+241","+233","+224","+245","+852","+91","+964","+962","+81","+254","+965","+266","+231","+218","+261","+265","+223","+222","+230","+212","+258","+264","+64","+227","+234","+968","+92","+250","+966","+221","+248","+232","+65","+252","+27","+211","+249","+41","+255","+228","+216","+90","+256","+971","+44","+260","+263","+34","+49","+31","+32","+353","+39","+351","+46","+47","+45","+48","+7","+82","+66","+62","+63","+84","+52","+56","+51"]);

export function normalizeInternationalPhone(raw: string): { countryCode: string; number: string } {
  const compact = raw.trim().replace(/[\s().-]/g, "");
  const digits = compact.startsWith("+") ? compact.slice(1) : compact.startsWith("00") ? compact.slice(2) : "";
  if (!digits || !/^\d{7,15}$/.test(digits)) {
    throw new BadRequestError("Enter a complete international phone number including its country calling code.");
  }
  const code = [...CALLING_CODES].sort((a, b) => b.length - a.length)
    .find((candidate) => digits.startsWith(candidate.slice(1)));
  if (!code) throw new BadRequestError("This country calling code is not supported. Choose a country from the list.");
  const number = digits.slice(code.length - 1);
  if (number.length < 4 || number.length > 14) {
    throw new BadRequestError("Enter a valid national phone number for the selected country.");
  }
  return { countryCode: code, number };
}

// Preserve the legacy Gambian invitation/login contract while international
// registration and PIN flows use normalizeInternationalPhone directly.
export function normalizeGambianPhone(raw: string): { countryCode: string; number: string } {
  const stripped = raw.replace(/[\\s-]/g, "");
  const national = stripped.startsWith("+220") ? stripped.slice(4)
    : stripped.startsWith("00220") ? stripped.slice(5)
      : stripped.startsWith("220") && stripped.length > 9 ? stripped.slice(3) : stripped;
  if (!/^(?:87|83|86)\\d{7}$/.test(national) && !/^9\\d{6}$/.test(national)) {
    throw new BadRequestError("Enter a valid Gambian mobile number: 87 Africell, 83 QCell, 86 Comium, or a 7-digit Gamtel number");
  }
  return { countryCode: "+220", number: national };
}
