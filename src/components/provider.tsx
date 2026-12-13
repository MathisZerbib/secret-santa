// components/provider.tsx
import { ReactNode } from "react";
import { SessionProvider } from "next-auth/react";
import { MantineProvider, createTheme } from "@mantine/core";

const theme = createTheme({
  primaryColor: "red",
  colors: {
    red: ["#fff0f0", "#ffe0e1", "#ffc7cb", "#faa3aa", "#f27a84", "#e94d5a", "#d92e3d", "#bd1c2b", "#a20f1e", "#870816"],
  },
  fontFamily: "var(--font-sans), sans-serif",
  headings: { fontFamily: "var(--font-display), Georgia, serif" },
  defaultRadius: "lg",
});

interface ProviderProps {
  children: ReactNode;
}

const Provider = ({ children }: ProviderProps) => {
  return (
    <MantineProvider theme={theme}>
      <SessionProvider>{children}</SessionProvider>
    </MantineProvider>
  );
};

export default Provider;
