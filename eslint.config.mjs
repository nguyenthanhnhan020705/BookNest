import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/**", ".data/**", "node_modules/**", "drizzle/**", "public/pdfjs/**", "test-results/**", "playwright-report/**", "next-env.d.ts"] },
  ...next,
  ...typescript,
];
export default config;
