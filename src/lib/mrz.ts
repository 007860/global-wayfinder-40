/**
 * ICAO 9303 passport MRZ (TD3, two lines of 44 characters) validation.
 *
 * This checks the MRZ check digits exactly as specified by ICAO — the same
 * arithmetic passport readers use. It proves the MRZ was produced by a
 * system that knows the format and that the numbers were not mistyped or
 * casually invented. It is NOT a government/NADRA database verification:
 * no public access to Pakistan's passport database exists, and this code
 * must never be described as one.
 */

export type MrzResult = {
  ok: boolean;
  errors: string[];
  passportNumber?: string;
  nationality?: string;
  dateOfBirth?: string; // YYMMDD as printed
  sex?: string;
  expiryDate?: string; // YYMMDD as printed
  expired?: boolean;
  pakistanFormat?: boolean;
};

function charValue(ch: string): number {
  if (ch === "<") return 0;
  if (ch >= "0" && ch <= "9") return ch.charCodeAt(0) - 48;
  if (ch >= "A" && ch <= "Z") return ch.charCodeAt(0) - 55; // A=10 … Z=35
  return -1;
}

/** ICAO 9303 check digit: weights 7,3,1 repeating, sum mod 10. */
export function mrzCheckDigit(field: string): number {
  const weights = [7, 3, 1];
  let sum = 0;
  for (let i = 0; i < field.length; i++) {
    const v = charValue(field[i]);
    if (v < 0) return -1;
    sum += v * weights[i % 3];
  }
  return sum % 10;
}

function check(field: string, digitChar: string): boolean {
  if (!/^[0-9]$/.test(digitChar)) return false;
  return mrzCheckDigit(field) === Number(digitChar);
}

/** Normalise user-typed MRZ: uppercase, strip spaces, pad/truncate to 44. */
export function normaliseMrzLine(line: string): string {
  return line.toUpperCase().replace(/[^A-Z0-9<]/g, "").padEnd(44, "<").slice(0, 44);
}

export function validateMrz(line1Raw: string, line2Raw: string, now = new Date()): MrzResult {
  const errors: string[] = [];
  const line1 = normaliseMrzLine(line1Raw);
  const line2 = normaliseMrzLine(line2Raw);

  if (line1Raw.replace(/[^A-Za-z0-9<]/g, "").length < 20 || line2Raw.replace(/[^A-Za-z0-9<]/g, "").length < 40) {
    return { ok: false, errors: ["MRZ lines look incomplete — copy both lines exactly as printed at the bottom of the passport bio page."] };
  }
  if (!line1.startsWith("P")) errors.push("First MRZ line should start with P (passport).");

  const passportNumber = line2.slice(0, 9).replace(/</g, "");
  const nationality = line2.slice(10, 13).replace(/</g, "");
  const dob = line2.slice(13, 19);
  const sex = line2[20];
  const expiry = line2.slice(21, 27);
  const personal = line2.slice(28, 42);

  if (!check(line2.slice(0, 9), line2[9])) errors.push("Passport number check digit failed.");
  if (!check(dob, line2[19])) errors.push("Date of birth check digit failed.");
  if (!check(expiry, line2[27])) errors.push("Expiry date check digit failed.");
  // Personal number check digit may be "<" when the field is unused.
  if (line2[42] !== "<" && !check(personal, line2[42])) errors.push("Personal number check digit failed.");
  const composite = line2.slice(0, 10) + line2.slice(13, 20) + line2.slice(21, 43);
  if (!check(composite, line2[43])) errors.push("Composite MRZ check digit failed.");

  // Expiry: YYMMDD, passports are valid <10 years so 20YY is safe here.
  let expired: boolean | undefined;
  if (/^\d{6}$/.test(expiry)) {
    const exp = new Date(Date.UTC(2000 + Number(expiry.slice(0, 2)), Number(expiry.slice(2, 4)) - 1, Number(expiry.slice(4, 6)), 23, 59, 59));
    expired = exp.getTime() < now.getTime();
    if (expired) errors.push("This passport's expiry date has passed.");
  } else {
    errors.push("Expiry date in MRZ is not readable.");
  }

  const pakistanFormat = /^[A-Z]{2}\d{7}$/.test(passportNumber);
  if (nationality === "PAK" && !pakistanFormat) {
    errors.push("Passport number does not match the Pakistan format (2 letters + 7 digits).");
  }

  return {
    ok: errors.length === 0,
    errors,
    passportNumber,
    nationality,
    dateOfBirth: dob,
    sex,
    expiryDate: expiry,
    expired,
    pakistanFormat,
  };
}

/** Pakistan passport number format: 2 letters + 7 digits (e.g. AB1234567). */
export function isPakistanPassportNumber(value: string): boolean {
  return /^[A-Za-z]{2}\d{7}$/.test(value.trim());
}
