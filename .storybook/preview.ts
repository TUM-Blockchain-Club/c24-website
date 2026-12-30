import type { Preview } from "@storybook/nextjs-vite";
import "../app/globals.css";

// app/layout.tsx sets the default text colour on <body>, which stories lack.
document.body.classList.add("text-white");

const preview: Preview = {
  parameters: {
    backgrounds: {
      options: {
        dark: { name: "dark", value: "#000" },
        light: { name: "light", value: "#fff" },
      },
    },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
  initialGlobals: {
    backgrounds: { value: "dark" },
  },
};

export default preview;
