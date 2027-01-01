import avroSource from "@/vendor/avro-lib.js?raw";

type Parser = (s: string) => string;
let parser: Parser | null = null;

/** Avro Phonetic (OmicronLab, MPL-1.1) — অপরিবর্তিত ফাইলটি একবার লোড করে `parse` ফেরত দেয় */
export function avroParse(word: string): string {
  if (!parser) {
    const factory = new Function(`${avroSource}\n;return OmicronLab.Avro.Phonetic;`);
    const phonetic = factory() as { parse: Parser };
    parser = (s) => phonetic.parse(s);
  }
  return parser(word);
}
