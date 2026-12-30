This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Environment Variables

Kopyalayın: `env.example` → `.env.local` (yer tutucu değerleri gerçek değerlerle değiştirin).

| Değişken | Açıklama |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Sitenin tam adresi (iyzico callback URL'i için) |
| `ADMIN_PASSWORD` | Admin paneli giriş şifresi |
| `CUSTOMER_SESSION_SECRET` | Müşteri oturum çerezi imza anahtarı |
| `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` | Turso (Cloud SQLite) bağlantısı |
| `IYZICO_API_KEY` / `IYZICO_SECRET_KEY` | iyzico API anahtarları (yalnızca sunucu tarafı) |
| `IYZICO_BASE_URL` | Boşsa `https://sandbox-api.iyzipay.com` kullanılır |
| `PAYMENT_PROVIDER` | Opsiyonel, varsayılan `iyzico` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth (opsiyonel) |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob (opsiyonel; yoksa `public/uploads`) |

> Not: `.env.example` dosyası bu çalışma alanında `private_files` ile korunduğu için şablon `env.example` adıyla tutulur.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
