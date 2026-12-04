# Famenova Client

Angular frontend for **Famenova**, a pharmacy management and online pharmacy system. It has a customer storefront and an admin area, and talks to the Famenova ASP.NET Core API.

Backend repository: https://github.com/Kermina281103/FAMENOVA (branch `feature/Front-contracts`)

## Features

**Customer storefront**
- Browse products and categories, search, product details
- Shopping cart and checkout
- Registration, login, email verification and password reset
- Prescriptions: upload a prescription, view your prescriptions and their status

**Admin area** (role-protected)
- Dashboard with charts: sales trend, KPIs, order status, inventory, top products, profit
- Manage categories, products, medicines and medicine batches (stock)
- Manage orders
- Review prescriptions with availability checks and alerts

## Tech stack
- Angular (standalone components, routing) and TypeScript
- RxJS, HTTP client with an auth interceptor
- JWT authentication with route guards for customer and admin pages
- Unit tests with Jasmine/Karma

## Project structure
```
src/app/
  core/       auth (service, guards, interceptor), models, config
  features/   auth, cart, products, prescriptions, settings, admin
  layout/     header, footer, storefront layout
  shared/     reusable UI components and pipes
```

## Getting started

Requirements: Node.js (LTS), npm, Angular CLI, and the Famenova API running locally (https://localhost:7215).

```bash
npm install
ng serve
```

Open http://localhost:4200. The API only accepts requests from this origin.

Run tests: `ng test`
Build: `ng build`

## Author
Kermina Maged. LinkedIn: https://www.linkedin.com/in/kerminamaged/
