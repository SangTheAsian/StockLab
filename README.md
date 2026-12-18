# StockLab — Market Simulator

A browser-only, educational paper-trading lab. All stocks, prices, and market events are fictional. No credentials, market API, or real brokerage connection are required.

## Features
- Virtual cash account, market and limit orders, fees, cash/share reservation, cancellations.
- Twelve fictional companies, four market scenarios, controllable simulated time.
- Stock charts, watchlist, screener, portfolio valuation and benchmark, trade journal.
- Company research notes and a moving-average strategy backtest with next-close execution.
- Local browser persistence and downloadable portfolio JSON and trade CSV.

## Run tests
```sh
npm test
```

The site is buildless HTML, CSS and ES modules under `docs/`. GitHub Pages can deploy it directly from the main branch, /docs folder. Browser storage is local to the device and can be cleared by browser settings. Export your virtual account before resetting.

The simulation uses a seeded stochastic price process with simplified execution and fees. It is not financial advice or an estimate of real market performance.

## Local use

Clone the repository, run `python -m http.server 8000` from the project root, then open `http://localhost:8000/docs/`. No external services or dependencies are needed.
