# Crypto Futures Signals

## Current State

Dashboard web mobil-friendly pentru semnale de trading pe futures Binance, cu:
- 4 tab-uri: Signals, Watchlist, History, Settings
- Semnale live de la Binance API cu Entry/TP/SL
- Indicatori avansati: RSI, MACD, Bollinger Bands, EMA, CVD, OI Delta, Funding Rate, VWAP, MTF Confluence, Order Flow, Order Book Imbalance, OI Spikes, Liquidation Clusters
- Scor de incredere cu consens obligatoriu (Varianta A)
- Design dark theme, optimizat pentru telefon
- **Fara sistem de autentificare** - aplicatia e accesibila oricui

## Requested Changes (Diff)

### Add
- Pagina de login (username + parola) afisata inaintea aplicatiei daca utilizatorul nu e autentificat
- Logica de autentificare simpla in frontend (useState + localStorage pentru sesiune persistenta)
- Credentiale hardcodate: username `admin`, parola `crypto2026`
- Buton Logout in tab-ul Settings

### Modify
- App.tsx: conditioneaza afisarea intregii aplicatii de starea de autentificare

### Remove
- Nimic

## Implementation Plan

1. Creeaza componenta `LoginPage.tsx` cu formular username + parola, validare si mesaj de eroare
2. In `App.tsx`, adauga state `isAuthenticated` (initializat din localStorage)
3. Daca `isAuthenticated === false`, afiseaza `LoginPage` in locul intregii aplicatii
4. La login reusit, seteaza `isAuthenticated = true` si salveaza in localStorage
5. In `SettingsTab.tsx`, adauga buton Logout care sterge sesiunea din localStorage si seteaza `isAuthenticated = false`
