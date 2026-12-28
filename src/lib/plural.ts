const rules = new Intl.PluralRules("ru-RU");
const number = new Intl.NumberFormat("ru-RU");

/** Picks the Russian word form for a count: 1 урок, 2 урока, 5 уроков. */
export function pluralWord(value: number, one: string, few: string, many: string) {
  const form = rules.select(value);
  return form === "one" ? one : form === "few" ? few : many;
}

/** The formatted count together with the matching word form. */
export function counted(value: number, one: string, few: string, many: string) {
  return `${number.format(value)} ${pluralWord(value, one, few, many)}`;
}
