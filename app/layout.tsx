import type { Metadata } from "next";
import "./globals.css";
import localFont from "next/font/local";

export const metadata: Metadata = {
    title: "直流会馆网页端",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html
            lang="zh-CN"
            className={`${latinFont.variable} ${codeFont.variable}`}
        >
            <head>
                <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
            </head>
            <body className="min-h-full flex flex-col"><div className="bg" />{children}</body>
        </html>
    );
}

const latinFont = localFont({
    src: [
        { path: "./fonts/xgf.woff2", weight: "normal", style: "normal" },
        { path: "./fonts/xgf_B.woff2", weight: "bold", style: "normal" },
    ],
    variable: "--font-latin",
    display: "swap",
});

const codeFont = localFont({
    src: [
        { path: "./fonts/UbuntuSansMono-Bold-latin-minimal.woff2", style: "normal" },
    ],
    variable: "--font-code",
    display: "swap",
});
