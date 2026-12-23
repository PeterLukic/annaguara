import parsePhoneNumber, {type CountryCode} from "libphonenumber-js/max";

export const bookingDefaultCountry: CountryCode = "SI";
// Slovenian example mobile number from libphonenumber-js numbering metadata.
export const bookingExamplePhone = "+38631234567";

export function validBookingPhone(value: string | undefined, country: CountryCode) {
  if (!value) return undefined;
  const phone = parsePhoneNumber(value, {defaultCountry: country, extract: false});
  if (!phone?.isValid() || phone.ext) return undefined;
  if (phone.country ? phone.country !== country : !phone.getPossibleCountries().includes(country)) return undefined;
  return phone;
}

export function bookingPhoneError(value: string | undefined, country: CountryCode) {
  if (!value) return "phoneRequired" as const;
  if (!validBookingPhone(value, country)) return "phone" as const;
}
