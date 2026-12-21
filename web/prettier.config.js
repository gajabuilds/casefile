// Formatting for the web app: print width 100, double quotes, trailing commas, sorted Tailwind classes.
export default {
  printWidth: 100,
  plugins: ["prettier-plugin-tailwindcss"],
  tailwindStylesheet: "./src/styles/index.css",
  tailwindFunctions: ["cn", "cva"],
};
