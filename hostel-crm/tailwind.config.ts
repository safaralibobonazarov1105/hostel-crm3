import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        paper: "#FBF8F2",
        paperDim: "#EFEAE0",
        ink: "#22292E",
        inkSoft: "#5B655F",
        navy: "#12464B",
        navySoft: "#1C6167",
        amber: "#B4762A",
        amberBg: "#F3E3CB",
        green: "#3F7D58",
        greenBg: "#DCEBE0",
        brick: "#A6483C",
        brickBg: "#F1DAD6",
        line: "#DCD4C4",
      },
    },
  },
  plugins: [],
};
export default config;
