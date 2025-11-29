import "../styles/globals.css";

export const metadata = {
  title: "GIA2",
  description: "Visual experiment builder using Next.js, Tailwind, FastAPI, PyTorch, and scikit-learn",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
