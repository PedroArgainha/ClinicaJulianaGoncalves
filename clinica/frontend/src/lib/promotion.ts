/** Valores em cêntimos; arredondamento de metade para cima, como no backend. */
export function promotionalPrice(originalCents: number, discount: number) {
  const basisPoints = Math.round(discount * 100);
  return Math.floor((originalCents * (10000 - basisPoints) + 5000) / 10000);
}
export const campaignMoney = (cents: number) => new Intl.NumberFormat('pt-PT', {style:'currency',currency:'EUR'}).format(cents / 100);
export const discountLabel = (value: number) => new Intl.NumberFormat('pt-PT', {maximumFractionDigits:2}).format(value);
