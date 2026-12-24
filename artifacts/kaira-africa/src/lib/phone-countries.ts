export type PhoneCountry = { iso: string; name: string; dial: string; min: number; max: number; flag: string };
const COUNTRY_ROWS: PhoneCountry[] = [
  {
    "iso": "GM",
    "name": "Gambia",
    "dial": "+220",
    "min": 7,
    "max": 7,
    "flag": "🇬🇲"
  },
  {
    "iso": "AF",
    "name": "Afghanistan",
    "dial": "+93",
    "min": 9,
    "max": 9,
    "flag": "🇦🇫"
  },
  {
    "iso": "AL",
    "name": "Albania",
    "dial": "+355",
    "min": 8,
    "max": 9,
    "flag": "🇦🇱"
  },
  {
    "iso": "DZ",
    "name": "Algeria",
    "dial": "+213",
    "min": 9,
    "max": 9,
    "flag": "🇩🇿"
  },
  {
    "iso": "AO",
    "name": "Angola",
    "dial": "+244",
    "min": 9,
    "max": 9,
    "flag": "🇦🇴"
  },
  {
    "iso": "AR",
    "name": "Argentina",
    "dial": "+54",
    "min": 10,
    "max": 10,
    "flag": "🇦🇷"
  },
  {
    "iso": "AU",
    "name": "Australia",
    "dial": "+61",
    "min": 9,
    "max": 9,
    "flag": "🇦🇺"
  },
  {
    "iso": "BH",
    "name": "Bahrain",
    "dial": "+973",
    "min": 8,
    "max": 8,
    "flag": "🇧🇭"
  },
  {
    "iso": "BD",
    "name": "Bangladesh",
    "dial": "+880",
    "min": 10,
    "max": 10,
    "flag": "🇧🇩"
  },
  {
    "iso": "BJ",
    "name": "Benin",
    "dial": "+229",
    "min": 8,
    "max": 8,
    "flag": "🇧🇯"
  },
  {
    "iso": "BW",
    "name": "Botswana",
    "dial": "+267",
    "min": 8,
    "max": 8,
    "flag": "🇧🇼"
  },
  {
    "iso": "BR",
    "name": "Brazil",
    "dial": "+55",
    "min": 10,
    "max": 11,
    "flag": "🇧🇷"
  },
  {
    "iso": "BF",
    "name": "Burkina Faso",
    "dial": "+226",
    "min": 8,
    "max": 8,
    "flag": "🇧🇫"
  },
  {
    "iso": "BI",
    "name": "Burundi",
    "dial": "+257",
    "min": 8,
    "max": 8,
    "flag": "🇧🇮"
  },
  {
    "iso": "CM",
    "name": "Cameroon",
    "dial": "+237",
    "min": 9,
    "max": 9,
    "flag": "🇨🇲"
  },
  {
    "iso": "CA",
    "name": "Canada",
    "dial": "+1",
    "min": 10,
    "max": 10,
    "flag": "🇨🇦"
  },
  {
    "iso": "CV",
    "name": "Cape Verde",
    "dial": "+238",
    "min": 7,
    "max": 7,
    "flag": "🇨🇻"
  },
  {
    "iso": "CF",
    "name": "Central African Republic",
    "dial": "+236",
    "min": 8,
    "max": 8,
    "flag": "🇨🇫"
  },
  {
    "iso": "TD",
    "name": "Chad",
    "dial": "+235",
    "min": 8,
    "max": 8,
    "flag": "🇹🇩"
  },
  {
    "iso": "CN",
    "name": "China",
    "dial": "+86",
    "min": 11,
    "max": 11,
    "flag": "🇨🇳"
  },
  {
    "iso": "KM",
    "name": "Comoros",
    "dial": "+269",
    "min": 7,
    "max": 7,
    "flag": "🇰🇲"
  },
  {
    "iso": "CG",
    "name": "Congo (Republic)",
    "dial": "+242",
    "min": 9,
    "max": 9,
    "flag": "🇨🇬"
  },
  {
    "iso": "CD",
    "name": "Congo (DRC)",
    "dial": "+243",
    "min": 9,
    "max": 9,
    "flag": "🇨🇩"
  },
  {
    "iso": "CI",
    "name": "Côte d’Ivoire",
    "dial": "+225",
    "min": 10,
    "max": 10,
    "flag": "🇨🇮"
  },
  {
    "iso": "DJ",
    "name": "Djibouti",
    "dial": "+253",
    "min": 8,
    "max": 8,
    "flag": "🇩🇯"
  },
  {
    "iso": "EG",
    "name": "Egypt",
    "dial": "+20",
    "min": 10,
    "max": 10,
    "flag": "🇪🇬"
  },
  {
    "iso": "GQ",
    "name": "Equatorial Guinea",
    "dial": "+240",
    "min": 9,
    "max": 9,
    "flag": "🇬🇶"
  },
  {
    "iso": "ER",
    "name": "Eritrea",
    "dial": "+291",
    "min": 7,
    "max": 7,
    "flag": "🇪🇷"
  },
  {
    "iso": "SZ",
    "name": "Eswatini",
    "dial": "+268",
    "min": 8,
    "max": 8,
    "flag": "🇸🇿"
  },
  {
    "iso": "ET",
    "name": "Ethiopia",
    "dial": "+251",
    "min": 9,
    "max": 9,
    "flag": "🇪🇹"
  },
  {
    "iso": "FR",
    "name": "France",
    "dial": "+33",
    "min": 9,
    "max": 9,
    "flag": "🇫🇷"
  },
  {
    "iso": "GA",
    "name": "Gabon",
    "dial": "+241",
    "min": 8,
    "max": 8,
    "flag": "🇬🇦"
  },
  {
    "iso": "GH",
    "name": "Ghana",
    "dial": "+233",
    "min": 9,
    "max": 9,
    "flag": "🇬🇭"
  },
  {
    "iso": "GN",
    "name": "Guinea",
    "dial": "+224",
    "min": 9,
    "max": 9,
    "flag": "🇬🇳"
  },
  {
    "iso": "GW",
    "name": "Guinea-Bissau",
    "dial": "+245",
    "min": 7,
    "max": 7,
    "flag": "🇬🇼"
  },
  {
    "iso": "HK",
    "name": "Hong Kong",
    "dial": "+852",
    "min": 8,
    "max": 8,
    "flag": "🇭🇰"
  },
  {
    "iso": "IN",
    "name": "India",
    "dial": "+91",
    "min": 10,
    "max": 10,
    "flag": "🇮🇳"
  },
  {
    "iso": "IQ",
    "name": "Iraq",
    "dial": "+964",
    "min": 10,
    "max": 10,
    "flag": "🇮🇶"
  },
  {
    "iso": "JO",
    "name": "Jordan",
    "dial": "+962",
    "min": 9,
    "max": 9,
    "flag": "🇯🇴"
  },
  {
    "iso": "JP",
    "name": "Japan",
    "dial": "+81",
    "min": 10,
    "max": 10,
    "flag": "🇯🇵"
  },
  {
    "iso": "KE",
    "name": "Kenya",
    "dial": "+254",
    "min": 9,
    "max": 9,
    "flag": "🇰🇪"
  },
  {
    "iso": "KW",
    "name": "Kuwait",
    "dial": "+965",
    "min": 8,
    "max": 8,
    "flag": "🇰🇼"
  },
  {
    "iso": "LS",
    "name": "Lesotho",
    "dial": "+266",
    "min": 8,
    "max": 8,
    "flag": "🇱🇸"
  },
  {
    "iso": "LR",
    "name": "Liberia",
    "dial": "+231",
    "min": 7,
    "max": 8,
    "flag": "🇱🇷"
  },
  {
    "iso": "LY",
    "name": "Libya",
    "dial": "+218",
    "min": 9,
    "max": 9,
    "flag": "🇱🇾"
  },
  {
    "iso": "MG",
    "name": "Madagascar",
    "dial": "+261",
    "min": 9,
    "max": 9,
    "flag": "🇲🇬"
  },
  {
    "iso": "MW",
    "name": "Malawi",
    "dial": "+265",
    "min": 9,
    "max": 9,
    "flag": "🇲🇼"
  },
  {
    "iso": "ML",
    "name": "Mali",
    "dial": "+223",
    "min": 8,
    "max": 8,
    "flag": "🇲🇱"
  },
  {
    "iso": "MR",
    "name": "Mauritania",
    "dial": "+222",
    "min": 8,
    "max": 8,
    "flag": "🇲🇷"
  },
  {
    "iso": "MU",
    "name": "Mauritius",
    "dial": "+230",
    "min": 8,
    "max": 8,
    "flag": "🇲🇺"
  },
  {
    "iso": "MA",
    "name": "Morocco",
    "dial": "+212",
    "min": 9,
    "max": 9,
    "flag": "🇲🇦"
  },
  {
    "iso": "MZ",
    "name": "Mozambique",
    "dial": "+258",
    "min": 9,
    "max": 9,
    "flag": "🇲🇿"
  },
  {
    "iso": "NA",
    "name": "Namibia",
    "dial": "+264",
    "min": 9,
    "max": 9,
    "flag": "🇳🇦"
  },
  {
    "iso": "NZ",
    "name": "New Zealand",
    "dial": "+64",
    "min": 8,
    "max": 10,
    "flag": "🇳🇿"
  },
  {
    "iso": "NE",
    "name": "Niger",
    "dial": "+227",
    "min": 8,
    "max": 8,
    "flag": "🇳🇪"
  },
  {
    "iso": "NG",
    "name": "Nigeria",
    "dial": "+234",
    "min": 10,
    "max": 10,
    "flag": "🇳🇬"
  },
  {
    "iso": "OM",
    "name": "Oman",
    "dial": "+968",
    "min": 8,
    "max": 8,
    "flag": "🇴🇲"
  },
  {
    "iso": "PK",
    "name": "Pakistan",
    "dial": "+92",
    "min": 10,
    "max": 10,
    "flag": "🇵🇰"
  },
  {
    "iso": "RW",
    "name": "Rwanda",
    "dial": "+250",
    "min": 9,
    "max": 9,
    "flag": "🇷🇼"
  },
  {
    "iso": "SA",
    "name": "Saudi Arabia",
    "dial": "+966",
    "min": 9,
    "max": 9,
    "flag": "🇸🇦"
  },
  {
    "iso": "SN",
    "name": "Senegal",
    "dial": "+221",
    "min": 9,
    "max": 9,
    "flag": "🇸🇳"
  },
  {
    "iso": "SC",
    "name": "Seychelles",
    "dial": "+248",
    "min": 7,
    "max": 7,
    "flag": "🇸🇨"
  },
  {
    "iso": "SL",
    "name": "Sierra Leone",
    "dial": "+232",
    "min": 8,
    "max": 8,
    "flag": "🇸🇱"
  },
  {
    "iso": "SG",
    "name": "Singapore",
    "dial": "+65",
    "min": 8,
    "max": 8,
    "flag": "🇸🇬"
  },
  {
    "iso": "SO",
    "name": "Somalia",
    "dial": "+252",
    "min": 8,
    "max": 9,
    "flag": "🇸🇴"
  },
  {
    "iso": "ZA",
    "name": "South Africa",
    "dial": "+27",
    "min": 9,
    "max": 9,
    "flag": "🇿🇦"
  },
  {
    "iso": "SS",
    "name": "South Sudan",
    "dial": "+211",
    "min": 9,
    "max": 9,
    "flag": "🇸🇸"
  },
  {
    "iso": "SD",
    "name": "Sudan",
    "dial": "+249",
    "min": 9,
    "max": 9,
    "flag": "🇸🇩"
  },
  {
    "iso": "CH",
    "name": "Switzerland",
    "dial": "+41",
    "min": 9,
    "max": 9,
    "flag": "🇨🇭"
  },
  {
    "iso": "TZ",
    "name": "Tanzania",
    "dial": "+255",
    "min": 9,
    "max": 9,
    "flag": "🇹🇿"
  },
  {
    "iso": "TG",
    "name": "Togo",
    "dial": "+228",
    "min": 8,
    "max": 8,
    "flag": "🇹🇬"
  },
  {
    "iso": "TN",
    "name": "Tunisia",
    "dial": "+216",
    "min": 8,
    "max": 8,
    "flag": "🇹🇳"
  },
  {
    "iso": "TR",
    "name": "Türkiye",
    "dial": "+90",
    "min": 10,
    "max": 10,
    "flag": "🇹🇷"
  },
  {
    "iso": "UG",
    "name": "Uganda",
    "dial": "+256",
    "min": 9,
    "max": 9,
    "flag": "🇺🇬"
  },
  {
    "iso": "AE",
    "name": "United Arab Emirates",
    "dial": "+971",
    "min": 9,
    "max": 9,
    "flag": "🇦🇪"
  },
  {
    "iso": "GB",
    "name": "United Kingdom",
    "dial": "+44",
    "min": 10,
    "max": 10,
    "flag": "🇬🇧"
  },
  {
    "iso": "US",
    "name": "United States",
    "dial": "+1",
    "min": 10,
    "max": 10,
    "flag": "🇺🇸"
  },
  {
    "iso": "ZM",
    "name": "Zambia",
    "dial": "+260",
    "min": 9,
    "max": 9,
    "flag": "🇿🇲"
  },
  {
    "iso": "ZW",
    "name": "Zimbabwe",
    "dial": "+263",
    "min": 9,
    "max": 9,
    "flag": "🇿🇼"
  },
  {
    "iso": "ES",
    "name": "Spain",
    "dial": "+34",
    "min": 9,
    "max": 9,
    "flag": "🇪🇸"
  },
  {
    "iso": "DE",
    "name": "Germany",
    "dial": "+49",
    "min": 10,
    "max": 11,
    "flag": "🇩🇪"
  },
  {
    "iso": "NL",
    "name": "Netherlands",
    "dial": "+31",
    "min": 9,
    "max": 9,
    "flag": "🇳🇱"
  },
  {
    "iso": "BE",
    "name": "Belgium",
    "dial": "+32",
    "min": 9,
    "max": 9,
    "flag": "🇧🇪"
  },
  {
    "iso": "IE",
    "name": "Ireland",
    "dial": "+353",
    "min": 9,
    "max": 9,
    "flag": "🇮🇪"
  },
  {
    "iso": "IT",
    "name": "Italy",
    "dial": "+39",
    "min": 9,
    "max": 10,
    "flag": "🇮🇹"
  },
  {
    "iso": "PT",
    "name": "Portugal",
    "dial": "+351",
    "min": 9,
    "max": 9,
    "flag": "🇵🇹"
  },
  {
    "iso": "SE",
    "name": "Sweden",
    "dial": "+46",
    "min": 9,
    "max": 10,
    "flag": "🇸🇪"
  },
  {
    "iso": "NO",
    "name": "Norway",
    "dial": "+47",
    "min": 8,
    "max": 8,
    "flag": "🇳🇴"
  },
  {
    "iso": "DK",
    "name": "Denmark",
    "dial": "+45",
    "min": 8,
    "max": 8,
    "flag": "🇩🇰"
  },
  {
    "iso": "PL",
    "name": "Poland",
    "dial": "+48",
    "min": 9,
    "max": 9,
    "flag": "🇵🇱"
  },
  {
    "iso": "RU",
    "name": "Russia",
    "dial": "+7",
    "min": 10,
    "max": 10,
    "flag": "🇷🇺"
  },
  {
    "iso": "KZ",
    "name": "Kazakhstan",
    "dial": "+7",
    "min": 10,
    "max": 10,
    "flag": "🇰🇿"
  },
  {
    "iso": "KR",
    "name": "South Korea",
    "dial": "+82",
    "min": 9,
    "max": 10,
    "flag": "🇰🇷"
  },
  {
    "iso": "TH",
    "name": "Thailand",
    "dial": "+66",
    "min": 9,
    "max": 9,
    "flag": "🇹🇭"
  },
  {
    "iso": "ID",
    "name": "Indonesia",
    "dial": "+62",
    "min": 9,
    "max": 12,
    "flag": "🇮🇩"
  },
  {
    "iso": "PH",
    "name": "Philippines",
    "dial": "+63",
    "min": 10,
    "max": 10,
    "flag": "🇵🇭"
  },
  {
    "iso": "VN",
    "name": "Vietnam",
    "dial": "+84",
    "min": 9,
    "max": 10,
    "flag": "🇻🇳"
  },
  {
    "iso": "MX",
    "name": "Mexico",
    "dial": "+52",
    "min": 10,
    "max": 10,
    "flag": "🇲🇽"
  },
  {
    "iso": "CL",
    "name": "Chile",
    "dial": "+56",
    "min": 9,
    "max": 9,
    "flag": "🇨🇱"
  },
  {
    "iso": "PE",
    "name": "Peru",
    "dial": "+51",
    "min": 9,
    "max": 9,
    "flag": "🇵🇪"
  }
];
// Keep Gambia pinned first; the rest of the country list is alphabetical.
export const PHONE_COUNTRIES = [
 ...COUNTRY_ROWS.filter((country) => country.iso === "GM"),
 ...COUNTRY_ROWS.filter((country) => country.iso !== "GM").sort((a,b) => a.name.localeCompare(b.name)),
];
export const DEFAULT_PHONE_COUNTRY = PHONE_COUNTRIES[0];
