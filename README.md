# Vaulto — Family + Personal Budget App

A React web application rewritten from the original Vaulto Android (Kotlin + Jetpack Compose) repository, backed by Firebase Authentication (Google Sign-In) and Cloud Firestore real-time sync.

## Features

- **Google Sign-In**: Real Firebase Authentication using Google popup sign-in.
- **Family Space**: Shared household budget with a copyable Family ID for creating or joining a family group (up to 20 members).
- **Personal Space**: Private monthly pocket money budget and expense tracking.
- **Real-Time Sync**: Live Cloud Firestore listeners sync expenses, categories, and budgets across sessions and devices.
- **Month Navigation**: Browse previous months up to the current month with automatic daily average calculation.
- **Custom Categories**: Includes all 8 default categories plus custom emoji/name category creation.
- **Analytics**: Summary metrics, daily spending trend bar chart (highlighting days over daily budget pace), category breakdown, and family member breakdown.
- **Settings**: Avatar emoji picker (15 presets), personal budget controls, Family ID copy and family budget controls, and sign out.

## Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## License

MIT
