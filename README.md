# The Q Bowl

[Explore the storefront](https://the-q-bowl-qjcg.vercel.app/)

A cloud kitchen has to coordinate a customer, a kitchen team and a delivery partner for every order. The Q Bowl gives each one a different view of the same order, from choosing a meal to confirming delivery.

![The Q Bowl landing page](docs/screenshots/qbowl-01-hero.webp)

## From menu to doorstep

| Customer | Kitchen team | Delivery partner |
| --- | --- | --- |
| Browse bowls, compare nutrition, customise meals and choose a delivery location. | Manage the menu, pricing, images and preparation status. | Follow assigned orders and confirm handoff with a QR code. |

| Storefront | Menu and meal options |
| --- | --- |
| ![Customer storefront and ordering options](docs/screenshots/qbowl-02-storefront.webp) | ![Bowls and customisation options](docs/screenshots/qbowl-03-menu.webp) |

Customers can also subscribe to recurring meals. A location picker checks the delivery area before checkout, and each role sees the information needed for its part of the order.

## How it works

- [Next.js and TypeScript](src/app) provide the storefront and role-specific dashboards.
- [API routes](src/app/api) handle ordering, accounts, payments and fulfilment.
- Drizzle ORM maps the application to PostgreSQL. Supabase Storage holds menu images.
- Leaflet powers location selection and Razorpay handles online payments.

## Local development

Use Node.js 22 and npm. Run `npm ci` and copy [.env.example](.env.example) to `.env.local`. Supply a provisioned PostgreSQL database and an independent session secret. Configure storage, email, sign-in and test payment credentials for the features you want to use.

Run `npm run dev` and open [localhost:3000](http://localhost:3000). Use `npm run build` for production.

Database snapshots, migration history, private provisioning scripts and seed records are excluded. The typed table definitions remain in source because the application imports them at runtime.
