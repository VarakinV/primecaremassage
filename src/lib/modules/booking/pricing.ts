export type TaxRateSnapshot = {
  name: string;
  ratePercent: string;
};

export type BookingPriceSnapshot = {
  subtotalCad: string;
  taxTotalCad: string;
  totalCad: string;
  taxes: Array<TaxRateSnapshot & { amountCad: string }>;
};

const maxServicePriceCents = 9_999_999;
const rateScale = 10_000;
const taxDivisor = 100 * rateScale;

function parseMoneyCents(value: string) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) throw new Error("Money value must have at most two decimal places");
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents > maxServicePriceCents) {
    throw new Error("Service price exceeds the supported range");
  }
  return cents;
}

function formatMoneyCents(value: number) {
  const whole = Math.floor(value / 100);
  const fraction = (value % 100).toString().padStart(2, "0");
  return `${whole}.${fraction}`;
}

function rateUnits(value: string) {
  const [wholePart, fractionPart = ""] = value.split(".");
  const units = Number(wholePart) * rateScale + Number(fractionPart.padEnd(4, "0").slice(0, 4));
  if (!Number.isSafeInteger(units) || units < 0 || units > 100 * rateScale) {
    throw new Error("Tax rate is outside the supported range");
  }
  return units;
}

export function calculateBookingPrice(subtotalCad: string, rates: TaxRateSnapshot[]): BookingPriceSnapshot {
  const subtotalCents = parseMoneyCents(subtotalCad);
  const taxParts = rates.map((rate) => {
    const numerator = subtotalCents * rateUnits(rate.ratePercent);
    return { rate, cents: Math.floor(numerator / taxDivisor), remainder: numerator % taxDivisor };
  });
  const combinedNumerator = taxParts.reduce(
    (total, part) => total + part.cents * taxDivisor + part.remainder,
    0,
  );
  const taxTotalCents = Math.floor((combinedNumerator + taxDivisor / 2) / taxDivisor);
  const baseTaxCents = taxParts.reduce((total, part) => total + part.cents, 0);
  let extraCents = taxTotalCents - baseTaxCents;
  const allocationOrder = taxParts
    .map((part, index) => ({ index, remainder: part.remainder }))
    .sort((left, right) => right.remainder - left.remainder);
  const allocatedCents = taxParts.map((part) => part.cents);
  for (let index = 0; index < allocationOrder.length && extraCents > 0; index += 1) {
    allocatedCents[allocationOrder[index].index] += 1;
    extraCents -= 1;
  }

  const taxes = taxParts.map((part, index) => ({
    ...part.rate,
    amountCad: formatMoneyCents(allocatedCents[index]),
  }));

  return {
    subtotalCad: formatMoneyCents(subtotalCents),
    taxTotalCad: formatMoneyCents(taxTotalCents),
    totalCad: formatMoneyCents(subtotalCents + taxTotalCents),
    taxes,
  };
}
